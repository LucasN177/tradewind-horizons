# Tech-Stack

## Übersicht

| Bereich      | Technologie                                            | Zweck                                                                         |
| ------------ | ------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Sprache      | TypeScript (strict)                                    | Typsicherheit in Simulation, UI und Rendering                                 |
| Build        | Vite                                                   | Schneller Dev-Server, Bundling, Code-Splitting                                |
| PWA          | `vite-plugin-pwa` (Workbox)                            | Offline-Caching, Installation auf dem Home-Screen                             |
| 3D           | Three.js + React Three Fiber (R3F)                     | Rendering der Welt- und Hafenansicht                                          |
| 3D-Helfer    | `@react-three/drei`                                    | Loader (GLTF/Draco/KTX2), Instancing, Helfer                                  |
| Kamera       | `camera-controls` (z. B. über drei `<CameraControls>`) | Pan, Zoom, Pinch, Rotate für Maus und Touch                                   |
| UI / HUD     | React + Tailwind CSS                                   | Menüs, Routen-Editor, Frachtbriefe, Upgrades, Ereignisse                      |
| UI-Verhalten | Radix UI (Primitives)                                  | Ungestylte, barrierearme Dialoge, Tabs, Tooltips, Menüs; Styling per Tailwind |
| Client-State | Zustand                                                | UI-State und abonnierbare Snapshots der Simulation                            |
| Persistenz   | Dexie.js (IndexedDB)                                   | Lokale Spielstände                                                            |

## Ergänzungen (empfohlen, bisher nicht festgelegt)

| Bereich                | Vorschlag                                      | Grund                                                                         |
| ---------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------- |
| Tests                  | Vitest                                         | Nutzt die Vite-Konfiguration; ideal für den headless Core                     |
| E2E                    | Playwright                                     | Smoke-Tests der PWA, inkl. WebKit (Safari-Nähe)                               |
| Lint/Format            | ESLint (typescript-eslint) + Prettier          | Konsistenz                                                                    |
| Worker-Kommunikation   | Comlink                                        | Einfache, typisierte RPC zum Simulation-Worker                                |
| Zufall                 | Eigener seeded PRNG (z. B. mulberry32/xoshiro) | Determinismus, reproduzierbare Tests und Saves                                |
| Schema/Validierung     | Zod                                            | Spielstand-Migrationen und Daten-Dateien (Waren, Gebäude) validieren          |
| Assets                 | `gltf-transform` CLI                           | Draco/Meshopt-Kompression, KTX2-Texturen, Optimierung in der Pipeline         |
| Spielstand-Kompression | fflate                                         | Spielstand als komprimierter Block in IndexedDB speichern                     |
| Performance            | `r3f-perf` / `stats.js` (nur Dev)              | Draw Calls, FPS, Speicher überwachen                                          |
| Paketmanager           | pnpm                                           | Schnell, strikt; Workspaces falls der Core als eigenes Paket ausgelagert wird |

## Begründung der Kernentscheidungen

- **PWA statt nativer App:** Ein Codebase für Desktop und Mobile, keine Store-Abhängigkeit. Einschränkungen auf iOS siehe [04-bewertung.md](04-bewertung.md).
- **R3F statt reinem Three.js:** Deklarative Szenenbeschreibung passt gut zu React-UI; Rendering-State bleibt aber bewusst schlank (siehe Architektur).
- **Zustand statt Redux:** Wenig Boilerplate, unterstützt selektive Subscriptions und transiente Updates ohne React-Rerender.
- **Dexie statt localStorage:** Spielstände können groß werden; IndexedDB ist asynchron und deutlich großzügiger im Speicher.

## Bewusst nicht gewählt (vorerst)

| Option                            | Warum nicht jetzt                                                                                                                                                     |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ECS-Bibliothek (bitecs, miniplex) | Bei einigen hundert Schiffen und Gebäuden reichen einfache Datenobjekte mit Systemfunktionen. Erst bei Performance-Problemen mit sehr vielen Entitäten erneut prüfen. |
| WebGPU-Renderer                   | Der WebGPU-Renderer von Three.js ist mit R3F noch nicht ausgereift genug. Start mit WebGL2; Umstieg später möglich.                                                   |
| Babylon.js / PlayCanvas           | Technisch geeignet, aber der Vorteil, React für HUD und 3D-Szene gemeinsam zu nutzen, ginge verloren.                                                                 |
| Godot (Web-Export)                | Große Downloads und schwache Unterstützung auf iOS Safari.                                                                                                            |

## Option für später: native Hülle mit Capacitor

Falls die PWA-Grenzen auf iOS zu stark stören (Speicher-Eviction, Sichtbarkeit im App Store, In-App-Käufe, Push), kann die App mit **Capacitor** in eine native iOS-/Android-App verpackt werden. Das erfordert keinen Umbau der Architektur. Voraussetzung: Plattformspezifisches (Speicher, Dateizugriff für Export/Import) hinter kleinen Schnittstellen kapseln, statt Browser-APIs überall direkt aufzurufen.

## Mindestanforderungen (Ziel)

- Aktuelle Versionen von Chrome, Edge, Firefox, Safari (macOS/iOS/iPadOS)
- WebGL 2 (WebGPU optional zu einem späteren Zeitpunkt)
- Referenzgeräte für Performance-Budgets: ein älteres iPhone (z. B. 3–4 Jahre alt) und ein Mittelklasse-Laptop mit integrierter Grafik
