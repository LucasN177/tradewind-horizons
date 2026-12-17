# Inhalt und Balancing (Stand Meilenstein 5)

Alle Werte stehen in `src/data`. Geld in Euro; ein Produktionszyklus dauert 2 Spielstunden (12 Zyklen pro Tag).

## Produktionsketten

| Kette      | Gebäude (Kosten · Unterhalt/Tag)                                                                                                   | Rezept je Zyklus                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Brot       | Getreidefarm (1.500 · 20) → Mühle (2.500 · 35) → Bäckerei (3.000 · 35)                                                             | → 2 Getreide · 2 → 1 Mehl · 1 → 2 Brot                                                 |
| Fisch      | Fischerei* (2.500 · 30) → Konservenfabrik (4.500 · 50)                                                                             | → 3 Frischfisch · 3 → 2 Konserven                                                      |
| Fisch 2    | Fischfarm (3.500 · 45) aus Getreide; Krabbenkutter* (3.500 · 35); Räucherei (3.500 · 35) aus Fisch und Rundholz                    | 2 Getreide → 2 Frischfisch · → 2 Krabben · 3 Frischfisch + 1 Rundholz → 2 Räucherfisch |
| Holz       | Forsthof* (2.000 · 25) → Sägewerk (4.000 · 45)                                                                                     | → 3 Rundholz · 3 → 2 Bretter                                                           |
| Stahl      | Eisenerzmine* (6.000 · 60) + Kohlemine* (5.500 · 55) → Stahlwerk (15.000 · 150)                                                    | → 3 Erz, → 3 Kohle · 3 + 3 → 3 Stahl                                                   |
| Elektronik | Kupfermine* (8.000 · 80) + Stahl → Elektronikwerk (30.000 · 250)                                                                   | → 2 Kupfer · 2 Kupfer + 1 Stahl → 2                                                    |
| Zement     | Steinbruch* (3.500 · 30) + Kohle → Zementwerk (7.000 · 60)                                                                         | → 3 Kalkstein · 3 Kalkstein + 1 Kohle → 2 Zement                                       |
| Textil     | Baumwollfeld* (2.500 · 25) → Spinnerei (4.500 · 45) → Weberei (6.000 · 60) → Kleiderfabrik (9.000 · 80)                            | → 3 Baumwolle · 3 → 2 Garn · 2 → 2 Stoff · 2 → 2 Kleidung                              |
| Rum        | Zuckerrohrfeld* (2.500 · 25) → Zuckermühle (4.000 · 40); Böttcherei (3.000 · 30) aus Brettern; → Rumbrennerei (8.000 · 70)         | → 3 Zuckerrohr · 3 → 2 Zucker · 2 Bretter → 2 Fässer · 2 Zucker + 1 Fass → 2 Rum       |
| Kaffee     | Kaffeeplantage* (3.000 · 30) → Kaffeerösterei (5.000 · 45); Kakaoplantage* (3.000 · 30) + Zucker → Schokoladenfabrik (10.000 · 85) | → 3 Rohkaffee · 3 → 2 Kaffee · → 3 Kakao · 2 Kakao + 1 Zucker → 2 Schokolade           |
| Obst       | Obstplantage* (2.500 · 25) → Saftpresse (4.000 · 40); + Zucker → Konfitürenküche (5.500 · 50)                                      | → 3 Früchte · 3 → 2 Saft · 2 Früchte + 1 Zucker → 2 Konfitüre                          |
| Glas       | Sandgrube* (2.500 · 25) + Kohle → Glashütte (6.500 · 55, Rang 1) + Bretter → Glaserei (5.000 · 45)                                 | → 3 Quarzsand · 3 Sand + 1 Kohle → 2 Glas · 2 Glas + 1 Brett → 2 Fenster               |

\* braucht ein passendes Vorkommen auf der Insel. Frischfisch, Krabben und Früchte sind Kühlware: nur das Kühlschiff transportiert sie, sonst werden sie vor Ort verarbeitet (Fisch zu Konserven oder Räucherfisch, Früchte zu Saft oder Konfitüre).

## Schiffe

Die Tempowerte gelten bei Schiffstempo „Normal“. Die Einstellung „Schiffstempo“ (seit 0.28.0; neue Spiele ×2, wählbar ×1, ×1,5, ×2, ×3, im Spiel jederzeit änderbar) multipliziert sie für alle Schiffe; Treibstoff und Verschleiß bleiben pro Seetag gleich.

| Stufe | Schiff                 | Preis   | Unterhalt/Tag | Ladung | Tempo (Einheiten/Tag) | Treibstoff/Tag | Besonderheit                          |
| ----- | ---------------------- | ------- | ------------- | ------ | --------------------- | -------------- | ------------------------------------- |
| 1     | Alter Holzkutter       | 4.000   | 50            | 40     | 440                   | 21             | Verschleißt schneller                 |
| 2     | Küstenmotorschiff      | 16.000  | 130           | 120    | 660                   | 70             | Stahlrumpf                            |
| 3     | Mehrzweckfrachter      | 45.000  | 300           | 300    | 740                   | 166            | Eigene Kräne: 120 Einheiten/h         |
| 4     | Kühlschiff             | 55.000  | 360           | 200    | 845                   | 194            | Kühlware, braucht Kaimauer            |
| 5     | Feeder-Containerschiff | 80.000  | 500           | 900    | 910                   | 386            | Nur Containerterminals (Hafenstufe 3) |
| 3     | Schlepper              | 12.000  | 80            | –      | 700                   | 40             | Anlegehilfe (siehe unten)             |
| 3     | Fähre                  | 25.000  | 160           | 20     | 820                   | 90             | 150 Fahrgäste, Fahrgeld               |
| 3     | Patrouillenboot        | 22.000  | 150           | –      | 1.000                 | 80             | Schutz vor Piraten                    |
| 3     | Massengutfrachter      | 32.000  | 220           | 600    | 560                   | 150            | Nur Schüttgut                         |
| 5     | Großes Containerschiff | 180.000 | 1.100         | 2.400  | 860                   | 820            | Nur Containerterminals (Hafenstufe 3) |

Häfen: Holzsteg → Kaimauer mit Mobilkran (6.000) → Stückgut-Terminal (20.000) → Containerterminal (60.000).

Neue Schiffsklassen (seit 0.19.0):

- **Massengutfrachter** (ab Reederei, 40 Stahl): lädt nur Schüttgut, also Getreide, Rundholz, Eisenerz, Kohle, Kalkstein, Baumwolle, Zuckerrohr, Rohkaffee und Kakaobohnen.
- **Schlepper** (ab Reederei, 10 Stahl): transportiert nichts. Liegt er an einer Insel, halbiert sich dort die feste Anlegezeit und der Umschlag steigt um 50 %. Mehrere Schlepper an einer Insel zählen nicht doppelt.
- **Fähre** (ab Reederei, 30 Bretter und 10 Stahl): kassiert bei jeder Ankunft Fahrgeld. Fahrgäste kommen nur von Inseln mit Wohnvierteln, Stadtvierteln oder Hotels: 60 je Wohlstandspunkt der Gebäude pro Takt, plus 30 je Wohlstand-Stufe. Es zählt die kleinere der beiden Inseln, höchstens 150 Fahrgäste. Ein Fahrschein kostet 2 € plus 0,5 Cent je Entfernungseinheit.
- **Großes Containerschiff** (ab Konzern, 150 Stahl und 20 Elektronik): fährt wie der Feeder nur Containerterminals an, hat aber die 2,7-fache Ladung.

## Stufen der Reederei (seit 0.11.0)

Das beste Ansehen, das die Reederei je hatte, bestimmt ihre Stufe. Eine erreichte Stufe bleibt, auch wenn das Ansehen später sinkt. Ansehen startet bei 50 und steigt um 5 je erfülltem Vertrag (−10 je verpasstem).

| Stufe          | Ab Ansehen | Schaltet frei                                                                                                                                                                    |
| -------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🛶 Kleinreeder | 0          | Alles Übrige                                                                                                                                                                     |
| ⚓ Reederei    | 60         | Mehrzweckfrachter, Massengutfrachter, Schlepper, Eisbrecher, Fähre, Stückgut-Terminal, Zementwerk, Glashütte, Weberei, Rumbrennerei, Konfitürenküche, Markthalle, Reedereikontor |
| 🏛️ Handelshaus | 75         | Stahlwerk, Kupfermine, Kühlschiff, Kleiderfabrik, Schokoladenfabrik, Stadtviertel, Hotel, Konstruktionsbüro                                                                      |
| 👑 Konzern     | 85         | Elektronikwerk, Feeder-Containerschiff, Großes Containerschiff, Containerterminal                                                                                                |

Kapitel 3 startet als Handelshaus (Ansehen 75), die anderen Szenarien bei 50.

## Gefahren auf See (seit 0.27.0)

Nur im Endlosspiel, drei eigene Schalter: „Nebelbänke auf See“, „Hurrikane“, „Havarien“.

- **Nebelbänke:** Mit 35 % am Tag entsteht eine Nebelbank auf See (höchstens 3, Radius 110–190, 12–36 Stunden). Schiffe darin fahren mit halber Kraft, außer sie sehen durch den Nebel (Forschungsschiff, Nachrüstung Radar). Seekarte: graue Fläche mit 🌁, 3D: tief liegende Nebelschwaden.
- **Hurrikane:** Im Herbst mit 35 % am Tag (ohne Jahreszeiten 6 % an jedem Tag), höchstens einer zugleich. Er wird 12 Stunden vorher angekündigt (gestrichelt auf der Seekarte, mit Zugbahn), kommt von Osten oder Westen und zieht mit 15 sm pro Stunde übers Meer (höchstens 4 Tage). Radius 170. Inseln darunter haben Sturm: kein Auslaufen ohne Leuchtturm, Stabilisatoren oder sturmerprobten Kapitän. Schiffe darin fahren mit halber Kraft. 3D: drehende Wolkenspirale.
- **Havarien:** Ein Schiff unter 40 % Zustand auf See im Sturm (Hurrikan oder Insel mit Sturm im Umkreis von 250) havariert mit 1 % pro Stunde, bis 9 % bei 0 % Zustand. Es treibt dann vor Anker und nimmt keinen Kurs an. Ein Schlepper, der bis 45 sm daneben ankert, macht es sofort wieder flott; sonst schleppt die Seenotrettung es nach 36 Stunden für 3.000 € zur nächsten erschlossenen Insel (Finanzposten „Seenotrettung“). Nicht im Offline-Nachholen.

## Weltgröße (seit 0.32.0)

Die Stufen unter „Welt anpassen“ sind seit 0.32.0 deutlich größer: Die kleinste Stufe entspricht der früheren größten, die größte ist mindestens doppelt so groß.

| Einstellung  | Klein / Kompakt / +              | Normal            | Groß / Weit    | Riesig           |
| ------------ | -------------------------------- | ----------------- | -------------- | ---------------- |
| Kartengröße  | Abstände × 2                     | × 2,6             | × 3,2          | × 4              |
| Inselgröße   | × 2,1, +2 Bauplätze, Lager × 1,5 | × 2,8, +2, × 1,75 | × 3,5, +3, × 2 | × 4,2, +3, × 2,5 |
| Zusatzinseln | +10                              | +18 (viele)       |                | +28              |

Wie weit eine Insel tatsächlich wächst, begrenzt der Abstand zur Nachbarinsel: Zwischen den Inselgebieten bleiben immer mindestens 68 sm offenes Wasser (2 × 14 Abstand plus 40 Fahrrinne). Spielstände merken sich ihren Kartenmaßstab (`generation.scale`); ältere Welten rechnen Sichtweiten weiter mit den alten Faktoren.

## Kanäle und Lotsen (seit 0.33.0)

Schalter „Kanäle und Lotsen“ unter „Inhalte (dieses Spiel)“, nur im Endlosspiel.

- **Kanal** (Stadt & Hafen, ab Rang Handelshaus, 45.000 € + 100 Zement + 50 Stahl, 200 €/Tag, einer je Insel): ein gerader Durchstich vom Hafen bis zur Rückseite, 42 sm neben der Inselmitte (die Seite hängt fest an der Insel). Die Kursplanung kennt die beiden Mündungen als verbundenes Paar; im Kanal brauchen Schiffe 10 % länger als auf offener See (Schleusen, Tempolimit), mit Lotsen 2 %. Wind und Strömung wirken im Kanal nicht. Der Kanal lohnt sich vor allem für Ziele hinter der Insel: Ohne ihn umrundet jedes auslaufende Schiff die ganze Insel. Kurse an der Insel vorbei nehmen ihn nur, wenn er schneller ist.
- **Maut**: jeden Morgen 0,60 € je Seemeile Kanallänge, mit Lotsenstation 25 % mehr (Finanzen: „Kanalmaut“). Ein Kanal durch eine große Insel bringt so etwa 400–1.000 € am Tag.
- **Lotsenstation** (6.000 € + 20 Bretter + 10 Stahl, 50 €/Tag): halbe feste Anlegezeit (wirkt zusätzlich zum Schlepper), halbes Liegegeld in der Warteschlange, Kanal fast ohne Tempoverlust.
- **Darstellung**: Der Kanal ist ins Gelände geschnitten (steile Ufer, auch durch Hügel); Häuser, Bauplätze und Wege bleiben diesseits, jenseits wachsen nur Bäume. Auf der Seekarte ist er eine blaue Linie.
- **Aus**: Kanäle sind gesperrt, Maut und Lotsen ruhen, beide Gebäude sind im Baumenü ausgeblendet; gebaute bleiben stehen und kosten Unterhalt.

## Seewege, Passatwinde und Strömungen (seit 0.30.3 / 0.31.0)

- **Seewege:** Jede Insel hat ein kreisförmiges Inselgebiet (Grundradius 55 × 1,4 × Wachstum der Insel), das keine Küste überschreitet. Kurse beginnen und enden vor dem Hafen und führen um alle Inselgebiete herum (A* über Wegpunkte im Ring um jede Insel, 14 sm Abstand). Fahrzeit, Erfahrung, 3D-Schiffe, Routenlinien und Seekarte folgen demselben Weg (`core/systems/seaPaths.ts`).
- **Passatwinde und Strömungen** (Endlosspiel, Schalter „Passatwinde und Meeresströmungen“): Der Passat weht beständig aus einer Richtung zwischen Nordost und Südost, die sich aus der Lage der Inseln ergibt. Drei Strömungen (140 sm breit) laufen durchs offene Wasser: eine mit dem Wind, eine Gegenströmung, eine quer dazu; jede liegt dort, wo sie die wenigsten Inseln berührt.
- **Wirkung:** Mit vollem Rückenwind ist ein Schiff um seinen Windanteil schneller (Standard 12 %, Holzkutter mit Segel 30 %), mit Gegenwind verliert es nur die Hälfte davon. Strömungen wirken genauso mit 35 %; wo sich zwei kreuzen, wirken beide. Eine Hin- und Rückfahrt ist dadurch nie langsamer als bei ruhiger See. Kurse nehmen den schnellsten Weg, auch entlang einer Strömung (Wegpunkte auf ihrer Mittellinie); geplant wird mit 15 % Windanteil, die Fahrzeit rechnet mit dem Windanteil des Schiffs.
- **Anzeige:** Windrichtung oben in der Leiste (🌬️) und als Pfeil am Kompass der Seekarte; Strömungen als helle Bänder mit wandernden Strichen auf der Seekarte und als treibende Pfeile im offenen Wasser der 3D-Karte.

## Kapitäne und Nachrüstungen (seit 0.26.0)

Nur im Endlosspiel, je mit eigenem Schalter („Kapitäne“, „Nachrüstungen“). Ausgeschaltet wirken sie nicht und Kapitäne kosten keinen Lohn.

- **Kapitäne:** im Hafen einstellen für 1.500 €, Lohn 15 € pro Tag und Stufe (Finanzposten „Kapitäne“). Erfahrung = gefahrene Strecke; Stufen bei 0 / 1.500 / 4.000 / 9.000 / 18.000 sm. Je Stufe über 1: +2 % Tempo, −2 % Treibstoff. Eine Eigenschaft von Anfang an, eine zweite ab Stufe 3: Sparsam (−15 % Treibstoff), Draufgänger (+8 % Tempo), Sorgfältig (−40 % Verschleiß), Sturmerprobt (läuft im Sturm aus), Schnelllader (lädt mit mindestens 40 Einheiten pro Stunde). Neu einstellen ersetzt den alten Kapitän.
- **Nachrüstungen:** Einbau nur in einer Werft (Hauptinsel oder Niederlassung). Plätze je Schiff: Stufe 1 → 1, Stufe 2 → 2, ab Stufe 3 → 3. Ausbauen geht überall, ohne Geld zurück.

| Nachrüstung       | Preis | Wirkung                                          | Bauplan |
| ----------------- | ----: | ------------------------------------------------ | ------- |
| Kupferbeschlag    | 2.500 | +8 % Tempo                                       |         |
| Sparmotor         | 3.000 | −20 % Treibstoff                                 |         |
| Bordkran          | 4.000 | eigener Kran, mindestens 60 Einheiten pro Stunde |         |
| Verstärkter Rumpf | 3.500 | −50 % Verschleiß, −3 % Tempo                     |         |
| Radar             | 4.500 | +250 sm Sichtweite im Nebel                      | ja      |
| Stabilisatoren    | 6.000 | läuft im Sturm aus                               | ja      |
| Turbolader        | 7.000 | +15 % Tempo, +10 % Treibstoff                    | ja      |
| Hybridantrieb     | 8.000 | −40 % Treibstoff                                 | ja      |

Die Nachrüstungen mit Bauplan kommen in denselben Topf wie Schlepper, Leuchtturm und Schwerlastkran (Wracks, Bauplan-Verträge, Etappenziele).

## Glas und Fenster (seit 0.30.0)

- Sandgrube im Smaragd-Archipel auf Waldeck (neben dem Forsthof, die Bretter für die Glaserei liegen also gleich daneben). Kohle für die Glashütte kommt aus Eisenfels oder Neuhaven.
- Abnehmer: Glas in Neuhaven (30 €) und Kupferbucht (34 €), Fenster in Neuhaven (58 €), Eisenfels (56 €) und Ostkap (52 €). Dazu ein Fenster-Vertrag nach Neuhaven (ab Ansehen 60). Generierte Inseln können Glas und Fenster wünschen.
- Laufende Archipel-Spielstände bekommen Sandgrube, Märkte und Vertrag beim Laden (Schema 15).

## Bauplätze kaufen (seit 0.30.0)

- Pro Insel bis zu zwei Bauplätze dazu, für 8.000 € und dann 20.000 € (Kosten unter „Investitionen“). Knopf im Baumenü neben „x von y Bauplätzen frei“.
- Warum: Inseln starten mit 2–8 Plätzen, Wohlstand bringt höchstens drei dazu. Mit inzwischen 15 Ketten und vielen Sondergebäuden (Kühlhaus, Leuchtturm, Werft, Trockendock, Küstenwache, Kontor) sind gerade kleine Inseln mit mehreren Vorkommen schnell voll. Der Preis ist hoch genug, dass Wohlstand der normale Weg bleibt; die gekauften Plätze sind für das mittlere Spiel gedacht, wenn eine Kette an einem Platz hängt.
- Schalter „Bauplätze kaufen“ unter Inhalte (dieses Spiel); aus heißt nur, dass keine neuen gekauft werden können.

## Werft und Trockendock (seit 0.29.0)

- **Werft** (10.000 €, 60 €/Tag, 40 Bretter, 10 Zement, einmal je Insel, ohne Rang): Hier lassen sich Schiffe kaufen und nachrüsten wie an der Hauptinsel und am Reedereikontor. Reparaturen von Schiffen, die hier liegen, kosten 30 % weniger, auch die automatische Reparatur.
- **Trockendock** (14.000 €, 80 €/Tag, 30 Zement, 15 Stahl, einmal je Insel): Generalüberholung für ein Schiff, das hier liegt. Es liegt einen Tag fest (Befehle und Routen warten), danach ist der Zustand 100 % und der Verschleiß 30 Tage lang halbiert. Preis: eine volle Reparatur ohne Werft-Rabatt plus 8 % des Schiffspreises. Kosten stehen in den Finanzen unter „Generalüberholungen“.
- Kein Schalter: Beides sind Gebäude, die nur Möglichkeiten dazugeben.

## Piraten und Verteidigung (seit 0.20.0)

Nur im Endlosspiel, und nur solange der Schalter „Piraten auf See“ in den Einstellungen an ist (gilt je Spielstand, sofort). Die Kampagne bleibt piratenfrei.

- **Piratennester:** je drei Inseln ein Nest, mindestens zwei. Sie tauchen mindestens 160 Einheiten von jeder Insel entfernt auf, ziehen täglich 45 Einheiten weiter und wachsen um 4 Stärke am Tag (Start 40, höchstens 100). Der Radius beträgt 90 plus Stärke. Fehlt ein Nest, kommt mit 25 % am Tag ein neues dazu. Auf der Seekarte rot schraffiert, in der 3D-Welt rot getönt mit gestricheltem Rand und einem Piratenschoner.
- **Überfälle:** Ein Schiff auf See in einem Nest wird je Stunde mit Stärke × 0,04 % überfallen (Stärke 50 ergibt 2 % pro Stunde). Dabei gehen 30 % jeder Ware verloren. Leere Schiffe zahlen Lösegeld (3 % des Schiffspreises, mindestens 500 €, Finanzposten „Lösegeld an Piraten“). Danach hat das Schiff einen Tag Ruhe. Beim Nachrechnen nach einer Pause gibt es keine Überfälle.
- **Sicherheitsteam** (Schalter im Schiffs-Menü): Das Risiko sinkt auf 35 %, kostet 40 € am Tag.
- **Patrouillenboot** (ab Reederei, 20 Stahl, 22.000): fährt keine Waren. Schiffe im Umkreis von 180 Einheiten haben nur noch 25 % Risiko. Jede Stunde im Nest kostet das Nest 1 Stärke. Mehrere Boote wirken zusammen.
- **Küstenwachposten** (Gebäude, 9.000, 30 Bretter, 70 €/Tag, einer je Insel): Im Umkreis von 260 Einheiten gibt es keine Überfälle. Nester, die heranziehen, verlieren 1 Stärke pro Stunde. Auf der Seekarte grün gestrichelt.
- Ein Nest mit 0 Stärke ist vertrieben.

## Jahreszeiten und Kühlkette (seit 0.22.0)

Nur im Endlosspiel. Beides hat einen eigenen Schalter in den Einstellungen unter „Inhalte (dieses Spiel)“ (gilt je Spielstand, sofort); die Kampagne spielt ohne.

- **Jahreszeiten:** Ein Jahr hat vier Jahreszeiten zu je 10 Tagen, das Spiel beginnt im Frühling. Die obere Leiste zeigt die Jahreszeit, beim Wechsel gibt es eine Meldung.
  - Ernte (Ertrag je Zyklus in Prozent, Frühling/Sommer/Herbst/Winter): Getreidefarm 50/150/150/50, Obstplantage 0/200/200/0. Ohne Ernte wartet die Plantage („Keine Erntezeit“) und kostet nur Unterhalt. Ein Zyklus, der in der Erntezeit begonnen hat, liefert normal.
  - Nachfrage am Markt (gleiche Reihenfolge): Früchte 100/130/100/70, Saft 100/150/80/70, Konfitüre 90/80/100/130, Kleidung 90/70/110/130, Schokolade 90/70/110/130, Kohle 80/70/110/140. Über das Jahr gemittelt bleibt alles bei 100 %.
  - Sturmrisiko der Inseln: 80/60/130/130 %.
- **Verderb:** Kühlware verdirbt im Insellager täglich um einen Anteil (aufgerundet): Frischfisch 10 %, Früchte 8 %, Krabben 15 %. Mit Jahreszeiten im Sommer anderthalbmal so schnell, im Winter halb so schnell. Das Lager zeigt den Satz bei jeder betroffenen Ware. Auf dem Kühlschiff verdirbt nichts, ebenso nicht beim Nachrechnen nach einer Pause.
- **Kühlhaus** (Gebäude, 4.500, 20 Bretter, 45 €/Tag, eines je Insel): Im Lager der Insel verdirbt keine Kühlware mehr. Weiße, gedämmte Halle mit Laderampe, Kühlaggregaten mit drehenden Lüftern und einem Kühlcontainer.

## Eis im Winter (seit 0.23.0)

Nur im Endlosspiel mit Jahreszeiten; eigener Schalter „Eis im Winter“ unter „Inhalte (dieses Spiel)“ (ausgegraut, solange die Jahreszeiten aus sind).

- **Nordhäfen:** Inseln im nördlichsten Drittel der Karte (30 % der Nord-Süd-Ausdehnung) frieren den ganzen Winter zu. Die Hauptinsel bleibt immer offen. Die Insel zeigt „❄️ Friert im Winter zu“, im Winter „🧊 Hafen zugefroren“.
- **Folgen:** Schiffe fahren weder aus einem zugefrorenen Hafen ab noch zu einem hin; sie warten im Hafen („Wartet wegen Eis“) und fahren weiter, sobald das Eis schmilzt. Manuelle Kurse dorthin werden abgelehnt. Schiffe, die schon unterwegs sind, kommen noch an.
- **Meldungen:** 3 Tage vor Winterbeginn eine Warnung mit den betroffenen Inseln, zum Winter „zugefroren“, zum Frühling „wieder offen“.
- **Eisbrecher** (ab Reederei, 16.000, 15 Stahl, 90 €/Tag, Tempo 600): fährt keine Waren und fährt selbst durchs Eis. Liegt er an einer Insel, bleibt ihr Hafen offen. Roter Rumpf mit Eisgürtel, weißer Aufbau, zwei gelbe Schornsteine, Hubschrauberdeck.
- Auf der Seekarte liegt ein weißer Eisgürtel um zugefrorene Inseln, in der 3D-Welt Eisfläche und Eisschollen.

## Entdeckung (seit 0.24.0)

Nur im Endlosspiel. Zwei eigene Schalter unter „Inhalte (dieses Spiel)“: „Kartennebel“ sowie „Wracks und Treibgut“.

- **Kartennebel:** Neue Endlosspiele kennen nur Inseln bis 420 Einheiten um die Hauptinsel (mal Kartengröße: seit 0.32.0 kompakt 2, normal 2,6, weit 3,2, riesig 4; ältere Welten behalten 0,75 / 1 / 1,4 / 2), die vier nächsten Inseln und alle, die von Anfang an erschlossen sind. Der Rest liegt im Nebel: nicht in der 3D-Welt, nicht auf der Seekarte, nicht erschließbar. Jedes Schiff (auch im Hafen) entdeckt stündlich Inseln im Umkreis von 220 Einheiten, das Forschungsschiff im Umkreis von 520 (beides mal Kartengröße). Entdeckte Inseln bleiben bekannt. Was ein Schiff gesehen hat, bleibt aufgedeckt (Raster aus Feldern von 80 Einheiten, stündlich aktualisiert); die übrige See liegt auf der Seekarte und in der 3D-Welt unter einer Dunstdecke. Spielstände von vor 0.24.0 kennen alle Inseln.
- **Wracks und Treibgut:** Mit 45 % am Tag erscheint ein Fund auf See (höchstens 4 gleichzeitig, mindestens 110 Einheiten von jeder Insel), zu 30 % ein Wrack. Treibgut bleibt 3 Tage, Wracks 6 Tage; auf der Seekarte 📦 und 🛳️, in der 3D-Welt Kisten und Fässer bzw. ein halb gesunkener Frachter. Treibgut fischt jedes Schiff auf See auf, das bis 45 Einheiten herankommt: 400–1.500 €. Ein Wrack hebt nur ein Bergungsschiff, das bis 45 Einheiten daneben ankert, in 8 Stunden: 4.000–12.000 € und 10–30 Stahl, Kupfer, Elektronik, Rum oder Kaffee (soweit Platz ist). Neuer Finanzposten „Bergung und Treibgut“.
- **Forschungsschiff** (7.000, 10 Bretter, 45 €/Tag, Tempo 800): fährt keine Waren, sieht 520 Einheiten weit.
- **Bergungsschiff** (9.000, 20 Bretter, 60 €/Tag, 40 Ladung, Tempo 520): hebt Wracks.

## Baupläne (seit 0.25.0)

Nur im Endlosspiel; eigener Schalter „Baupläne“ unter „Inhalte (dieses Spiel)“. Aus: Alles ist ohne Bauplan zu haben, wie in der Kampagne.

- **Was einen Bauplan braucht** (`blueprint` in den Definitionen): Schlepper, Leuchtturm, Schwerlastkran „Riese“. Rang und Material gelten weiter. Wer schon ein Stück davon besitzt (Spielstände von vor 0.25.0), darf weitere kaufen oder bauen.
- **Woher:** Ein gehobenes Wrack enthält zu 40 % einen Bauplan. Ab Ansehen 40 ist ein neues Vertragsangebot zu 15 % ein Bauplan-Vertrag: Er zahlt einen fehlenden Bauplan statt der Prämie (die Strafe bleibt wie gewohnt); ist der Bauplan bei Erfüllung schon bekannt, gibt es die Prämie. Nie zwei offene Verträge für denselben Bauplan. Die Etappenziele „5 Inseln erschlossen“ und „15 Verträge erfüllt“ geben je einen Bauplan (nur neue Spiele ab 0.25.0).
- Welcher Bauplan kommt, entscheidet der Seed unter den noch fehlenden. Sind alle gefunden, gibt es keine Bauplan-Verträge mehr.
- Das Ziele-Menü zeigt unter „Baupläne“, welche vorhanden sind; Bau- und Werftmenü zeigen „📐 Braucht einen Bauplan“.
- **Leuchtturm** (8.000, 20 Bretter + 20 Zement, 40 €/Tag, einer je Insel): Schiffe laufen hier auch im Sturm aus (auch manuelle Kurse). Rot-weiß geringelter Turm auf Felsen mit Laternenhaus, umlaufendem Lichtstrahl und Wärterhaus.
- **Schwerlastkran „Riese“** (18.000, 40 Stahl, 120 €/Tag, einer je Insel): Der Hafen der Insel schlägt mindestens 250 Einheiten pro Stunde um (ein Schlepper legt noch 50 % drauf). Gelber Portalkran auf Schienen mit langsam drehendem Ausleger und Containerstapeln.

## Insel und Leben (seit 0.16.0)

Wohnviertel, Stadtviertel und Hotels nehmen Waren aus dem Lager der Insel, zahlen dafür Geld (Finanzposten „Mieten und Gäste“) und bringen Wohlstand. Ohne Waren stehen sie still und zahlen nichts.

| Gebäude           | Kosten · Unterhalt/Tag | Baumaterial           | Je Zyklus (2 h)                                      |
| ----------------- | ---------------------- | --------------------- | ---------------------------------------------------- |
| Wohnviertel       | 3.000 · 20             | 20 Bretter            | 2 Brot + 1 Fischkonserve → 75 € und 1 Wohlstand      |
| Stadtviertel      | 8.000 · 40             | 20 Bretter, 20 Zement | 1 Brot + 1 Kleidung → 110 € und 2 Wohlstand          |
| Hotel             | 12.000 · 90            | 20 Bretter, 30 Zement | 1 Rum + 1 Brot → 120 € und 1 Wohlstand               |
| Markthalle        | 6.000 · 40             | 30 Bretter, 10 Stahl  | Markt der Insel: Preise +10 %, Nachfrage +25 %       |
| Reedereikontor    | 15.000 · 100           | 30 Bretter, 20 Zement | Zweite Werft; Verträge dorthin +2 Ansehen            |
| Konstruktionsbüro | 20.000 · 150           | 20 Stahl, 20 Zement   | Alle Gebäude und Hafenausbauten −15 % (kein Stapeln) |

Markthalle, Reedereikontor und Konstruktionsbüro gibt es einmal je Insel.

Wohlstand-Stufen: Dorf (0) → Siedlung (100) → Kleinstadt (300) → Hafenstadt (700). Jede Stufe gibt der Insel einen Bauplatz mehr, +5 % Marktpreise und +10 % Nachfrage. Ein versorgtes Wohnviertel bringt 12 Wohlstand am Tag, also ungefähr 8 Tage bis zur Siedlung.

Die Waren, die ein Wohnviertel verbraucht, wären am Markt etwa 60 € wert. Die Miete liegt mit 75 € darüber, und dazu kommt der Wohlstand. Versorgen lohnt sich also, wenn die Waren ohnehin auf der Insel liegen.

## Baumaterial (seit 0.10.0)

Manches kostet neben Geld auch Waren aus dem Lager der Insel, auf der gebaut wird. Schiffe nehmen ihr Material aus dem Lager der Hauptinsel. Was fehlt, kauft das Spiel auf Wunsch am Markt dieser Insel, sofern der genug davon hat; sonst muss es per Schiff hin.

| Was                                      | Material                        |
| ---------------------------------------- | ------------------------------- |
| Konservenfabrik, Eisenerzmine, Kohlemine | 20 Bretter                      |
| Stahlwerk                                | 40 Stahl                        |
| Kupfermine                               | 10 Stahl                        |
| Elektronikwerk                           | 30 Stahl                        |
| Kaimauer mit Mobilkran                   | 30 Bretter                      |
| Stückgut-Terminal                        | 40 Bretter, 20 Stahl, 30 Zement |
| Containerterminal                        | 60 Stahl, 60 Zement             |
| Küstenmotorschiff                        | 30 Bretter                      |
| Mehrzweckfrachter                        | 30 Stahl                        |
| Kühlschiff                               | 50 Stahl                        |
| Feeder-Containerschiff                   | 80 Stahl                        |

Das Zementwerk braucht 20 Bretter. Kalkstein gibt es im Archipel am Steinbruch-Vorkommen auf Ostkap; Kohle auf Eisenfels und (seit 0.12.0) am Markt von Neuhaven. Zement kaufen Neuhaven, Eisenfels und Sturmriff; in Kapitel 3 verkauft Eisenfels Zement.

Fischerei, Stufe 2 (seit 0.21.0): Die Fischfarm braucht kein Vorkommen, sondern Getreide als Futter. Krabbengründe gibt es im Archipel vor Fischerholm (Vorkommen, auch am Markt). Krabben sind Kühlware. Fischfarm (15) und Räucherei (10) brauchen Bretter. Krabben kaufen Neuhaven und Ostkap, Räucherfisch Neuhaven, Waldeck, Eisenfels und Kupferbucht. Eisenfels bietet ab Ansehen 55 Räucherfischverträge an, Neuhaven ab 75 Krabbenverträge.

Obst (seit 0.18.0): Obstgärten gibt es im Archipel auf Ostkap (Vorkommen, auch am Markt). Früchte sind Kühlware und fahren nur auf dem Kühlschiff. Die Saftpresse braucht 15 Bretter, die Konfitürenküche 20 Bretter und 5 Stahl. Saft kaufen Westbucht und Neuhaven, Konfitüre Neuhaven, Waldeck und Eisenfels; Neuhaven kauft auch frische Früchte. Neuhaven bietet ab Ansehen 55 Saftverträge an, Waldeck ab 60 Konfitüreverträge.

Kaffee und Kakao (seit 0.15.0): Kaffee wächst im Archipel auf Kupferbucht, Kakao auf Sturmriff (Vorkommen, beide auch am Markt). Die Rösterei braucht 20 Bretter, die Schokoladenfabrik 20 Bretter, 10 Stahl und 10 Zement. Kaffee kaufen Neuhaven und Eisenfels, Schokolade Neuhaven und Ostkap; Kupferbucht kauft Zucker. Eisenfels bietet ab Ansehen 60 Kaffeeverträge an, Neuhaven ab 75 Schokoladenverträge.

Zucker und Rum (seit 0.14.0): Zuckerrohr wächst im Archipel auf Sturmriff (Vorkommen, auch am Markt). Die Zuckermühle braucht 20 Bretter, die Rumbrennerei 20 Bretter und 10 Stahl. Fässer macht die Böttcherei aus Brettern (Waldeck verkauft auch welche). Zucker kauft Neuhaven, Rum Neuhaven, Ostkap und Sturmriff; Ostkap bietet ab Ansehen 60 Rumverträge an.

Textil (seit 0.13.0): Baumwolle wächst im Archipel auf Fischerholm (Vorkommen, auch am Markt). Die Spinnerei braucht 20 Bretter, die Weberei 20 Bretter und 10 Stahl, die Kleiderfabrik 10 Stahl und 15 Zement. Garn kauft Westbucht, Stoff und Kleidung Neuhaven, Kleidung auch Ostkap und Eisenfels; Neuhaven bietet ab Ansehen 65 Kleidungsverträge an.

Getreidefarm, Mühle, Bäckerei, Fischerei, Forsthof, Sägewerk, Holzkutter und Lagerausbau brauchen kein Material, damit der Einstieg ohne Lieferkette klappt. Beim Verkauf gibt es nur Geld zurück.

## Spielmodi und Szenarien

| Szenario                       | Modus    | Start   | Frist    | Ziele                                                                    |
| ------------------------------ | -------- | ------- | -------- | ------------------------------------------------------------------------ |
| Smaragd-Archipel (8 Inseln)    | Endlos   | 14.000  | –        | 9 Etappen von 25.000 € über Stückgut-Terminal und 5 Inseln bis 500.000 € |
| Kapitel 1: Zwei Inseln         | Kampagne | 12.000  | 55 Tage  | Bäckerei, 3 Verträge, 16.000 € (mit Einführung „Erste Schritte“)         |
| Kapitel 2: Holz für den Norden | Kampagne | 16.000  | 75 Tage  | Sägewerk, Kaimauer, eigenes Küstenmotorschiff, 5 Verträge                |
| Kapitel 3: Containerzeitalter  | Kampagne | 120.000 | 150 Tage | Stahlwerk, Elektronikwerk, 8 Verträge, eigenes Feeder-Containerschiff    |

Im Archipel sind Westbucht, Ostkap und Neuhaven offen; die übrigen Inseln kosten 6.000 bis 38.000 € und bringen Vorkommen (Fisch, Holz, Erz und Kohle, Kupfer) oder hohe Preise (Sturmriff, mit hohem Sturmrisiko).

## Balancing

`src/data/balancing.test.ts` lässt einfache Bots jedes Kapitel mit drei Seeds durchspielen. Die Bots spielen bewusst unoptimiert (feste Route, ein Vertrag pro Ware, Auto-Verkauf); ein Mensch sollte deutlich schneller sein.

| Kapitel             | Bot gewinnt an Tag (Seeds 1/2/3) | Frist |
| ------------------- | -------------------------------- | ----- |
| Zwei Inseln         | 25 / 33 / 30                     | 55    |
| Holz für den Norden | 30 / 45 / 28                     | 75    |
| Containerzeitalter  | 93 / 88 / 146                    | 150   |

Stand 0.13.0 (schnellere Schiffe, Baumaterial mit Zement, Stufen; die Bots kaufen fehlendes Material am Markt und nehmen Elektronik-Verträge erst mit eigenem Werk an). Kapitel 3 Seed 3 ist knapp: Der Bot spart nach dem Containerterminal lange auf den Feeder; ein echter Spieler ist deutlich schneller.

Im Archipel verdient der Brot-Bot in 60 Tagen rund 25.000 € und bleibt im Plus. Erkenntnisse aus dem Tuning:

- Der alte Starter verlor Geld, weil Brot in Ostkap im vollen Lager lag. Auto-Verkauf löst das; Kutter-Treibstoff und Verschleiß wurden gesenkt.
- Schwerindustrie trug sich anfangs nicht: Stahlwerk und Elektronikwerk laufen jetzt im 2-h-Takt mit höherer Ausbeute, der Feeder kostet 80.000 statt 120.000 €.
- Ziele, die schon zu Beginn erfüllt sind (Neuhaven hat eine Kaimauer, drei Inseln sind offen), wurden angehoben.
- Offen: Playtest mit echten Spielern, vor allem für Kapitel 3 und die späten Etappen des Archipels.
