# Simulation-Core (Stand Meilenstein 5)

Beschreibt, wie der headless Core in `src/core` aktuell rechnet. Spielinhalte (Waren, Gebäude, Schiffe, Szenarien) liegen getrennt in `src/data`.

## Grundregeln

| Thema                | Festlegung                                                                                                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zeit                 | 1 Tick = 1 Spielminute; 1 Tag = 1440 Ticks                                                                                                                                    |
| Geld                 | Ganzzahlige Cent-Beträge (`12_000_00` = 12.000,00)                                                                                                                            |
| Mengen               | Ganzzahlige Einheiten                                                                                                                                                         |
| Zufall               | Seeded PRNG (mulberry32), Zustand liegt in `GameState.rng`                                                                                                                    |
| Reihenfolge          | Iteration immer über sortierte IDs                                                                                                                                            |
| IDs                  | Fortlaufend aus `GameState.nextId` (`building-3`, `ship-4`, `route-7`)                                                                                                        |
| Spielgeschwindigkeit | Nicht Teil des Core; der Runner im Worker läuft bei 1× mit 20 Ticks pro Sekunde: eine Spielstunde in 3 s, ein Tag in 72 s (bis 0.6.0 waren es 24 s, im Test viel zu hektisch) |

## API

```ts
import { createNewGame, advance, step } from './core';
import { definitions, starterScenario } from './data';

const game = createNewGame(definitions, starterScenario, seed);
const { state, events } = advance(game, definitions, ticks, commands, options);
```

- `options` (optional): `safeMode` schaltet schädliche Zufälle ab (Pannen, Hafenstreiks), `productionOnly` lässt nur die Gebäude laufen, ohne die Uhr weiterzustellen. Beides nutzt das Offline-Nachrechnen.

- `advance` ist von außen rein funktional: der übergebene State bleibt unverändert, intern wird einmal geklont und dann mutiert (schnell genug für Catch-up).
- Commands werden zu Beginn des ersten Ticks angewendet. Ungültige Commands werden übersprungen und als `commandRejected`-Event mit Grund gemeldet.
- Events (`shipArrived`, `goodsSold`, `upkeepPaid` …) sind die Grundlage für UI-Hinweise und die „Während du weg warst"-Zusammenfassung.

## Ablauf eines Ticks

1. Commands anwenden
2. Produktion (alle Gebäude); bei `productionOnly` endet der Tick hier
3. Flotte (alle Schiffe)
4. Uhr +1
5. Alle 6 Stunden: Wetter weiterschalten
6. Abgelaufene Ereignisse beenden, Vertragsfristen prüfen
7. Zu Tagesbeginn: Unterhalt (Gebäude, Schiffe, Häfen), Märkte (mit Nachfrageboom), Treibstoffpreis, Weltereignis würfeln, neue Vertragsangebote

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
- An jedem Stopp werden Aktionen der Reihe nach ausgeführt: `load`, `unload`, `sell`, `deliver` (an aktive Verträge dieser Insel, früheste Frist zuerst), jeweils Menge oder `all`.
- Ablauf im Hafen: `queued` (wartet auf Liegeplatz) → `berthed` (Abfertigung läuft) → ablegen. Ein Sturm im Hafen hält das Schiff fest (`stormbound`).
- **Warten bis voll beladen** (Stopp-Option `waitUntilFull`, seit M2): Das Schiff bleibt liegen und führt die Aktionen jeden Tick erneut aus (lädt also neu produzierte Ware nach), bis es voll ist, höchstens 1 Tag (`MAX_WAIT_TICKS`).

### Häfen (seit M3)

- Hafenstufen: Holzsteg (1 Liegeplatz, 20 Einheiten/h) → Kaimauer mit Mobilkran (2, 60/h) → Stückgut-Terminal (3, 150/h) → Containerterminal (4, 400/h). Jede Stufe hat Ausbaukosten und täglichen Unterhalt (Command `upgradePort`).
- Abfertigungszeit = Grundzeit der Stufe + bewegte Einheiten ÷ Umschlagleistung.
- Sind alle Liegeplätze belegt, stellt sich das Schiff in die Warteschlange (wer zuerst kommt, wird zuerst bedient). Beim Anlegen wird **Liegegeld** für die Wartezeit fällig.
- Hafenstreik (Ereignis): keine Liegeplätze, bis der Streik vorbei ist.

### Wetter (seit M3)

- Je Insel ein Zustand `calm`, `windy` oder `storm`, gewechselt alle 6 Spielstunden (Markov-Kette mit Wind- und Sturmrisiko der Insel; ein Sturm hält mit 30 % an).
- Vorhersage für die nächsten 4 Perioden, im Insel-Panel sichtbar: so lassen sich Wetterfenster planen.
- Wind am Start- oder Zielhafen: Fahrt +25 %. Sturm im Hafen: kein Auslaufen.

### Treibstoff und Schiffszustand (seit M3)

- Treibstoffpreis schwankt täglich (±6 %) und kehrt langsam zum Basispreis zurück. Kosten beim Ablegen: `Verbrauch pro Tag × Fahrzeit × Preis`.
- Jede Fahrt kostet Zustand (`wearPerDay` je Seetag). Unter 50 % drohen Pannen: Chance `50 − Zustand` % pro Fahrt, eine Panne verdoppelt die Fahrzeit.
- Reparatur nur im Hafen (Command `repairShip`), Kosten je fehlendem Prozentpunkt.
- Auto-Reparatur (seit 0.6.3, `setAutoRepair`, Feld `ship.autoRepair`): Ein angedocktes Schiff wird zu Beginn seines Flotten-Schritts repariert, bevor es abgefertigt wird oder ablegt, aber nur wenn der Kontostand die Kosten deckt. Das Ereignis `shipRepaired` trägt dann `auto: true`.

### Lieferverträge (seit M3)

- Täglich können aus den Vorlagen des Szenarios Angebote entstehen (höchstens 3 offen, 2 Tage gültig).
- Prämie = Menge × Basispreis am Ziel × (100 + Aufschlag) %. Nach Annahme läuft die Frist; Teillieferungen sind möglich (per Route oder aus dem Insellager).
- Frist verpasst: Vertrag fällt weg, 25 % der Prämie als Strafe.
- Fristen-Option (seit 0.6.4, Command `setContractDeadlines`, Feld `world.contractDeadlinePercent`): 100, 150 oder 200 % der Vertragsdauer, `null` = keine Fristen (Verträge scheitern nie). `deadlineTick` bleibt die Frist bei 100 %; `contractDeadline()` rechnet die gültige Frist aus, deshalb wirkt eine Änderung sofort auch auf laufende Verträge.

### Weltereignisse (seit M3)

- Tägliche Chance (Szenario: 15 %) auf ein Ereignis: **Nachfrageboom** (doppelte Nachfrage einer Ware für 3 Tage) oder **Hafenstreik** (12 Stunden keine Abfertigung). Im `safeMode` gibt es nur Booms.

### Finanzen

- Bau- und Kaufkosten nur bei ausreichendem Guthaben.
- Unterhalt für Gebäude, Schiffe und ausgebaute Häfen wird täglich abgebucht; das Konto darf negativ werden, aber nicht lange (siehe Bankrott).
- `finances.income` / `finances.expenses` summieren alle Einnahmen und Ausgaben.
- Seit M6 trägt jede Buchung eine Art (`FinanceCategory`): Einnahmen aus Warenverkauf und Verträgen; Ausgaben für Wareneinkauf, Investitionen (Gebäude, Schiffe, Hafenausbau, Inseln), Unterhalt, Treibstoff, Liegegeld, Reparaturen und Vertragsstrafen.
- `finances.days` hält die letzten 14 Spieltage nach Art. `finances.ships` und `finances.routes` summieren je Schiff (und der Route, die es gerade fährt) Verkäufe aus dem Laderaum, Treibstoff, Unterhalt, Liegegeld und Reparaturen; der Kaufpreis zählt dort nicht.

### Inseln, Vorkommen und Voraussetzungen (seit M5)

- Inseln mit `unlockCost > 0` sind gesperrt, bis der Spieler sie mit `unlockIsland` erschließt. Auf gesperrten Inseln kann man nicht bauen, handeln oder Routen anlegen; dorthin gehen auch keine Vertragsangebote.
- Gebäude mit `requiresDeposit` (Fischerei, Forsthof, Minen) gehen nur auf Inseln, deren `deposits` sie enthalten (`no_deposit`).
- Gekaufte Schiffe (`buyShip`, seit 0.6.5 ohne Insel) laufen an der Hauptinsel `world.homeIslandId` vom Stapel: zu Beginn die Insel des ersten Startschiffs im Szenario. `setHomeIsland` (seit 0.6.6) legt sie kostenlos auf eine andere erschlossene Insel um (Ereignis `homeIslandChanged`).
- Schiffe mit `requiresPortLevel` können nur gekauft werden, wenn der Hafen der Hauptinsel diese Stufe hat, und nur Routen fahren, deren Häfen alle groß genug sind (`port_too_small`).
- Kühlware (`refrigerated`) lädt nur ein Schiff mit `reefer`; eine Route, die Kühlware lädt, wird anderen Schiffen verweigert (`needs_reefer`).
- Schiffe mit eigenem Ladegeschirr (`ownGearUnitsPerHour`) werden mit dem schnelleren Wert aus Hafen und Schiff abgefertigt.

### Verkaufen und Löschen (seit 0.7.3)

- `sellShip` verkauft ein Schiff, das im Hafen liegt (sonst `not_docked`). Preis: `shipResaleValue` = 20–50 % des Neupreises je nach Zustand. Die Ladung kommt ins Lager der Insel, soweit Platz ist; der Rest geht verloren (`lostCargo` im Ereignis `shipSold`).
- `sellBuilding` reißt ein Gebäude ab und zahlt `BUILDING_RESALE_PERCENT` (40 %) der Baukosten; der Bauplatz wird frei (Ereignis `buildingSold`).
- `deleteRoute` löscht eine Route. Ihre Schiffe fahren die laufende Strecke zu Ende und warten dann ohne Route (Ereignis `routeDeleted`).
- `upgradeStorage` (seit 0.7.4) baut das Lager einer erschlossenen Insel um `STORAGE_UPGRADE_STEP` (100) je Ware aus, bis `STORAGE_MAX_CAPACITY` (1.000). Preis: 25 € je Einheit vorhandener Kapazität, mindestens 2.000 € (`storageUpgradeCost`); voll ausgebaut gibt es `max_level`. Ereignis `storageUpgraded`.
- Verkaufserlöse werden in der Finanzkategorie `assetSales` gebucht und in der Tagesbilanz mit den Investitionen verrechnet, nicht als Betriebseinnahme.

### Steuern von Hand (seit 0.9.0)

- `moveShip` gibt einem Schiff einen Kurs von Hand: zum Hafen einer erschlossenen Insel oder zu einem Punkt auf offener See (innerhalb von `COURSE_MARGIN` = 400 Einheiten um die Inseln). Das Schiff verlässt dabei seine Route.
- Unterwegs ist das Schiff im Zustand `voyage` (von Punkt zu Punkt, Ziel optional eine Insel). Kosten wie bei einer Routenfahrt: Treibstoff für die ganze Strecke, Verschleiß, Panne, Wind an Start- oder Zielinsel. Ein neuer Kurs unterwegs startet an der aktuellen Position.
- Am Ziel legt es an (Zielinsel) oder ankert (`anchored`). Bekommt ein ankerndes Schiff eine Route, fährt es zu deren nächstem Halt.
- Im Sturm läuft kein Schiff von Hand aus (`storm`).
- `transferCargo` lädt oder entlädt sofort zwischen Schiff und Insellager, wenn das Schiff dort liegt oder höchstens `NEAR_PORT_DISTANCE` = 150 Einheiten entfernt ankert. Es wird so viel bewegt, wie da ist und passt; Kühlware nur auf Kühlschiffe.

### Stufen der Reederei (seit 0.11.0)

- `GameDefinitions.ranks` (`src/data/ranks.ts`) nennt Stufen mit Mindest-Ansehen. `progress.bestReputation` merkt sich das höchste Ansehen; daraus folgt die Stufe (`companyRank`), die deshalb nie sinkt. Beim Aufstieg kommt je neuer Stufe ein `rankReached`-Ereignis.
- Gebäude, Schiffe und Hafenstufen können `requiresRank` haben; sonst lehnen Bauen, Kaufen und Ausbauen mit `rank_too_low` ab. Ohne `ranks` ist nichts gesperrt (Testdaten).
- Szenarien können mit `startReputation` höher starten. Spielstand-Schema 8: alte Stände übernehmen das aktuelle Ansehen als bestes.

### Baumaterial (seit 0.10.0)

- `BuildingDef.materials`, `ShipDef.materials` und `PortLevelDef.upgradeMaterials` nennen Waren, die beim Bauen aus dem Lager genommen werden: bei Gebäuden und Hafenausbau aus dem Lager der Insel, bei Schiffen aus dem der Hauptinsel. Fehlt etwas, lehnt der Befehl mit `missing_materials` ab (geprüft nach dem Geld).
- `quoteMaterials(island, materials)` sagt, was fehlt, und liefert `buyGoods`-Befehle, die es am Markt der Insel kaufen, samt Preis, oder `null`, wenn der Markt es nicht hergibt. Die Oberfläche schickt diese Käufe vor dem Bau-Befehl im selben Tick.

### Verkaufsaufträge (seit M5)

- `setSellOrder` legt je Insel und Ware einen Mindestpreis fest (`null` löscht ihn).
- `renameIsland` gibt einer Insel einen eigenen Namen (getrimmt, 1–24 Zeichen, keine zwei Inseln gleich, Groß-/Kleinschreibung egal). Geht auch nach Spielende, weil es die Simulation nicht berührt. `renameShip` macht dasselbe für Schiffe (eindeutig unter den Schiffen).
- Stündlich wird aus dem Insellager verkauft, solange der Markt mindestens den Mindestpreis zahlt. Jede Einheit senkt den Preis, der Auftrag stoppt also von selbst.
- Was aktive Verträge an derselben Insel noch brauchen, bleibt im Lager.

### Fortschritt, Ziele und Spielende (seit M5)

- `progress.mode`: `endless` oder `campaign`. Ziele (`GoalDef`): Kontostand, Hafenstufe, eigenes Schiff eines Typs, erfüllte Verträge, erschlossene Inseln, Anzahl eines Gebäudetyps.
- Ziele werden stündlich geprüft (`goalCompleted`). Eine Kampagne ist gewonnen, wenn alle Ziele erreicht sind; endet die Frist (`timeLimitTick`) vorher, ist sie verloren (`time_up`).
- **Bankrott:** Zu jedem Tagesbeginn mit negativem Kontostand steigt `negativeDays` und es gibt eine Warnung; nach 7 Tagen in Folge ist das Spiel verloren (`bankrupt`). Ein positiver Kontostand setzt den Zähler zurück.
- **Ansehen** (0–100, Start 50): +5 je erfülltem, −10 je verpasstem Vertrag. Vertragsvorlagen mit `minReputation` erscheinen erst ab diesem Ansehen.
- Ist das Spiel gewonnen oder verloren, steht die Welt still und alle Befehle außer `continueEndless` werden mit `game_over` abgelehnt. `continueEndless` geht nur nach einem Sieg und macht aus der Kampagne ein Endlosspiel.

## Startszenario „Zwei Inseln"

- **Westbucht:** günstiges Getreide, Startfarm, 4 Bauplätze
- **Ostkap:** hohe Brotnachfrage, 3 Bauplätze, 500 Distanzeinheiten entfernt (2 Tage mit dem alten Holzkutter)
- Kette: Getreidefarm → Mühle (Westbucht) → Schiff → Bäckerei (Ostkap) → Verkauf

Seit M5 ist „Zwei Inseln“ das erste Kapitel der Kampagne. Alle Szenarien und das Balancing stehen in [11-inhalt.md](11-inhalt.md).

## Erkenntnisse aus Meilenstein 1

- **Schiffe fuhren auch leer ab**, wenn beim Anlegen noch nichts im Lager lag. Gelöst in M2 durch die Stopp-Option „warten bis voll beladen".
- **Nachfrage-Inseln mit Nachfrage > Angebot** leeren ihren Markt dauerhaft und bleiben beim Höchstpreis. Das ist als „Absatzmarkt" gewollt, sollte aber beim Balancing beobachtet werden.

## Tests

- Unit-Tests je System mit eigenen, kleinen Testdaten (`src/core/testing/fixtures.ts`), unabhängig vom Balancing
- Determinismus: gleicher Seed + Commands ⇒ identischer State; geteilter Lauf mit JSON-Speichern/Laden dazwischen ⇒ identisch zum durchgehenden Lauf
- Szenario-Test: Spieldaten sind gültig, und die vorgesehene Kette wird profitabel
