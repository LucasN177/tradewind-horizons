# Architektur

## Schichten

```
┌─────────────────────────────────────────────────────────────┐
│  UI / HUD (React + Tailwind)        3D-Ansicht (R3F)        │  Main Thread
│            ▲                               ▲                │
│            └──── Zustand (UI-State + Snapshots) ────┘       │
│                          ▲   │ Commands                     │
├──────────────────────────┼───▼──────────────────────────────┤
│  Simulation Core (reines TypeScript, kein DOM/React/Three)  │  Web Worker
│  Wirtschaft · Häfen · Flotte · Wetter · Markt · Ereignisse  │
├─────────────────────────────────────────────────────────────┤
│  Persistenz (Dexie / IndexedDB)                             │
└─────────────────────────────────────────────────────────────┘
```

## Geplante Ordnerstruktur

```
src/
  core/        # Headless Simulation: keine Imports aus React, Three, DOM
    systems/   # production, ports, fleet, weather, market, events
    model/     # Typen für GameState, Entities
    rng.ts     # seeded PRNG
    tick.ts    # Tick-Schleife, Catch-up
  worker/      # Worker-Entry, Comlink-Bridge zum Core
  data/        # Spieldaten: Waren, Gebäude, Schiffstypen, Karten (JSON/TS)
  persistence/ # Dexie-Schema, Save/Load, Migrationen
  state/       # Zustand-Stores (UI-State, Sim-Snapshots)
  render/      # R3F-Szenen: WorldView, PortView, Wasser, Wetter
  ui/          # React-HUD und Menüs
public/
  models/      # komprimierte .glb
  textures/    # KTX2
```

Die Regel „`core` importiert nichts aus UI/Rendering" sollte per ESLint-Regel (`no-restricted-imports`) erzwungen werden.

## Simulation Core

- **Reine Funktionen/Systeme** über einem serialisierbaren `GameState` (plain objects, keine Klasseninstanzen mit Methoden im State).
- **Commands statt direkter Mutation:** UI sendet Befehle (`BuildBuilding`, `AssignRoute`, `SetSpeed` …), der Core validiert und wendet sie im nächsten Tick an. Das ist gleichzeitig die Grundlage für Replays und späteren Multiplayer.
- **Determinismus:**
  - Seeded PRNG im State, kein `Math.random()`, kein `Date.now()` im Core
  - Feste Tick-Länge, unabhängig von der Framerate
  - Geld- und Mengenwerte als Ganzzahlen (z. B. Cent, Einheiten), um Rundungsdrift zu vermeiden
  - Stabile Iterationsreihenfolge (sortierte IDs statt Objekt-/Map-Reihenfolge, wo sie relevant ist)

## Tick-Modell

- Feste Simulations-Tick-Länge (z. B. 1 Spielminute pro Tick); Spielgeschwindigkeit ändert nur, wie viele Ticks pro Realsekunde laufen.
- Rendering interpoliert Positionen (z. B. Schiffe) zwischen zwei Sim-Snapshots für flüssige Bewegung bei 60 FPS.
- **Offline-Catch-up:** Beim Öffnen wird `now − lastSavedAt` in Spielzeit umgerechnet und nachsimuliert:
  - Obergrenze für Offline-Zeit (z. B. 8–24 h) – Designentscheidung, siehe Bewertung
  - Grobere Schritte im Catch-up (z. B. Event-basiert: „nächster relevanter Zeitpunkt" wie Ankunft, Produktionsende) statt jeden Tick einzeln
  - Fortschrittsanzeige und Zusammenfassung („Während du weg warst …")

## State-Fluss zwischen Core und UI

- Der Worker sendet nach jedem Tick (oder gedrosselt, z. B. 5–10×/s) einen **Snapshot bzw. Diff** an den Main Thread.
- Zustand speichert diese Snapshots; React-Komponenten abonnieren nur die Teile, die sie anzeigen.
- Hochfrequente 3D-Updates (Schiffspositionen) laufen **nicht** über React-State, sondern werden in `useFrame` direkt aus dem Store gelesen (transiente Subscription).

## Rendering

- **Zwei Detailstufen statt einer durchgehenden Szene:**
  - *WorldView:* Weltkarte, Schiffe als Instanced Meshes/Icons, Routenlinien
  - *PortView:* Detailansicht eines Hafens mit Kränen, Lagerhäusern, Liegeplätzen
  - Übergang per Kamerafahrt + Szenenwechsel/LOD; vermeidet Präzisionsprobleme bei großen Koordinaten und hält Speicher niedrig
- Instancing für wiederholte Objekte (Schiffe, Container, Bäume)
- Wasser/Wetter mit günstigen Shadern; Qualitätsstufen (Low/Medium/High) mit automatischer Erkennung
- `frameloop="demand"` bzw. reduzierte Framerate, wenn nichts passiert (Akku auf Mobilgeräten)

## Persistenz

- Dexie-Tabellen: `saves` (Metadaten), `saveData` (serialisierter GameState), `settings`
- Autosave in Intervallen und bei `visibilitychange`/`pagehide` (wichtig auf iOS, da die App jederzeit beendet werden kann)
- Versionsnummer im Save + Migrationsfunktionen
- Export/Import als Datei als Sicherung gegen Speicher-Eviction
- `navigator.storage.persist()` beim ersten Start anfragen

## Multiplayer-Vorbereitung

- Commands + deterministischer Core ermöglichen später: Server-autoritative Simulation (Core läuft in Node) oder asynchronen Austausch (gemeinsamer Markt).
- Bewusst **nicht** jetzt bauen: Netzwerk-Layer, Accounts, Server.
