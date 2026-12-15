# Tech-Stack

## Übersicht

| Bereich | Technologie | Zweck |
|---|---|---|
| Sprache | TypeScript (strict) | Typsicherheit in Simulation, UI und Rendering |
| Build | Vite | Schneller Dev-Server, Bundling, Code-Splitting |
| PWA | `vite-plugin-pwa` (Workbox) | Offline-Caching, Installation auf dem Home-Screen |
| 3D | Three.js + React Three Fiber (R3F) | Rendering der Welt- und Hafenansicht |
| 3D-Helfer | `@react-three/drei` | Loader (GLTF/Draco/KTX2), Instancing, Helfer |
| Kamera | `camera-controls` (z. B. über drei `<CameraControls>`) | Pan, Zoom, Pinch, Rotate für Maus und Touch |
| UI / HUD | React + Tailwind CSS | Menüs, Routen-Editor, Frachtbriefe, Upgrades, Ereignisse |
| Client-State | Zustand | UI-State und abonnierbare Snapshots der Simulation |
| Persistenz | Dexie.js (IndexedDB) | Lokale Spielstände |

## Ergänzungen (empfohlen, bisher nicht festgelegt)

| Bereich | Vorschlag | Grund |
|---|---|---|
| Tests | Vitest | Nutzt die Vite-Konfiguration; ideal für den headless Core |
| E2E | Playwright | Smoke-Tests der PWA, inkl. WebKit (Safari-Nähe) |
| Lint/Format | ESLint (typescript-eslint) + Prettier | Konsistenz |
| Worker-Kommunikation | Comlink | Einfache, typisierte RPC zum Simulation-Worker |
| Zufall | Eigener seeded PRNG (z. B. mulberry32/xoshiro) | Determinismus, reproduzierbare Tests und Saves |
| Schema/Validierung | Zod | Spielstand-Migrationen und Daten-Dateien (Waren, Gebäude) validieren |
| Assets | `gltf-transform` CLI | Draco/Meshopt-Kompression, KTX2-Texturen, Optimierung in der Pipeline |
| Performance | `r3f-perf` / `stats.js` (nur Dev) | Draw Calls, FPS, Speicher überwachen |
| Paketmanager | pnpm | Schnell, strikt; Workspaces falls der Core als eigenes Paket ausgelagert wird |

## Begründung der Kernentscheidungen

- **PWA statt nativer App:** Ein Codebase für Desktop und Mobile, keine Store-Abhängigkeit. Einschränkungen auf iOS siehe [04-bewertung.md](04-bewertung.md).
- **R3F statt reinem Three.js:** Deklarative Szenenbeschreibung passt gut zu React-UI; Rendering-State bleibt aber bewusst schlank (siehe Architektur).
- **Zustand statt Redux:** Wenig Boilerplate, unterstützt selektive Subscriptions und transiente Updates ohne React-Rerender.
- **Dexie statt localStorage:** Spielstände können groß werden; IndexedDB ist asynchron und deutlich großzügiger im Speicher.

## Mindestanforderungen (Ziel)

- Aktuelle Versionen von Chrome, Edge, Firefox, Safari (macOS/iOS/iPadOS)
- WebGL 2 (WebGPU optional zu einem späteren Zeitpunkt)
- Referenzgeräte für Performance-Budgets: ein älteres iPhone (z. B. 3–4 Jahre alt) und ein Mittelklasse-Laptop mit integrierter Grafik
