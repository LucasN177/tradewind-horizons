# Speichern (Stand Meilenstein 6)

## Was ist Dexie?

Browser haben eine eingebaute Datenbank namens **IndexedDB**. Sie kann deutlich mehr Daten speichern als `localStorage`, arbeitet asynchron (blockiert die Seite nicht) und kann auch Binärdaten speichern. Ihre Programmierschnittstelle ist allerdings umständlich (Events statt Promises, manuelle Versionierung).

**Dexie.js** ist eine kleine Bibliothek, die IndexedDB bequem nutzbar macht:

- Promise-/`async`-API statt Event-Callbacks
- Tabellen mit Schema und Versionsnummer (`db.version(1).stores({...})`)
- Einfache Abfragen (`orderBy('updatedAt').reverse()`), Transaktionen über mehrere Tabellen

Die Daten liegen weiterhin in IndexedDB des Browsers, lokal auf dem Gerät. Es gibt keinen Server.

## Was wird gespeichert?

Der komplette `GameState` (siehe [08-simulation.md](08-simulation.md)): Uhrzeit, Zufallsgenerator-Zustand, Geld, Inseln mit Lager und Märkten, Gebäude, Schiffe, Routen. Weil der Core deterministisch ist, reicht das, um exakt an derselben Stelle weiterzuspielen.

Nicht gespeichert werden Spieldaten wie Waren- oder Gebäudedefinitionen (die kommen aus dem Code) und die Spielgeschwindigkeit.

## Ablauf

```
GameState ──JSON──▶ Hülle {format, schemaVersion, savedAt, state} ──gzip (fflate)──▶ Uint8Array
                                                                                 │
                         Dexie-Transaktion ◀──────────────────────────────────────┘
                         ├─ saves:    Metadaten (Name, Datum, Tag, Geld, Größe)
                         └─ saveData: komprimierte Bytes
```

- **Zwei Tabellen:** `saves` enthält nur kleine Metadaten, damit die Spielstandliste schnell lädt. `saveData` enthält die eigentlichen Bytes. Beide werden in einer Transaktion geschrieben, es gibt also nie Metadaten ohne Daten.
- **Komprimierung:** gzip über fflate. Das Startszenario ist nach einigen Spieltagen etwa 0,8 KB groß.
- **Slots:** `auto` für den Autosave, `save-<Zeitstempel>` für manuelle Spielstände.

## Wann wird gespeichert?

| Auslöser                                         | Verhalten                                                                                                                                                                          |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alle 15 Sekunden                                 | Autosave mit dem aktuellen Stand aus dem Worker                                                                                                                                    |
| App geht in den Hintergrund (`visibilitychange`) | Autosave mit dem letzten Snapshot (ohne Umweg über den Worker, damit es schnell geht)                                                                                              |
| Seite wird geschlossen (`pagehide`)              | Versuch wie oben; **nicht zuverlässig**, weil der Browser laufende Schreibvorgänge beim Schließen abbrechen kann. Im Testlauf gingen dadurch einige Sekunden Fortschritt verloren. |
| „Jetzt speichern"                                | Autosave sofort                                                                                                                                                                    |
| „Speichern als …" / „Überschreiben"              | Manueller Spielstand                                                                                                                                                               |
| Vor einem App-Update                             | Autosave, dann Neustart mit der neuen Version                                                                                                                                      |

Beim Start wird der Autosave geladen; ohne Autosave beginnt ein neues Spiel mit zufälligem Seed.

**Löschen:** Benannte Spielstände lassen sich unter „Spielstände“ löschen. Der Autosave heißt dort „Aktuelles Spiel“ und lässt sich ebenfalls löschen (`deleteCurrentGame`): Danach geht es ins Hauptmenü, „Weiterspielen“ verschwindet und bis zum nächsten neuen oder geladenen Spiel wird nicht automatisch gespeichert (`hasSave` ist `false`). Benannte Spielstände bleiben erhalten.

## Während du weg warst

Was passiert, solange das Spiel geschlossen oder im Hintergrund ist, legt der Spieler in den **Einstellungen** (⚙) fest. Gespeichert wird das in der Tabelle `settings`, nicht im Spielstand.

| Modus                        | Verhalten                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------- |
| Welt läuft weiter (Standard) | Schiffe, Märkte, Wetter und Verträge laufen weiter. Pannen und Hafenstreiks bleiben aus (`safeMode`). |
| Nur Produktion               | Gebäude produzieren ins Lager, die Uhr und alles andere stehen.                                       |
| Pausiert                     | Nichts passiert.                                                                                      |

- Umrechnung: 1 Stunde Abwesenheit = 1 Spieltag. Nachgerechnet wird höchstens **8 h** (Standard) oder **24 h**.
- Beim Start zählt die Zeit seit dem Autosave (`savedAt`). Geht die App in den Hintergrund, hält der Worker an und rechnet beim Zurückkommen die Zeit nach.
- Ab einer Spielstunde zeigt das Spiel eine Zusammenfassung „Während du weg warst" (Kontostand, Verkäufe, Ankünfte, Verträge bzw. Produktion).
- Logik: `src/worker/offline.ts` (`offlineTicks`, `catchUp`), getestet ohne Browser.

## Export und Import

- **Export** lädt den Spielstand als `.twh`-Datei herunter (gleiches Format wie in der Datenbank: gzip-komprimiertes JSON).
- **Import** liest eine solche Datei, prüft sie und lädt sie als aktuelles Spiel.
- Zweck: Sicherung gegen Löschen durch den Browser und Übertragen auf ein anderes Gerät.

## Versionen und Migrationen

- Jeder Spielstand trägt `format` (Kennung) und `schemaVersion`.
- Beim Laden wird geprüft: richtiges Format, Version nicht neuer als das Spiel, Spieldaten vorhanden.
- Ändert sich `GameState` inkompatibel, wird `SCHEMA_VERSION` erhöht und in `src/persistence/migrations.ts` eine Migration von der alten zur neuen Version eingetragen. Alte Spielstände werden beim Laden schrittweise hochmigriert.
- **v1 → v2 (M3):** ergänzt Hafenstufe, Wetter, Schiffszustand, Verträge, Ereignisse und Treibstoffpreis; Werte kommen aus dem Szenario. Getestet in `migrations.test.ts`.
- **v3 → v4 (M6):** ergänzt den Finanzverlauf (`finances.days`, `ships`, `routes`); er beginnt nach dem Laden leer.
- **v4 → v5 (0.6.3):** jedes Schiff bekommt `autoRepair: false`.
- **v5 → v6 (0.6.4):** `world.contractDeadlinePercent = 100` (normale Fristen).
- **v6 → v7 (0.6.5):** `world.homeIslandId` = Insel des ersten Startschiffs im Szenario.
- **v2 → v3 (M5):** ergänzt `progress` (Modus, Ansehen, Ziele, Status) und je Insel `unlocked`, `unlockCost`, `deposits` und `sellOrders`. Alte Spielstände laufen als Endlosspiel ohne Ziele und Frist weiter, alle Inseln bleiben erschlossen; Vorkommen kommen aus dem Szenario.
- Die Datenbank selbst hat ebenfalls Versionen (Dexie `version(2)` fügt die Tabelle `settings` hinzu).

## Schutz vor Datenverlust

- Beim Start fragt das Spiel `navigator.storage.persist()` an, damit der Browser die Daten nicht automatisch löscht. Ob das gewährt wird, entscheidet der Browser (bei installierten PWAs eher ja). Wird es abgelehnt, zeigt der Spielstände-Dialog einen Hinweis.
- Safari kann Website-Daten nach längerer Nichtnutzung löschen. Wichtige Spielstände deshalb exportieren.

## Code

| Datei                           | Aufgabe                                                            |
| ------------------------------- | ------------------------------------------------------------------ |
| `src/persistence/db.ts`         | Dexie-Datenbank und Tabellen                                       |
| `src/persistence/saveFormat.ts` | Kodieren/Dekodieren, Prüfung                                       |
| `src/persistence/migrations.ts` | Migrationen alter Spielstände                                      |
| `src/persistence/settings.ts`   | Einstellungen (Offline-Modus, Obergrenze)                          |
| `src/worker/offline.ts`         | Offline-Nachrechnen und Zusammenfassung                            |
| `src/persistence/storage.ts`    | `StorageAdapter`-Schnittstelle, `DexieStorage`, Persistenz-Anfrage |
| `src/persistence/files.ts`      | Export/Import als Datei                                            |
| `src/state/session.ts`          | Autosave-Zeitpunkte, Laden beim Start, Neues Spiel                 |
