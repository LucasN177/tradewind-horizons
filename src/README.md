# src

Struktur gemäß [docs/03-architektur.md](../docs/03-architektur.md).

| Ordner         | Inhalt                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `core/`        | Headless Simulation (reines TypeScript, deterministisch). Importiert nichts aus UI, Rendering, DOM – per ESLint erzwungen. |
| `worker/`      | Web-Worker-Entry und Bridge zum Core                                                                                       |
| `data/`        | Spieldaten: Waren, Gebäude, Schiffstypen, Karten                                                                           |
| `persistence/` | Dexie-Schema, Speichern/Laden, Migrationen                                                                                 |
| `state/`       | Zustand-Stores (UI-State, Snapshots der Simulation)                                                                        |
| `render/`      | R3F-Szenen (WorldView, PortView)                                                                                           |
| `ui/`          | React-HUD und Menüs                                                                                                        |
