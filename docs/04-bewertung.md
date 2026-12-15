# Bewertung der gewählten Aspekte

Review der im README festgelegten Vision, des Tech-Stacks und der Architektur-Prinzipien (Stand Dezember 2026).

**Fazit:** Der Tech-Stack passt und sollte in seinen Kernentscheidungen beibehalten werden; nötig sind nur Ergänzungen. Die Entscheidungen sind insgesamt stimmig und passen gut zueinander. Der headless Simulation-Core ist die wichtigste und richtige Entscheidung. Die größten Risiken liegen nicht im Stack, sondern in **Scope**, **iOS-Einschränkungen von PWAs** und dem **Offline-Catch-up**.

## Was gut passt

| Aspekt                                  | Bewertung                                                                        |
| --------------------------------------- | -------------------------------------------------------------------------------- |
| TypeScript strict                       | Richtig für eine zustandsreiche Simulation; fängt viele Fehler früh.             |
| Vite + `vite-plugin-pwa`                | Etablierter Standard, gute DX, Workbox-basiertes Caching.                        |
| Three.js + R3F                          | Passend für stilisierten Low-Poly-Look; großes Ökosystem (drei, postprocessing). |
| `camera-controls`                       | Gute Wahl für Pan/Pinch/Zoom auf Maus und Touch; in drei bereits integriert.     |
| React + Tailwind fürs HUD               | Menülastiges Spiel profitiert von einer echten UI-Bibliothek statt UI in WebGL.  |
| Zustand                                 | Leichtgewichtig, unterstützt transiente Updates – wichtig für 3D.                |
| Dexie / IndexedDB                       | Richtige Wahl für größere Spielstände.                                           |
| Headless Core                           | Ermöglicht Tests, Determinismus, Worker-Auslagerung und späteren Server.         |
| Tick-basiert mit Geschwindigkeitsstufen | Genre-typisch und gut testbar.                                                   |
| Draco + Low-Poly                        | Sinnvoll für Download-Größe und Mobile.                                          |

## Risiken und Empfehlungen

### 1. Scope (hoch)

Die Kombination aus Aufbau-/Produktionsketten **und** globaler Flotten-/Routen-Simulation ist sehr umfangreich.
**Empfehlung:** Klarer MVP mit wenigen Waren, wenigen Inseln und einem Schiffstyp (siehe [05-roadmap.md](05-roadmap.md)). Erst den Spielspaß des Kern-Loops beweisen, dann Systeme erweitern. Anfangs gerne mit Platzhaltergrafik (Boxen) arbeiten.

### 2. Offline-Fortschritt vs. Spielgefühl (hoch)

Aufbauspiele laufen klassisch nur, wenn gespielt wird; Offline-Fortschritt erzeugt eher ein „Idle-Game"-Gefühl. Zudem kann naive Nachsimulation vieler Stunden auf dem Handy lange dauern.
**Empfehlungen:**

- Entschieden (M3): Offline-Fortschritt ist eine Spielereinstellung, siehe „Getroffene Entscheidungen".
- Falls ja: Obergrenze setzen und event-basiert statt tickweise nachsimulieren.
- Offline-Fortschritt sollte nicht zu Verlusten führen, die der Spieler nicht verhindern konnte (z. B. Sturm zerstört Schiff, während App geschlossen ist).

### 3. iOS/iPadOS-PWA-Einschränkungen (mittel–hoch)

- Kein Hintergrund-Ausführen – passt zum Timestamp-Ansatz, Simulation läuft nur im Vordergrund.
- Safari kann Website-Daten bei längerer Nichtnutzung löschen; installierte Home-Screen-Apps sind weniger betroffen, aber nicht garantiert sicher.
  → `navigator.storage.persist()`, Export/Import von Spielständen, optional später Cloud-Sync.
- Begrenzter WebGL-Speicher; **Texturen** sind meist das größere Problem als Polygone.
  → KTX2/Basis-Texturen zusätzlich zu Draco, Texturatlanten, Speicherbudget pro Szene.
- Draco-Decoder (WASM) und Modelle müssen im Service-Worker-Cache landen, sonst funktioniert Offline-Start nicht.

### 4. Performance von Simulation + Rendering auf einem Thread (mittel)

Die README legt nicht fest, wo der Core läuft.
**Empfehlung:** Core im **Web Worker**, damit Catch-up und viele Entitäten das Rendering nicht blockieren. Die Trennung im README macht das ohne Umbau möglich.

### 5. Zustand als Brücke (mittel)

Wird der komplette Sim-State bei jedem Tick in Zustand geschrieben, rendern React-Komponenten unnötig oft neu.
**Empfehlung:** Core-State bleibt im Worker; Zustand hält nur gedrosselte Snapshots/Diffs und UI-State. 3D liest Positionen transient in `useFrame`.

### 6. Determinismus (mittel)

„Deterministische Tests" setzt voraus: seeded PRNG, keine Systemzeit im Core, feste Tick-Länge, Ganzzahlen für Geld/Mengen, stabile Iterationsreihenfolge. Ohne diese Regeln von Anfang an ist Determinismus später schwer nachzurüsten.

### 7. Zoom von Weltkarte bis Hafen (mittel)

Eine durchgehende Szene in Weltmaßstab führt zu Präzisionsproblemen (Float32) und hohem Speicherbedarf.
**Empfehlung:** Zwei Ansichten (WorldView/PortView) mit LOD und weichem Kameraübergang.

### 8. Multiplayer-Vorbereitung (niedrig)

Asynchroner Multiplayer ist mit dem Ansatz realistisch. **Echtzeit-Multiplayer und Offline-Fortschritt/variable Spielgeschwindigkeit widersprechen sich** (wer bestimmt die Geschwindigkeit?). Empfehlung: Multiplayer-Vorbereitung auf Commands + Determinismus beschränken, nichts weiter vorab bauen.

### 9. Fehlende Bausteine im Stack (niedrig)

Test-Framework, Linting, Worker-RPC, PRNG, Save-Migrationen, Spielstand-Format, UI-Primitives (Radix) und Asset-Pipeline sind noch nicht festgelegt. Vorschläge siehe [02-tech-stack.md](02-tech-stack.md#ergänzungen-empfohlen-bisher-nicht-festgelegt).

### 10. Fehlendes Alleinstellungsmerkmal (mittel)

Die Vision beschreibt eine Genre-Mischung, aber keinen eigenen Kern.
**Empfehlung:** „Timing als Kernmechanik" (siehe [01-spielidee.md](01-spielidee.md#alleinstellungsmerkmal-timing-als-kernmechanik)) festlegen und Features daran messen. Dazu kurze Sessions auf dem Smartphone bewusst gestalten.

### 11. 3D zu früh (mittel)

3D-Optik ist teuer und sagt wenig darüber, ob der Kern-Loop Spaß macht.
**Empfehlung:** Den Loop zuerst mit Core und einfachem 2D-/Tabellen-HUD testen; 3D erst, wenn der Loop trägt (Meilensteine 1–2 der Roadmap).

### 12. iOS-Grenzen langfristig (niedrig)

Falls die PWA-Einschränkungen zu stark werden, bleibt Capacitor als Ausweg. Dafür Plattform-APIs hinter Adaptern kapseln (siehe [03-architektur.md](03-architektur.md#plattform-abstraktion)).

### 13. Referenzen auf bestehende Spiele (niedrig)

Die README nennt konkrete Spieletitel als Vorbild. Als interne Genre-Beschreibung unproblematisch; für öffentliches Marketing, Store-Texte und im Spiel selbst sollte nur das Genre beschrieben werden, ohne fremde Marken, Namen, Assets oder Inhalte zu übernehmen.

## Getroffene Entscheidungen

| Thema               | Entscheidung                                                                                                                                                                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Setting             | Moderne Welt (Gegenwart). Der Spieler startet mit klapprigen Holzschiffen und modernisiert sich hoch, siehe [01-spielidee.md](01-spielidee.md#setting-moderne-welt-start-ganz-unten)                                                                                |
| Kartenmodell        | Fiktive Inselwelt (M5): mehrere Szenarien mit eigenen Inseln, keine reale Weltkarte                                                                                                                                                                                 |
| Ziel/Ende           | Beides als getrennte Modi (M5): Endlosspiel mit Etappenzielen und Kampagne mit Zielen und Zeitlimit; Bankrott nach 7 Tagen im Minus, Ansehen steuert Verträge                                                                                                       |
| Progression         | Geld + Voraussetzungen (M5): Inseln erschließen, Vorkommen, Hafenstufe für große Schiffe, Kühlschiff für Kühlware, Ansehen für große Verträge                                                                                                                       |
| Offline-Fortschritt | Spielereinstellung: „Welt läuft weiter" (Standard), „Nur Produktion" oder „Pausiert"; nachgerechnet werden höchstens 8 h (Standard) oder 24 h. 1 h Abwesenheit = 1 Spieltag, ohne schädliche Zufälle. Siehe [09-speichern.md](09-speichern.md#während-du-weg-warst) |

## Offene Entscheidungen

| #   | Frage           | Optionen                       |
| --- | --------------- | ------------------------------ |
| 5   | Monetarisierung | Einmalkauf · kostenlos · offen |
