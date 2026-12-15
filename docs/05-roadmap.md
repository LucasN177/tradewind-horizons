# Roadmap

Ziel: Den Kern-Loop so früh wie möglich spielbar machen und erst danach in Breite und Optik investieren.

## Meilenstein 0 – Projektgerüst ✅

- Vite + React + TypeScript (strict), Tailwind, ESLint/Prettier, Vitest
- PWA-Grundkonfiguration (Manifest, Service Worker, Offline-Start)
- Ordnerstruktur gemäß [03-architektur.md](03-architektur.md), Import-Regel für `core`
- CI: Lint, Typecheck, Tests
- Deployment auf GitHub Pages zum Testen als PWA (siehe [07-entwicklung.md](07-entwicklung.md))

## Meilenstein 1 – Headless Core (ohne Grafik) ✅

- GameState-Modell, Tick-Schleife, seeded PRNG
- 3 Waren, 1 Produktionskette, 2 Inseln, 1 Schiffstyp, 1 Route
- Einfacher Markt mit Angebot/Nachfrage-Preis
- Commands und Unit-Tests; Determinismus-Test (gleicher Seed + Commands ⇒ gleicher State)
- Umsetzung und Regeln: [08-simulation.md](08-simulation.md)

## Meilenstein 2 – Spielbarer Prototyp (MVP) ✅ (Playtest offen)

- Core im Web Worker, Snapshots nach Zustand
- 2D-Weltkarte (SVG) mit Platzhalter-Grafik
- HUD: Geld, Lager, Schiffe, Route anlegen, Gebäude bauen, Geschwindigkeit
- Stopp-Option „warten bis voll beladen" (Erkenntnis aus M1)
- Speichern/Laden mit Dexie, Autosave, Export/Import (siehe [09-speichern.md](09-speichern.md))
- PWA-Update nur nach Bestätigung, vorher wird gespeichert
- **Ziel:** Macht der Kern-Loop Spaß? Playtest auf Desktop und iPhone/iPad

## Meilenstein 3 – Systeme vertiefen ✅ (Balancing offen)

- Hafenkapazitäten, Warteschlangen, Liegegeld, Hafenausbau in 4 Stufen
- Wetter mit Vorhersage (Wetterfenster), Sturm hält Schiffe im Hafen
- Lieferverträge mit Fristen, Prämie und Strafe
- Offline-Catch-up als Einstellung (siehe [09-speichern.md](09-speichern.md#während-du-weg-warst))
- Weltereignisse: Nachfrageboom, Hafenstreik
- Schiffszustand: Verschleiß, Reparatur, Pannen
- Treibstoffpreis als Marktgröße
- Spielstand-Migration v1 → v2

## Meilenstein 4 – Optik & Mobile-Politur ✅ (Messung auf Referenzgeräten offen)

- Low-Poly-Modelle prozedural im Code; Asset-Pipeline für spätere Modelle vorbereitet (gltf-transform, Meshopt, WebP; KTX2 zurückgestellt)
- Weltansicht und Hafenansicht mit Kameraflug
- Wasser-Shader, Wolken und Regen, Qualitätsstufen mit automatischer Anpassung und 2D-Rückfall
- Touch-Bedienung, Performance-Budgets und Debug-Anzeige (`?debug`), siehe [10-grafik.md](10-grafik.md)

## Meilenstein 5 – Inhalt & Balancing ✅ (Playtest offen)

- 12 Waren in fünf Ketten (Brot, Fisch, Holz, Stahl, Elektronik), 12 Gebäude, 5 Schiffsklassen, siehe [11-inhalt.md](11-inhalt.md)
- Zwei Modi: Endlosspiel „Smaragd-Archipel“ (8 Inseln) und Kampagne mit drei Kapiteln
- Progression über Geld und Voraussetzungen: Inseln erschließen, Vorkommen, Hafenstufen, Kühlschiff, Ansehen
- Bankrott, Ansehen, Ziele, Sieg/Niederlage; Verkaufsaufträge (Auto-Verkauf)
- Einführung „Erste Schritte“ im ersten Kapitel
- Balancing-Bots prüfen, dass jede Kampagne in der Frist gewinnbar ist

## Meilenstein 6 – Release-Vorbereitung (Version 0.6.0; Playtest und Gerätemessung offen)

- ⏳ Playtest mit ein paar Spielern; Balancing und Einführung nach ihren Rückmeldungen anpassen (Ablauf in [12-release.md](12-release.md#playtest))
- ✅ Sound: Meeresrauschen, Möwen, Schiffshorn, Effekte und ruhige Musik, alles im Browser erzeugt; Lautstärke für Musik und Geräusche
- ✅ Finanzübersicht: Einnahmen und Ausgaben nach Tag, Art, Schiff und Route
- ⏳ Messung auf echten Geräten (Anleitung in [12-release.md](12-release.md#gerätemessung)); vorab hat die Stufe „Niedrig“ ein einfacheres Wasser bekommen
- ✅ Version 0.6.0 auf GitHub Pages mit Versionsnummer, Änderungsliste (CHANGELOG.md, im Spiel „Was ist neu“) und Hinweis auf neue Versionen

## Später

- Cloud-Sync von Spielständen
- Asynchroner Multiplayer (gemeinsamer Markt)
- WebGPU-Renderer
