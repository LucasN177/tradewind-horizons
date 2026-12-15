# tradewind-horizons

> Ausführliche Dokumentation (Spielidee, Tech-Stack, Architektur, Bewertung, Roadmap): siehe [`docs/`](docs/README.md).
>
> Schnellstart: `pnpm install` und `pnpm dev`. Details: [docs/07-entwicklung.md](docs/07-entwicklung.md).

## Vision & Spielkonzept

Eine moderne Wirtschafts- und Logistiksimulation, die den Inseln-/Hafenaufbau und die Warenkreisläufe von **Anno** mit dem globalen Flotten-, Routen- und Zeitmanagement von **Ports of Call** verbindet.

- **Setting:** Moderne Welt (Gegenwart); Start mit klapprigen Holzschiffen, Aufstieg bis zur Containerreederei.
- **Kernmechanik:** Globale Lieferzeiten, Wetterfenster, Hafenkapazitäten und dynamische Weltmarktpreise bestimmen den Erfolg.
- **Spielwelt:** Zoombare 2.5D/3D-Weltkarte mit stylischen Low-Poly-Modellen (Schiffe, Kräne, Lagerhäuser, Inseln) und lebendigen Wasser-/Wetter-Animationen.
- **Plattformen:** Cross-Platform als **Progressive Web App (PWA)** für Desktop (PC/Mac) und Mobile (iPad/iPhone) mit Touch- & Maus-Steuerung.
- **Modus:** Fokus auf Singleplayer (mit Offline-Fortschritt); Architektur vorbereitet für späteren asynchronen oder Echtzeit-Multiplayer.

## Tech-Stack

- **Sprache:** TypeScript (Strict Mode)
- **Build & PWA:** Vite + `vite-plugin-pwa` (Offline-Caching, Home-Screen-Installation)
- **3D-Engine & Rendering:** Three.js + React Three Fiber (R3F) + `camera-controls` (für flüssiges Pan/Pinch-to-Zoom von der Weltkarte bis in den Hafen)
- **UI / HUD:** React + Tailwind CSS (Overlay-Menüs für Handelsrouten, Frachtbriefe, Schiffs-Upgrades und _Ports of Call_-Ereignisse)
- **State & Persistence:** Zustand (Client-State) + Dexie.js / IndexedDB (lokale Spielstände)

## Architektur-Prinzipien

1. **Headless Simulation Core (`/src/core`):**
   Die gesamte Spiellogik (Produktion, Schiffsbewegung, Treibstoffverbrauch, Lieferzeiten, Marktschwankungen) läuft strikt getrennt von UI und 3D-Rendering in reinem TypeScript. Das ermöglicht deterministische Tests und eine spätere Auslagerung auf einen Multiplayer-Server.
2. **Tick- & Timestamp-basiert:**
   Die Simulation arbeitet in diskreten Ticks (mit einstellbarer Spielgeschwindigkeit: Pause, 1x, 2x, 5x). Beim Schließen der App auf Mobilgeräten wird beim nächsten Öffnen die vergangene Realzeit über Timestamps nachsimuliert.
3. **Mobile-First Asset-Pipeline:**
   Einsatz von Draco-komprimierten `.glb`-Modellen, geringem Polycount und performanten Shadern, um das iOS Safari WebGL-Speicherlimit sicher einzuhalten.
