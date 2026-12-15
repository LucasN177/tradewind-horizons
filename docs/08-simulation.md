# Simulation-Core (Stand Meilenstein 2)

Beschreibt, wie der headless Core in `src/core` aktuell rechnet. Spielinhalte (Waren, Gebäude, Schiffe, Szenarien) liegen getrennt in `src/data`.

## Grundregeln

| Thema                | Festlegung                                                                              |
| -------------------- | --------------------------------------------------------------------------------------- |
| Zeit                 | 1 Tick = 1 Spielminute; 1 Tag = 1440 Ticks                                              |
| Geld                 | Ganzzahlige Cent-Beträge (`12_000_00` = 12.000,00)                                      |
| Mengen               | Ganzzahlige Einheiten                                                                   |
| Zufall               | Seeded PRNG (mulberry32), Zustand liegt in `GameState.rng`                              |
| Reihenfolge          | Iteration immer über sortierte IDs                                                      |
| IDs                  | Fortlaufend aus `GameState.nextId` (`building-3`, `ship-4`, `route-7`)                  |
| Spielgeschwindigkeit | Nicht Teil des Core; der spätere Runner entscheidet, wie viele Ticks pro Sekunde laufen |

## API

```ts
import { createNewGame, advance, step } from './core';
import { definitions, starterScenario } from './data';

const game = createNewGame(definitions, starterScenario, seed);
const { state, events } = advance(game, definitions, ticks, commands);
```

- `advance` ist von außen rein funktional: der übergebene State bleibt unverändert, intern wird einmal geklont und dann mutiert (schnell genug für Catch-up).
- Commands werden zu Beginn des ersten Ticks angewendet. Ungültige Commands werden übersprungen und als `commandRejected`-Event mit Grund gemeldet.
- Events (`shipArrived`, `goodsSold`, `upkeepPaid` …) sind die Grundlage für UI-Hinweise und die „Während du weg warst"-Zusammenfassung.

## Ablauf eines Ticks

1. Commands anwenden
2. Produktion (alle Gebäude)
3. Flotte (alle Schiffe)
4. Uhr +1
5. Zu Tagesbeginn: Unterhalt zahlen, Märkte aktualisieren

## Systeme

### Produktion

- Ein Zyklus startet nur, wenn alle Inputs im Insellager liegen; sie werden beim Start verbraucht.
- Nach `cycleTicks` werden die Outputs geliefert. Ist das Lager voll, wartet das Gebäude (`output_blocked`).
- Status: `producing`, `missing_input`, `output_blocked`, `paused`.

### Lager

- Kapazität gilt je Ware und Insel (`storageCapacity`).

### Markt

- Jede Insel hat pro gehandelter Ware: Basispreis, Zielbestand, Bestand, Angebot/Tag, Nachfrage/Tag.
- Verkaufspreis je Einheit: `2 × Basispreis × Ziel / (Bestand + Ziel)` → bei Zielbestand = Basispreis, leerer Markt = doppelter Preis, Untergrenze 10 % des Basispreises.
- Jede verkaufte Einheit erhöht den Bestand (Preis sinkt), jede gekaufte senkt ihn. Kaufen kostet 10 % Aufschlag, damit Kaufen und sofortiges Wiederverkaufen immer Verlust ist.
- Täglich: `Bestand += Angebot − Nachfrage ± Zufall` (bis ±10 % der Nachfrage), nie unter 0.

### Flotte

- Fahrzeit = `ceil(Distanz × 1440 / Geschwindigkeit pro Tag)` Ticks, Distanz euklidisch zwischen Inselpositionen.
- Eine Route hat ≥ 2 Stopps, aufeinanderfolgende Stopps auf verschiedenen Inseln.
- An jedem Stopp werden Aktionen der Reihe nach ausgeführt: `load`, `unload`, `sell` (Menge oder `all`). Danach fährt das Schiff sofort zum nächsten Stopp. Abfertigungszeiten kommen mit den Hafenkapazitäten in Meilenstein 3.
- **Warten bis voll beladen** (Stopp-Option `waitUntilFull`, seit M2): Das Schiff bleibt liegen und führt die Aktionen jeden Tick erneut aus (lädt also neu produzierte Ware nach), bis es voll ist, höchstens 1 Tag (`MAX_WAIT_TICKS`).

### Finanzen

- Bau- und Kaufkosten nur bei ausreichendem Guthaben.
- Unterhalt für Gebäude und Schiffe wird täglich abgebucht; das Konto darf negativ werden (Bankrott-Regel ist noch offen).
- `finances.income` / `finances.expenses` summieren alle Einnahmen und Ausgaben.

## Startszenario „Zwei Inseln"

- **Westbucht:** günstiges Getreide, Startfarm, 4 Bauplätze
- **Ostkap:** hohe Brotnachfrage, 3 Bauplätze, 500 Distanzeinheiten entfernt (2 Tage mit dem alten Holzkutter)
- Kette: Getreidefarm → Mühle (Westbucht) → Schiff → Bäckerei (Ostkap) → Verkauf

Testlauf (2 Farmen + Mühle, Bäckerei, Route, täglicher Brotverkauf, Seed 2026): Investition 7.000 von 12.000 Startkapital. Das erste Brot wird an Tag 8 verkauft, danach steigt das Konto im Schnitt um gut 500 pro Tag (von 3.740 an Tag 7 auf 8.207 an Tag 15). Die Investition ist damit nach etwa drei Wochen wieder eingespielt. Das Balancing ist vorläufig.

## Erkenntnisse aus Meilenstein 1

- **Schiffe fuhren auch leer ab**, wenn beim Anlegen noch nichts im Lager lag. Gelöst in M2 durch die Stopp-Option „warten bis voll beladen".
- **Nachfrage-Inseln mit Nachfrage > Angebot** leeren ihren Markt dauerhaft und bleiben beim Höchstpreis. Das ist als „Absatzmarkt" gewollt, sollte aber beim Balancing beobachtet werden.

## Tests

- Unit-Tests je System mit eigenen, kleinen Testdaten (`src/core/testing/fixtures.ts`), unabhängig vom Balancing
- Determinismus: gleicher Seed + Commands ⇒ identischer State; geteilter Lauf mit JSON-Speichern/Laden dazwischen ⇒ identisch zum durchgehenden Lauf
- Szenario-Test: Spieldaten sind gültig, und die vorgesehene Kette wird profitabel
