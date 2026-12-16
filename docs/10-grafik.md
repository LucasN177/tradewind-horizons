# Grafik und Ton (Stand Meilenstein 6)

Die Welt wird mit Three.js über React Three Fiber (R3F) gezeichnet. Die 2D-Karte aus Meilenstein 2 bleibt als Rückfall erhalten.

## Ansichten

| Ansicht      | Was man sieht                                                                                     | Wie man hinkommt                                                      |
| ------------ | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Hauptmenü    | Titel und Menü über der langsam drehenden Welt des aktuellen Spiels; das Spiel ist pausiert.      | App-Start; „☰“ in der Kopfleiste                                     |
| Weltansicht  | Alle Inseln, Routen, fahrende Schiffe, Wetter. Die Kamera passt sich dem Seitenverhältnis an.     | „Weiterspielen“ oder neues Spiel im Hauptmenü; „← Weltkarte“          |
| Hafenansicht | Kamera fliegt von der Seeseite an den Hafen: Kai, Kräne, Liegeplätze, wartende Schiffe vor Anker. | Doppelklick auf eine Insel oder „Hafen ansehen“ im Insel-Panel        |
| 2D-Karte     | SVG-Karte ohne WebGL                                                                              | Einstellung „2D-Karte“, kein WebGL, Absturz der 3D-Ansicht, Ladephase |

- Der Kameraflug bricht ab, sobald der Spieler selbst zieht oder zoomt.
- Hat der Spieler die Ansicht selbst bewegt (ziehen, zoomen, Minimap), passt eine Größenänderung (z. B. das Detail-Panel geht auf) die Kamera nicht mehr auf die Gesamtansicht an. Erst ein Wechsel Hafen ↔ Weltkarte setzt das zurück.
- **Minimap** (`src/ui/Minimap.tsx`, nur in 3D): SVG in Spielkoordinaten. `render/minimap.ts` verbindet sie mit der 3D-Ansicht wie `labels.ts`: Die Kamera schreibt jeden Frame ihren Sichtbereich auf dem Meer (die vier Bildecken, auf die Wasserfläche projiziert) in ein Polygon, und ein Klick ruft `lookAt` auf. Aus der Hafenansicht merkt sich `pending` das Ziel, bis die Weltansicht aktiv ist.
- Bedienung: Maus links ziehen = verschieben, rechts = drehen, Rad = zoomen. Touch: ein Finger verschiebt, zwei Finger zoomen und verschieben. Drehen mit zwei Fingern ist aus, weil sich die Karte auf dem iPad beim Zoomen ständig mitdrehte; es lässt sich unter ⚙ → Steuerung einschalten.
- Antippen wählt Inseln und Schiffe. Bewegt sich der Finger mehr als 8 px, gilt es als Ziehen, nicht als Auswahl. Schiffe haben eine unsichtbare, auf Touch-Geräten größere Trefferfläche.

## Modelle

Es gibt noch keine Modell-Dateien. Alles ist prozedural aus einfachen Formen gebaut (Low-Poly, `flatShading`):

- **Inseln:** Sandsockel und Grasplateau mit eigenem Küstenumriss (zwei Wellen mit Zahl, Stärke und Phase aus dem Hash der Insel-ID). Die Landschaft folgt den Vorkommen (`src/render/islandStyle.ts`):
  - **Fels** (Erz-, Kohle-, Kupfermine): Bergkette mit hellen Gipfeln, lose Felsen, wenige Nadelbäume.
  - **Wald** (Forstwirtschaft): dichter Nadelwald und ein bewaldeter Hügel.
  - **Atoll** (Fischerei): breiter heller Strand, Palmen.
  - **Wiese** (ohne Vorkommen, je nach Hash sonst Atoll): sanfte Hügel, runde Laubbäume.
- Bäume, Felsen und Hügel einer Insel werden zu einem Mesh mit Vertex-Farben zusammengeführt: ein Draw Call pro Insel, egal wie viele Bäume. Noch nicht erschlossene Inseln sind blasser, ihre Landschaft bleibt aber erkennbar.
- **Gebäude:** Getreidefarm (Feld, Scheune), Mühle (Flügel drehen sich, solange sie produziert), Bäckerei.
- **Hafen je Ausbaustufe:** Holzsteg → Kaimauer mit Mobilkran → Stückgut-Terminal mit Lagerhalle und Drehkränen → Containerterminal mit Portalkränen und Containerstapeln (instanziert).
- **Schiff:** Alter Holzkutter mit Rumpf, Steuerhaus, Mast und Segel; dunkleres Holz unter 50 % Zustand. Schaukeln im Sturm stärker.

Die Häfen zeigen zur Mitte des Archipels, also zu den anderen Inseln. Liegeplätze werden entlang des Kais verteilt, wartende Schiffe ankern in Reihen davor (`src/render/layout.ts`, getestet).

## Wasser und Wetter

- **Wasser:** eigener Shader. Vier überlagerte Wellenzüge mit glatten Normalen, darauf feine Kräuselwellen aus Rauschen. In Inselnähe flachen die Wellen ab und das Wasser wird zur türkisen Lagune mit Brandung am Ufer. Dazu Himmelsspiegelung bei flachem Blickwinkel (Fresnel), Sonnenglitzern und Schaum auf hohen Wellenkämmen. Der Shader nutzt Szenen-Nebel, Tone-Mapping und Farbraum wie die übrigen Materialien. Kräuselwellen und Glitzern blenden aus, wo ein Pixel zu viel Wasser abdeckt; große Wellen laufen in der Ferne flach aus. Beides verhindert Flimmern am Horizont. Die Wellenauflösung hängt von der Qualitätsstufe ab.
- **Wind:** helle Wolken über der Insel.
- **Sturm:** dunkle Wolken und Regen. Die Regentropfen bewegt allein die Grafikkarte (Shader), ohne Rechenarbeit pro Bild.

## Ton

- Alles wird mit der Web Audio API im Browser erzeugt (`src/audio/engine.ts`): keine Audiodateien, nichts zu laden oder zu lizenzieren.
- **Umgebung:** Meeresrauschen aus zwei gefilterten Rauschschichten, die langsam an- und abschwellen; ab und zu Möwen. In der Hafenansicht wird beides lauter.
- **Effekte:** Klick bei Knöpfen, Münzen bei Verkäufen und erfüllten Verträgen, Hämmern beim Bauen, Schiffshorn beim Ablegen, Warnton bei Ablehnungen und Problemen, Donner bei Sturm, Akkorde bei Zielen, Sieg und Niederlage. Welche Meldung welchen Klang macht, steht in `src/audio/sounds.ts`. Jeder Klang hat einen Mindestabstand, damit es bei 5× nicht dauernd klingelt.
- **Musik:** ruhige, zufällig erzeugte Musik in D-Dur-Pentatonik über der Akkordfolge D – h – G – A, ein Takt etwa alle 5 Sekunden.
- Zwei Regler in den Einstellungen: „Musik“ und „Meer und Geräusche“ (0 = aus). Ton startet erst nach dem ersten Tippen (Vorgabe der Browser) und verstummt, wenn die App im Hintergrund ist.

## Qualitätsstufen

Einstellung unter ⚙ → Grafik.

| Stufe   | Pixeldichte max. | Kantenglättung | Schatten | Wellenauflösung | Wasserdetails | Regentropfen | Bäume je Insel |
| ------- | ---------------- | -------------- | -------- | --------------- | ------------- | ------------ | -------------- |
| Hoch    | 2                | ja             | ja       | 160 × 160       | ja            | 900          | 9              |
| Mittel  | 2                | ja             | nein     | 90 × 90         | ja            | 400          | 6              |
| Niedrig | 1,5              | nein           | nein     | 24 × 24         | nein          | 120          | 3              |

Tablets und Handys haben eine Pixeldichte von 2 bis 3. Liegt die Obergrenze darunter, wird das Bild hochskaliert und wirkt unscharf; deshalb rendern „Hoch“ und „Mittel“ seit 0.6.1 mit 2. Die Schattenkarte hat 4096 × 4096 Pixel.

Wasserdetails sind Kräuselwellen, Sonnenglitzern, Brandung und Schaum. Ohne sie bleiben Wellen, Lagunenfarbe und Himmelsspiegelung.

- **Automatisch (Standard):** Die Startstufe ergibt sich aus Kernen, Arbeitsspeicher und Touch-Bildschirm. Fällt die Bildrate, geht es eine Stufe runter; läuft es wieder flüssig, höchstens bis zur Startstufe hoch (`PerformanceMonitor` aus der Bibliothek drei).
- Ist die Seite unsichtbar, wird nicht heruntergestuft, weil der Browser dort ohnehin drosselt.

## Performance-Budgets

| Messgröße              | Budget                                      | Gemessen (Startszenario)               |
| ---------------------- | ------------------------------------------- | -------------------------------------- |
| Bildrate               | 60 fps Desktop, ≥ 30 fps Mittelklasse-Handy | 60 fps im Desktop-Browser              |
| Draw Calls             | ≤ 200 (hoch), ≤ 100 (niedrig)               | ca. 140 (hoch), 62 (niedrig)           |
| Dreiecke               | ≤ 150 000 (hoch), ≤ 30 000 (niedrig)        | ca. 54 000 (hoch), ca. 2 000 (niedrig) |
| 3D-Chunk (nachgeladen) | ≤ 1,1 MB minifiziert / ≤ 300 kB gzip        | 977 kB / 260 kB                        |

- Messen: `?debug` an die Adresse hängen (z. B. `http://localhost:5173/?debug`). Oben rechts erscheinen fps, Draw Calls, Dreiecke und die aktive Stufe.
- **Referenzgeräte:** Die Messung auf echten Geräten (iPhone, Mittelklasse-Android, älteres iPad) steht noch aus. Der Browser-Pane im Test lieferte nur Desktop-Werte.
- Schiffspositionen kommen 10-mal pro Sekunde aus dem Worker. Gezeichnet wird mit 60 fps: `useFrame` gleitet weich zur neuen Position, ohne React neu zu rendern. Inseln rendern nur neu, wenn sich etwas Sichtbares ändert (Ausbaustufe, Wetter, Gebäude, Auswahl).

## Ladeverhalten

- Der 3D-Code (three.js, R3F, drei) ist ein eigener Chunk. Bis er geladen ist, zeigt das Spiel die 2D-Karte; HUD und Simulation laufen sofort.
- Der Chunk wird vom Service Worker vorgeladen, die 3D-Ansicht funktioniert also auch offline.
- Inselnamen sind normale HTML-Elemente über dem Canvas. Sie werden jedes Bild an die projizierte Position geschoben (gestochen scharf, keine zusätzlichen React-Wurzeln).

## Asset-Pipeline (für spätere Modelle)

```powershell
pnpm assets
```

- Liest `assets/models/*.glb|gltf` und schreibt optimierte Dateien nach `public/models/`. Dabei werden Geometrien mit Meshopt komprimiert und Texturen in WebP bis 1024 px umgewandelt (`scripts/optimize-assets.mjs`, nutzt `@gltf-transform/cli` über `pnpm dlx`).
- **Meshopt statt Draco:** Der Meshopt-Decoder ist in three.js enthalten. Draco lädt seinen WASM-Decoder standardmäßig von einem CDN und würde offline nicht funktionieren.
- **KTX2 ist zurückgestellt:** Es braucht das Werkzeug `toktx` und die Basis-Transcoder-Dateien im Cache. Lohnt sich erst bei großen Texturen.
- **Noch nicht ausprobiert:** Bisher gibt es keine Modelle. Der Lauf mit einem Testmodell lädt das CLI aus dem Netz und steht noch aus.

## Code

| Datei                           | Aufgabe                                                                        |
| ------------------------------- | ------------------------------------------------------------------------------ |
| `src/ui/Scene.tsx`              | Wahl 2D/3D, Nachladen, Rückfall bei Fehlern, Hafenleiste, Debug-Anzeige        |
| `src/render/WorldView.tsx`      | Canvas, Licht, Inseln, Schiffe, Routen, Kamera, Qualitätsanpassung             |
| `src/render/layout.ts`          | Reine Geometrie: Weltkoordinaten, Häfen, Liegeplätze, Kameraabstand (getestet) |
| `src/render/quality.ts`         | Qualitätsstufen und Geräteerkennung (getestet)                                 |
| `src/render/IslandModel.tsx`    | Insel und Gebäude                                                              |
| `src/render/PortModel.tsx`      | Hafen je Ausbaustufe                                                           |
| `src/render/ShipModel.tsx`      | Holzkutter                                                                     |
| `src/render/Water.tsx`          | Wasser-Shader                                                                  |
| `src/render/WeatherEffects.tsx` | Wolken und Regen                                                               |
| `src/render/IslandLabels.tsx`   | Inselnamen als DOM-Ebene                                                       |
| `src/render/minimap.ts`         | Brücke Minimap ↔ 3D-Kamera, Kartenrahmen (getestet)                            |
