# Speichern (Stand Meilenstein 2)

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

## Export und Import

- **Export** lädt den Spielstand als `.twh`-Datei herunter (gleiches Format wie in der Datenbank: gzip-komprimiertes JSON).
- **Import** liest eine solche Datei, prüft sie und lädt sie als aktuelles Spiel.
- Zweck: Sicherung gegen Löschen durch den Browser und Übertragen auf ein anderes Gerät.

## Versionen und Migrationen

- Jeder Spielstand trägt `format` (Kennung) und `schemaVersion`.
- Beim Laden wird geprüft: richtiges Format, Version nicht neuer als das Spiel, Spieldaten vorhanden.
- Ändert sich `GameState` inkompatibel, wird `SCHEMA_VERSION` erhöht und in `src/persistence/saveFormat.ts` eine Migration von der alten zur neuen Version eingetragen. Alte Spielstände werden beim Laden schrittweise hochmigriert.

## Schutz vor Datenverlust

- Beim Start fragt das Spiel `navigator.storage.persist()` an, damit der Browser die Daten nicht automatisch löscht. Ob das gewährt wird, entscheidet der Browser (bei installierten PWAs eher ja). Wird es abgelehnt, zeigt der Spielstände-Dialog einen Hinweis.
- Safari kann Website-Daten nach längerer Nichtnutzung löschen. Wichtige Spielstände deshalb exportieren.

## Code

| Datei                           | Aufgabe                                                            |
| ------------------------------- | ------------------------------------------------------------------ |
| `src/persistence/db.ts`         | Dexie-Datenbank und Tabellen                                       |
| `src/persistence/saveFormat.ts` | Kodieren/Dekodieren, Prüfung, Migrationen                          |
| `src/persistence/storage.ts`    | `StorageAdapter`-Schnittstelle, `DexieStorage`, Persistenz-Anfrage |
| `src/persistence/files.ts`      | Export/Import als Datei                                            |
| `src/state/session.ts`          | Autosave-Zeitpunkte, Laden beim Start, Neues Spiel                 |
