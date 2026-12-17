# Änderungen

Alle nennenswerten Änderungen am Spiel. Die Versionsnummer folgt den Meilensteinen der [Roadmap](docs/05-roadmap.md); die neueste Version steht oben und wird im Spiel unter „Was ist neu“ angezeigt.

## 0.33.0 – 2026-12-17

- 🚧 Kanäle: Ab dem Rang Handelshaus lässt sich ein Kanal durch eine Insel bauen (45.000 €, 100 Zement, 50 Stahl). Er führt vom Hafen an der Stadt vorbei zur Rückseite: Schiffe zu Inseln dahinter umrunden nicht mehr die ganze Insel, und fremde Schiffe zahlen jeden Tag Maut, je länger der Kanal, desto mehr. Im Kanal fahren Schiffe etwas langsamer als auf offener See
- 🧭 Lotsenstation: Schiffe legen doppelt so schnell an, wartende zahlen nur halbes Liegegeld, durch einen Kanal geht es fast ohne Tempoverlust, und die Maut steigt um ein Viertel
- Der Kanal ist in die Insel geschnitten und auf der Seekarte als Linie eingezeichnet; Kanalamt und Lotsenstation haben eigene Modelle
- Schalter „Kanäle und Lotsen“ unter Einstellungen → Inhalte (dieses Spiel)

## 0.32.2 – 2026-12-17

- Behoben: Beim Zoomen sprang das Bild manchmal zur Übersicht und zurück. Die automatische Grafikqualität baute beim Herunterschalten die ganze 3D-Ansicht neu auf und schaltete danach wieder hoch. Jetzt bleibt die Ansicht, wo sie ist, und die Qualität wechselt nicht mehr hin und her
- Der Nebel über unerkundetem Meer läuft zum Rand hin weich aus, statt beim Herauszoomen als helles Viereck zu enden

## 0.32.1 – 2026-12-17

- ⚡ Die Bauplätze einer Insel werden etwa dreimal so schnell geplant (gleiches Ergebnis): weniger Ruckeln, wenn eine Insel in Sicht kommt oder ein Gebäude dazukommt

## 0.32.0 – 2026-12-17

- 🌍 Viel größere Welten: Die kleinste Stufe unter „Welt anpassen“ ist jetzt so groß wie bisher die größte, „Riesig“ ist doppelt so groß. Kartengröße: Abstände ×2 bis ×4 (bisher bis ×2). Inselgröße: ×2,1 bis ×4,2 (bisher bis ×2,1), mit mehr Bauplätzen und Lager. Zusatzinseln: +10, +18 oder +28 (bisher höchstens +10)
- Große Inseln wachsen nur so weit, dass zur Nachbarinsel immer eine Fahrrinne frei bleibt
- Laufende Spiele behalten ihre Welt; die neuen Größen gelten für neue Spiele
- Behoben: Nach einem neuen Spiel lagen die hellen Lagunen manchmal noch dort, wo die Inseln im vorigen Spiel waren, und die Häfen zeigten in die alte Richtung
- Die Lagunen um sehr große Inseln wachsen langsamer mit, damit das Meer dazwischen nicht ganz flach wirkt; auf großen Karten wird beim Herauszoomen auch der ferne Rand gezeichnet
- Strömungen auf der Seekarte haben jetzt feste Pfeile statt laufender Striche: Das war auf großen Karten spürbar langsamer

## 0.31.0 – 2026-12-17

- 🌬️ Passatwinde: Über jedes Endlosspiel weht ein beständiger Passat, irgendwo zwischen Nordost und Südost. Mit Rückenwind fahren Schiffe schneller, gegen den Wind etwas langsamer; eine Hin- und Rückfahrt ist unterm Strich schneller als bei ruhiger See. Der Alte Holzkutter mit seinem Segel spürt den Wind am stärksten. Die Richtung steht oben in der Leiste und als Pfeil am Kompass der Seekarte
- 🌊 Meeresströmungen: Drei Strömungen fließen durchs offene Wasser, eine mit dem Wind, eine dagegen und eine quer dazu. Darin sind Schiffe in Strömungsrichtung deutlich schneller. Zu sehen als treibende Pfeile auf dem Meer und als helle Bänder auf der Seekarte
- 🧭 Kurse nehmen jetzt den schnellsten Weg statt des kürzesten und reiten dafür auch eine Strömung ein Stück mit. Fahrzeiten, Kursmarkierung und Schiffe auf der Karte richten sich danach
- Abschaltbar unter Einstellungen → „Inhalte (dieses Spiel)“ → „Passatwinde und Meeresströmungen“

## 0.30.4 – 2026-12-17

- 🧊 Ist „Verderb und Kühlkette“ ausgeschaltet (oder in Kampagnen), darf jedes Schiff Frischfisch, Krabben und Früchte laden; ein Kühlschiff braucht es nur, solange die Ware sonst verderben würde

## 0.30.3 – 2026-12-17

- 🧭 Schiffe fahren nicht mehr durch Inseln hindurch, sondern auf dem kürzesten Weg außen herum. Das gilt für Routen und Kurse von Hand; die Fahrzeit richtet sich nach dem echten Weg, Routenlinien, Kursmarkierung und Seekarte zeigen ihn an
- Die Küsten bleiben dafür innerhalb ihres Inselgebiets: Lange Landzungen ragen nicht mehr in die Fahrrinnen

## 0.30.2 – 2026-12-17

- 🗂️ Das Baumenü hat Tabs nach Verarbeitungsstufe: Rohstoffe (Farmen, Minen, Plantagen), Verarbeitung (aus Rohstoffen, etwa Mühle, Sägewerk, Glashütte), Weiterverarbeitung (aus verarbeiteten Waren, etwa Bäckerei, Glaserei, Rumbrennerei) und Stadt & Hafen (Wohnen, Handel, Werft, Leuchtturm …). Jeder Tab zeigt, wie viele Gebäude darin stehen; geöffnet wird der erste mit Inhalt
- 🗺️ Wählst du im Inselwechsler eine andere Insel, schwenkt die Karte auf sie

## 0.30.1 – 2026-12-17

- 🏝️ Inselwechsler im Inselmenü: Unter dem Inselnamen springst du per Auswahlliste oder mit den Pfeilen ‹ › direkt zur nächsten Insel. Die Hauptinsel steht oben, dann deine Inseln, dann die noch gesperrten. Im Hafen-Blick fliegt die Kamera mit
- 🔎 Das Baumenü zeigt zuerst nur Gebäude, deren Rohstoffe es auf der Insel gibt: im Lager, am Markt oder von einem Gebäude dort hergestellt. Wie viele ausgeblendet sind, steht darunter; ein Haken zeigt wieder alles

## 0.30.0 – 2026-12-17

- 🪟 Neue Lieferkette Glas: Sandgrube → Quarzsand, Glashütte (Sand und Kohle) → Glas, Glaserei (Glas und Bretter) → Fenster. Im Smaragd-Archipel liegt die Sandgrube auf Waldeck, Glas kaufen Neuhaven und Kupferbucht, Fenster Neuhaven, Eisenfels und Ostkap. Dazu gibt es einen neuen Fenster-Vertrag nach Neuhaven
- Laufende Spielstände im Smaragd-Archipel bekommen die Sandgrube und die neuen Märkte beim Laden
- 🏗️ Bauplätze kaufen: Auf jeder Insel lassen sich bis zu zwei Bauplätze dazukaufen, für 8.000 € und dann 20.000 €. Den Knopf findest du im Baumenü. Abschaltbar unter Einstellungen → „Inhalte (dieses Spiel)“
- Das Baumenü ist nicht mehr breiter als das Fenster, und im Changelog zu 0.29.0 stehen keine Sternchen mehr

## 0.29.0 – 2026-12-17

- ⚓ Neues Gebäude Werft: Auf jeder Insel baubar. Dort kannst du Schiffe kaufen und nachrüsten, und Reparaturen kosten 30 % weniger, auch die automatische
- 🛠️ Neues Gebäude Trockendock: Ein Schiff liegt einen Tag trocken und wird generalüberholt. Danach ist es wie neu und verschleißt 30 Tage lang nur halb so schnell. Den Knopf findest du im Schiffsmenü unter „Zustand“, sobald das Schiff an einer Insel mit Trockendock liegt
- Beide Gebäude haben eigene 3D-Modelle: eine Helling mit Portalkran und ein gemauertes Becken mit Schleusentor
- Die Inselübersicht zeigt, wo eine Werft oder ein Trockendock steht

## 0.28.1 – 2026-12-17

- 🏘️ Die Gebäude auf den Inseln stehen nicht mehr im Kreis um den Marktplatz, sondern frei verteilt auf der Insel, jede Insel anders. Geschwungene Trampelpfade verbinden sie mit dem Hauptweg vom Hafen zu Lager und Markt
- Ein neues Gebäude bekommt einen freien Platz und einen eigenen Weg, die übrigen bleiben stehen, wo sie sind. Die Front zeigt zum Weg
- Auf vollen Inseln rücken späte Gebäude etwas enger zusammen und werden ein wenig kleiner gezeichnet, statt sich zu überlappen

## 0.28.0 – 2026-12-17

- 💨 Schiffstempo als Einstellung: Normal, ×1,5, ×2 oder ×3 für alle Schiffe. Beim neuen Spiel unter „Welt anpassen“ (Standard ist jetzt ×2), im laufenden Spiel jederzeit unter Einstellungen → „Schiffstempo (dieses Spiel)“
- Treibstoff und Verschleiß zählen weiter pro Seetag, schnellere Schiffe machen eine Fahrt also auch günstiger
- Laufende Spielstände fahren weiter mit normalem Tempo, bis du es in den Einstellungen änderst

## 0.27.2 – 2026-12-17

- 🌫️ Der Kartennebel liegt jetzt auch in der 3D-Welt als Dunstdecke über der unbekannten See
- Was ein Schiff einmal gesehen hat, bleibt aufgedeckt, in der 3D-Welt und auf der Seekarte. Bisher schloss sich der Nebel hinter einem Schiff wieder, sobald es weiterfuhr
- Laufende Spielstände: Aufgedeckt ist anfangs die See um die Hauptinsel und um alle bekannten Inseln, ab dann wächst der Bereich mit jeder Fahrt

## 0.27.1 – 2026-12-17

- Große Welten: Der Kartennebel wächst mit der Kartengröße mit, auch die Sichtweite der Schiffe. Außerdem sind die vier nächsten Inseln immer von Anfang an bekannt. Bisher blieben auf einer riesigen Karte nur drei Inseln sichtbar, obwohl alle erzeugt wurden
- Große und riesige Inseln werden deutlich größer gezeichnet, wenn um sie herum genug Platz ist
- Die Übersicht rahmt nur die bekannten Inseln ein statt der ganzen Karte, die Inseln wirken dadurch nicht mehr winzig

## 0.27.0 – 2026-12-17

- 🌁 Nebelbänke auf See: Ab und zu liegt Nebel auf dem Meer. Schiffe darin fahren mit halber Kraft, außer sie haben Radar oder sind ein Forschungsschiff
- 🌀 Hurrikane: Im Herbst zieht manchmal ein Hurrikan übers Meer, mit einem halben Tag Vorwarnung und seiner Zugbahn auf der Seekarte. Inseln darunter haben Sturm, Schiffe darin kommen nur langsam voran. In der 3D-Welt eine drehende Wolkenspirale
- 🆘 Havarien: Ein Schiff unter 40 % Zustand kann im Sturm auf See liegen bleiben. Ein Schlepper, der daneben ankert, macht es wieder flott; sonst schleppt die Seenotrettung es nach anderthalb Tagen für 3.000 € zur nächsten Insel. Das Schiffs-Menü warnt vorher und zeigt, was zu tun ist
- Die Wetteranzeige der Inseln zählt einen Hurrikan als Sturm. Leuchtturm, Stabilisatoren und sturmerprobte Kapitäne helfen auch gegen Hurrikane
- Drei neue Schalter unter „Inhalte (dieses Spiel)“: „Nebelbänke auf See“, „Hurrikane“ und „Havarien“

## 0.26.0 – 2026-12-17

- 🧑‍✈️ Kapitäne: Jedes Schiff kann im Hafen einen Kapitän einstellen (1.500 €, 15 € Lohn pro Tag und Stufe). Er sammelt mit jeder Seemeile Erfahrung und steigt bis Stufe 5 auf; jede Stufe macht das Schiff schneller und sparsamer
- Jeder Kapitän bringt eine Eigenschaft mit, ab Stufe 3 eine zweite: Sparsam, Draufgänger, Sorgfältig, Sturmerprobt (läuft im Sturm aus) oder Schnelllader
- 🛠️ Nachrüstungen in der Werft: Kupferbeschlag, Sparmotor, Bordkran und Verstärkter Rumpf; je nach Schiffsklasse 1–3 Plätze. Radar, Stabilisatoren, Turbolader und Hybridantrieb brauchen einen Bauplan
- Das Schiffs-Menü zeigt Kapitän und Nachrüstungen; Tempo, Treibstoff und Verschleiß dort rechnen beides schon ein. Neue Finanzposten „Kapitäne“ und „Nachrüstungen“
- Zwei neue Schalter unter „Inhalte (dieses Spiel)“: „Kapitäne“ und „Nachrüstungen“

## 0.25.0 – 2026-12-17

- 📐 Baupläne im Endlosspiel: Schlepper, Leuchtturm und Schwerlastkran „Riese“ gibt es nicht mehr für Geld allein. Baupläne stecken in gehobenen Wracks, in seltenen Bauplan-Verträgen (ab Ansehen 40, zahlen den Bauplan statt der Prämie) und in den Etappenzielen „5 Inseln“ und „15 Verträge“
- Das Ziele-Menü zeigt, welche Baupläne du schon hast; Bau- und Werftmenü zeigen, was noch einen Bauplan braucht. Was du schon besitzt, darfst du weiter bauen
- 🗼 Leuchtturm (8.000 €, 20 Bretter, 20 Zement): Schiffe laufen hier auch im Sturm aus. Rot-weißer Turm auf Felsen mit kreisendem Lichtstrahl und Wärterhaus
- 🏗️ Schwerlastkran „Riese“ (18.000 €, 40 Stahl): Der Hafen der Insel schlägt mindestens 250 Einheiten pro Stunde um, auch als Holzsteg. Gelber Portalkran mit drehendem Ausleger
- Neuer Schalter „Baupläne“ unter „Inhalte (dieses Spiel)“; aus ist alles ohne Bauplan zu haben

## 0.24.0 – 2026-12-17

- 🌫️ Kartennebel: Neue Endlosspiele kennen nur die Inseln nahe der Hauptinsel. Jedes Schiff entdeckt, was in seiner Sichtweite liegt; die Seekarte zeigt die unbekannte See vernebelt. Inseln im Nebel lassen sich nicht erschließen. Laufende Spielstände kennen weiter alle Inseln
- 🔭 Forschungsschiff (7.000 €, 10 Bretter): schnell und mit mehr als doppelter Sichtweite. Weiß mit blauem Streifen, Radarkuppel und A-Rahmen am Heck
- 🛳️ Wracks und 📦 Treibgut tauchen für ein paar Tage auf See auf. Treibgut fischt jedes Schiff auf, das vorbeifährt (400–1.500 €); ein Wrack hebt ein Bergungsschiff, das daneben ankert, in 8 Stunden (4.000–12.000 € und seltene Ladung). Neuer Finanzposten „Bergung und Treibgut“
- 🛟 Bergungsschiff (9.000 €, 20 Bretter): dunkelblau mit großem Kran, Taucherglocke und Arbeitsboot; das Schiffs-Menü zeigt, wie lange das Heben noch dauert
- Zwei neue Schalter unter „Inhalte (dieses Spiel)“: „Kartennebel“ sowie „Wracks und Treibgut“

## 0.23.0 – 2026-12-17

- ❄️ Eis im Winter: Die Häfen der Inseln im Norden frieren den ganzen Winter zu. Schiffe kommen weder hinein noch hinaus und warten („Wartet wegen Eis“), bis das Eis im Frühling schmilzt; Kurse dorthin werden abgelehnt. Die Hauptinsel bleibt offen
- Drei Tage vor dem Winter kommt eine Warnung, welche Häfen zufrieren; die Insel zeigt schon vorher „Friert im Winter zu“
- 🧊 Eisbrecher (ab Reederei, 16.000 €, 15 Stahl): fährt durchs Eis, und solange er an einer Insel liegt, bleibt ihr Hafen offen. Roter Rumpf mit Eisgürtel, weißer Aufbau, zwei gelbe Schornsteine und Hubschrauberdeck
- Zugefrorene Häfen sieht man auf der Seekarte als weißen Eisgürtel und in der 3D-Welt als Eisfläche mit Schollen
- Eigener Schalter „Eis im Winter“ unter „Inhalte (dieses Spiel)“; er wirkt nur mit Jahreszeiten

## 0.22.0 – 2026-12-17

- 🍂 Jahreszeiten im Endlosspiel: Frühling, Sommer, Herbst und Winter mit je 10 Tagen; die obere Leiste zeigt die Jahreszeit und wie lange sie noch dauert
- Ernte nach Jahreszeit: Obstplantagen ernten nur im Sommer und Herbst, dann doppelt so viel; Getreidefarmen bringen im Sommer und Herbst mehr, im Winter und Frühling weniger. Das Baumenü zeigt den aktuellen Ertrag
- Nachfrage nach Jahreszeit: Saft und Früchte im Sommer, Kohle, Kleidung, Schokolade und Konfitüre im Winter. Im Herbst und Winter stürmt es öfter
- 🦠 Verderb: Frischfisch, Früchte und Krabben verderben im Insellager jeden Tag ein Stück, im Sommer schneller; das Lager zeigt, wie viel. Auf dem Kühlschiff und beim Nachrechnen nach einer Pause verdirbt nichts
- 🧊 Kühlhaus (4.500 €, 20 Bretter): Auf der Insel verdirbt keine Kühlware mehr. Weiße Kühlhalle mit Laderampe, drehenden Lüftern auf dem Dach und Kühlcontainer
- Neu in den Einstellungen: „Inhalte (dieses Spiel)“ mit je einem Schalter für Piraten, Jahreszeiten sowie Verderb und Kühlkette. Laufende Endlosspiele haben beides gleich an und können es dort abschalten; die Kampagne bleibt ohne

## 0.21.0 – 2026-12-16

- Fischerei, Stufe 2: 🐠 Fischfarm züchtet Frischfisch ohne Fischgründe (2 Getreide als Futter → 2 Frischfisch), 🦐 Krabbenkutter fängt Krabben, 🔥 Räucherei macht aus 3 Frischfisch und 1 Rundholz 2 Räucherfisch
- Krabben sind Kühlware und ein Luxusgut: nur das Kühlschiff fährt sie, dafür zahlen Neuhaven und Ostkap viel
- Räucherfisch hält ohne Kühlung und ist überall gefragt: Neuhaven, Waldeck, Eisenfels und Kupferbucht kaufen ihn
- Krabbengründe vor Fischerholm (neues Vorkommen, dort auch am Markt); Eisenfels vergibt ab Ansehen 55 Räucherfischverträge, Neuhaven ab 75 Krabbenverträge
- Fischfarm und Räucherei brauchen Bretter zum Bauen, der Krabbenkutter nur Geld
- Eigene 3D-Modelle: Fischfarm mit Becken, runden Netzgehegen, Steg, Futtersilo und Pumpenhaus; Krabbenkutter mit Steg, grünem Kutter samt Auslegern und Netzen, Reusenstapel und dampfendem Kochkessel; Räucherei als geteertes Holzhaus mit Rauchabzug, goldenen Fischen hinter der Tür, Trockengestell und Brennholzlager
- Laufende Spielstände bekommen Vorkommen, Marktwaren und die neuen Verträge automatisch (Schema 14)

## 0.20.0 – 2026-12-16

- ☠️ Piraten im Endlosspiel: Piratennester wandern über das Meer, wachsen mit der Zeit und sind auf der Seekarte rot schraffiert, in der 3D-Welt rot getönt mit einem kreuzenden Piratenschoner (schwarzer Rumpf, dunkle Segel, Totenkopfflagge)
- Überfälle: Schiffe auf See in einem Nest werden je Stunde mit einem kleinen Risiko geentert; dann sind 30 % jeder Ware weg, leere Schiffe zahlen Lösegeld (neuer Finanzposten). Danach hat das Schiff einen Tag Ruhe; beim Nachrechnen nach einer Pause gibt es keine Überfälle
- Piraten lassen sich in den Einstellungen für den laufenden Spielstand abschalten; die Kampagne bleibt piratenfrei
- 🛡️ Sicherheitsteam: Schalter im Schiffs-Menü, senkt das Risiko auf ein Drittel, 40 € am Tag. Das Schiffs-Menü warnt mit dem aktuellen Risiko, wenn das Schiff im Piratengebiet liegt
- 🚨 Patrouillenboot (ab Reederei): schützt Schiffe in der Nähe und schwächt Nester, durch die es fährt, bis sie verschwinden. Grau-weiß mit Rennstreifen, Wasserwerfer, Suchscheinwerfern, Radar und Schlauchboot
- 🗼 Küstenwachposten: rund um die Insel keine Überfälle mehr, nahe Nester werden zurückgedrängt; auf der Seekarte grün gestrichelt. Rot-weißer Ausguckturm, Stationshaus mit drehendem Radar, Slipanlage mit Rettungsboot und Flagge

## 0.19.0 – 2026-12-16

- Vier neue Schiffsklassen in der Werft, nach Stufe sortiert
- ⛏️ Massengutfrachter (ab Reederei): 600 Ladung, aber nur Schüttgut wie Getreide, Erz, Kohle, Kalkstein, Rundholz, Baumwolle oder Zuckerrohr; langsam
- ⚓ Schlepper (ab Reederei): fährt keine Waren. Liegt er an einer Insel, legen dort alle Schiffe doppelt so schnell an und werden 50 % schneller abgefertigt; der Hafen-Tab zeigt das an
- ⛴️ Fähre (ab Reederei): 150 Fahrgäste zwischen Inseln mit Wohnvierteln, Stadtvierteln oder Hotels; bei jeder Ankunft gibt es Fahrgeld (neuer Finanzposten „Fahrgeld“), je weiter, desto mehr
- 🏗️ Großes Containerschiff (ab Konzern): 2.400 Ladung zwischen Containerterminals, teuer im Unterhalt
- Eigene 3D-Modelle: roter Schlepper mit Steuerhaus vorn, hohem Schornstein, Reifenfendern und Schleppwinde; weiße Fähre mit drei Passagierdecks, Sonnendeck, zwei Schornsteinen, Rettungsbooten und Autos auf dem Vordeck; Massengutfrachter mit fünf Luken und gelben Bordkränen; großes Containerschiff mit zehn Containerreihen und Laschbrücken
- Die Werft zeigt Fahrgäste, Schüttgut und Anlegehilfe an; das Laden falscher Waren wird mit einem klaren Grund abgelehnt

## 0.18.0 – 2026-12-16

- Neue Kette Obst: 🍑 Obstplantage → 🧃 Saftpresse (3 Früchte → 2 Saft); 🍯 Konfitürenküche macht aus 2 Früchten und 1 Zucker 2 Gläser Konfitüre
- Früchte sind Kühlware wie Frischfisch: nur das Kühlschiff fährt sie, sonst werden sie vor Ort zu Saft oder Konfitüre verarbeitet
- Obstgärten wachsen am Sonnenhang von Ostkap (neues Vorkommen, dort auch am Markt); Neuhaven zahlt gut für frische Früchte
- Saft kaufen Westbucht und Neuhaven, Konfitüre Neuhaven, Waldeck und Eisenfels; Neuhaven vergibt ab Ansehen 55 Saftverträge, Waldeck ab 60 Konfitüreverträge
- Die Konfitürenküche gibt es ab Stufe Reederei, gebaut mit Brettern und Stahl; die Saftpresse braucht Bretter
- Eigene 3D-Modelle: Obstplantage mit Obstbäumen, Leiter, Kühlhaus, Kisten und Traktor; Saftpresse mit Obsttrichter, Edelstahltanks und Gabelstapler; Konfitürenküche als Fachwerkhaus mit Kupferkesseln, Glasregal und Beerengarten
- Laufende Spielstände bekommen Vorkommen, Marktwaren und die neuen Verträge automatisch (Schema 13)
- Neue Endlosspiele starten standardmäßig als große Welt: weite Karte, große Inseln, 6 Zusatzinseln und etwas Vielfalt; „🏝️ Klassisch“ stellt den Smaragd-Archipel wie entworfen ein

## 0.17.0 – 2026-12-16

- Neues Endlosspiel mit eigener Welt: Unter „🌍 Welt anpassen“ stellst du die Welt vor dem Start ein; gleicher Weltkeim und gleiche Einstellungen ergeben dieselbe Welt
- 🗺️ Inseln klassisch oder zufällig verteilt (neue Richtungen, ähnliche Entfernungen vom Heimathafen); 📏 Kartengröße von kompakt bis riesig
- ⛰️ Inselgröße von klein bis riesig: mehr Landfläche, Bauplätze und Lager; Inseln wachsen jetzt weiter ins offene Meer, große noch mehr
- 🧭 Bis zu 10 Zusatzinseln am Rand der Karte mit eigenem Namen, zufälligen Vorkommen, Markt und Lieferverträgen
- 🎨 Vielfalt: Jede Insel bekommt eigene Größe, Bauplätze, Preise, Angebot und eigenes Wetter
- Außerdem einstellbar: 🌦️ Wetter, ⛏️ Rohstoffe, 🎲 Ereignisse, 💰 Startkapital und 🏝️ Inselpreise

## 0.16.0 – 2026-12-16

- Inseln leben: 🏘️ Wohnviertel (Brot und Fischkonserven) und 🏙️ Stadtviertel (Brot und Kleidung) nehmen Waren aus dem Lager, zahlen Miete und lassen die Insel wachsen
- Neue Wohlstand-Stufen Dorf → Siedlung → Kleinstadt → Hafenstadt: Jede Stufe bringt einen Bauplatz mehr, 5 % höhere Preise und mehr Nachfrage; im Insel-Menü zeigt die neue Karte „Leben auf der Insel“ den Fortschritt
- 🏨 Hotel: Gäste wollen Rum und Brot und zahlen dafür gut
- 🏛️ Markthalle: Der Markt der Insel zahlt 10 % mehr und nimmt ein Viertel mehr ab
- 🏢 Reedereikontor: zweites Hauptquartier mit eigener Werft (in der Werft wählbar); Verträge für die Insel bringen 2 Ansehen extra
- 📐 Konstruktionsbüro: alle Gebäude und Hafenausbauten 15 % günstiger
- Das Baumenü beschreibt, was diese Gebäude bewirken; Miete und Gäste stehen als eigener Posten in den Finanzen
- Detaillierte 3D-Modelle: bunte Reihenhäuser mit Gärten, Brunnen und Wäscheleine; Stadthäuser mit Balkonen, Ladenmarkisen und Springbrunnen-Platz; Markthalle mit Säulengang, Glaslaterne, Uhrturm und Ständen; weißes Hotel mit Pool, Sonnenschirmen und Palmen; Backstein-Kontor mit Säulenportal, Anker und wehender Flagge; Konstruktionsbüro mit Sheddach, Schlepptank und drehendem Windmesser

## 0.15.0 – 2026-12-16

- Neue Kette Kaffee und Kakao: 🫘 Kaffeeplantage → ☕ Kaffeerösterei (3 Rohkaffee → 2 Kaffee); 🌰 Kakaoplantage → 🍫 Schokoladenfabrik (2 Kakao + 1 Zucker → 2 Schokolade)
- Kaffee wächst an den Hängen von Kupferbucht, Kakao in den Senken von Sturmriff (neue Vorkommen, beide auch am Markt); Kupferbucht kauft zusätzlich Zucker
- Kaffee kaufen Neuhaven und Eisenfels, Schokolade Neuhaven und Ostkap; Eisenfels vergibt ab Ansehen 60 Kaffeeverträge, Neuhaven ab 75 Schokoladenverträge
- Die Schokoladenfabrik gibt es ab Stufe Handelshaus, gebaut mit Brettern, Stahl und Zement; die Rösterei braucht Bretter
- Eigene 3D-Modelle: Kaffeeplantage mit Terrassen, roten Kirschen, Schattenbäumen und Trockenplatz; Rösterei mit Ladenfront, Markise und sich drehender Röstrommel; Kakaoplantage mit Früchten am Stamm, Bananenstauden, Trockengestell und Gärkisten; Schokoladenfabrik mit Silos, Förderbrücke, Laderampe und Lieferwagen
- Laufende Spielstände bekommen Vorkommen, Marktwaren und die neuen Verträge automatisch (Schema 12)

## 0.14.0 – 2026-12-16

- Neue Kette Zucker und Rum: 🎋 Zuckerrohrfeld → 🍬 Zuckermühle (Zucker); 🛢️ Böttcherei macht aus Brettern Fässer; 🍾 Rumbrennerei braucht 2 Zucker und 1 Fass für 2 Rum
- Zuckerrohr wächst auf Sturmriff (neues Vorkommen, dort auch am Markt); Waldeck verkauft Fässer, Fischerholm kauft welche
- Zucker kauft Neuhaven, Rum bringt viel Geld in Neuhaven, Ostkap und Sturmriff; Ostkap vergibt ab Ansehen 60 Rumverträge
- Die Rumbrennerei gibt es ab Stufe Reederei, gebaut mit Brettern und Stahl; Zuckermühle mit Brettern
- Eigene 3D-Modelle: Zuckerrohrfeld mit Strohdach-Unterstand und Ochsenkarren, Zuckermühle mit Walzen und Schornstein, Böttcherei mit Fassstapeln und Reifen, Rumbrennerei mit kupfernen Brennblasen und Fasslager
- Laufende Spielstände bekommen Vorkommen, Marktwaren und den Rumvertrag automatisch (Schema 11)

## 0.13.0 – 2026-12-16

- Neue Textil-Kette in vier Stufen: 🌱 Baumwollfeld → 🧶 Spinnerei (Garn) → 🪡 Weberei (Stoff) → 👕 Kleiderfabrik (Kleidung)
- Baumwolle wächst auf Fischerholm (neues Vorkommen, dort auch am Markt zu kaufen)
- Die Weberei gibt es ab Stufe Reederei, die Kleiderfabrik ab Handelshaus; gebaut werden sie mit Brettern, Stahl und Zement
- Neue Abnehmer: Westbucht kauft Garn, Neuhaven Stoff und Kleidung, Ostkap und Eisenfels Kleidung; Neuhaven vergibt ab Ansehen 65 Lieferverträge für Kleidung
- Eigene 3D-Modelle: Baumwollfeld mit Pflanzerhaus und Ballen, Spinnerei als Backstein-Fabrik mit Treppenturm und Schornstein, Weberei mit Sheddach und Stoffballen, Kleiderfabrik mit Schaufenster, Markise und Lieferwagen
- Laufende Spielstände bekommen Vorkommen, Marktwaren und den neuen Vertrag automatisch (Schema 10)

## 0.12.0 – 2026-12-16

- Neue Bau-Kette: ⛰️ Steinbruch (braucht ein Kalkstein-Vorkommen) liefert ⚪ Kalkstein, das 🗜️ Zementwerk macht aus 3 Kalkstein und 1 Kohle 2 🧱 Zement
- Ostkap hat jetzt Kalkfelsen mit Steinbruch-Vorkommen; Neuhaven verkauft etwas Kohle, Neuhaven, Eisenfels und Sturmriff kaufen Zement
- Das Zementwerk gibt es ab Stufe Reederei, es braucht 20 Bretter
- Zement wird für den großen Hafenausbau gebraucht: Stückgut-Terminal 40 Bretter, 20 Stahl und 30 Zement, Containerterminal 60 Stahl und 60 Zement
- Eigene 3D-Modelle: Steinbruch mit Terrassen, Ladebaum und Kipplader, Zementwerk mit Vorwärmturm, Drehrohrofen, Silos und Schornstein (raucht im Betrieb)
- Laufende Spielstände bekommen die neuen Vorkommen und Marktwaren automatisch (Schema 9)

## 0.11.0 – 2026-12-16

- Neue Stufen der Reederei: 🛶 Kleinreeder, ⚓ Reederei (Ansehen 60), 🏛️ Handelshaus (75) und 👑 Konzern (85)
- Höhere Stufen schalten frei: Reederei den Mehrzweckfrachter und das Stückgut-Terminal, Handelshaus Stahlwerk, Kupfermine und Kühlschiff, Konzern Elektronikwerk, Feeder-Containerschiff und Containerterminal
- Es zählt das beste Ansehen bisher: eine erreichte Stufe bleibt, auch wenn das Ansehen wieder sinkt. Ein Aufstieg wird mit einer Meldung gefeiert
- Die Stufe steht oben neben dem Ansehen; im Ziele-Dialog zeigt eine Stufenleiter, was jede Stufe bringt und wie viel Ansehen noch fehlt
- Bau-Menü, Werft und Hafenausbau zeigen gesperrte Dinge mit Schloss und der nötigen Stufe
- Kapitel 3 startet als Handelshaus
- Spielstände werden auf Schema 8 umgestellt (das bisherige Ansehen gilt als bestes)

## 0.10.0 – 2026-12-16

- Bauen kostet jetzt auch Material: Konservenfabrik und Minen brauchen Bretter, Stahlwerk, Kupfermine und Elektronikwerk Stahl
- Auch der Hafenausbau braucht Material (Kaimauer 30 Bretter, Stückgut-Terminal 60 Bretter und 30 Stahl, Containerterminal 80 Stahl), ebenso größere Schiffe (Küstenmotorschiff 30 Bretter, Mehrzweckfrachter 30, Kühlschiff 50, Feeder 80 Stahl)
- Das Material muss im Lager der Insel liegen, Schiffe nehmen es aus dem Lager der Hauptinsel. Eigene Sägewerke und Stahlwerke werden so zum Schlüssel für den Ausbau
- Bau-Menü, Werft und Hafen zeigen, wie viel schon da ist. Fehlt etwas und der Markt der Insel hat es, wird es beim Bauen gleich mitgekauft (der Aufpreis steht im Knopf); sonst heißt es: per Schiff hinbringen
- Einstieg bleibt leicht: Farm, Mühle, Bäckerei, Fischerei, Forsthof, Sägewerk, Holzkutter und Lagerausbau kosten nur Geld
- Kapitel 3: Kupferbucht hat zu Beginn mehr Stahl auf Lager

## 0.9.1 – 2026-12-16

- Alle Schiffe fahren rund 30 % schneller (Holzkutter 440, Küstenmotorschiff 660, Mehrzweckfrachter 740, Kühlschiff 845, Feeder 910 sm/Tag); der Treibstoff pro Seemeile bleibt gleich
- Im Insel-Menü öffnet ein Klick auf einen freien Bauplatz direkt die Auswahl der Gebäude, die auf dieser Insel gebaut werden können
- Werft und Bau-Menü schließen sich nach einem Kauf bzw. Bau von selbst

## 0.9.0 – 2026-12-16

- Schiffe lassen sich jetzt von Hand steuern: Schiff auswählen und mit Rechtsklick auf die Karte schicken, auf eine Insel zum Anlegen oder aufs offene Meer zum Ankern
- Das klappt in der 3D-Karte, auf der Seekarte und auf der 2D-Karte; auf Touch-Geräten über „📍 Ziel antippen“ im Schiffsmenü, außerdem über „Zu Insel fahren …“
- Eine Boje mit Fähnchen und eine gestrichelte Linie zeigen das Ziel, auch auf der Seekarte; ein neuer Kurs unterwegs startet dort, wo das Schiff gerade ist
- Ein Kurs von Hand beendet die Route; bekommt ein ankerndes Schiff wieder eine Route, fährt es von selbst zum nächsten Halt
- Neue Karte „Laden & Entladen“ im Schiffsmenü: im Hafen oder vor Anker nah an einer Insel Waren zwischen Lager und Schiff bewegen, in Schritten von 10, 50 oder alles
- Im Sturm läuft kein Schiff von Hand aus

## 0.8.1 – 2026-12-16

- Der blaue Balken am unteren Bildrand auf iPhone und iPad ist weg: Die Karte reicht jetzt bis ganz nach unten, auch unter die Safari-Leiste und die Home-Leiste
- Knöpfe, Seekarte und Meldungen unten halten weiter Abstand zu diesen Leisten, damit sie bedienbar bleiben

## 0.8.0 – 2026-12-16

- Die Minimap ist jetzt eine Seekarte im Stil des Spiels: Rahmen mit Kopfzeile, Meer mit Farbverlauf, feinem Kartengitter und Kompassrose
- Die Inseln haben auf der Karte dieselbe Küstenform wie in der 3D-Welt, mit Strand, Grünfläche und Flachwasser rundherum
- Die Hauptinsel trägt einen ⚓-Anker; nicht erschlossene Inseln sind blasser und tragen ein kleines Schloss
- Schiffe sind kleine Boote, die in Fahrtrichtung zeigen und auf See eine Kielspur ziehen
- In der Kopfzeile bringt dich ⚓ direkt zur Hauptinsel; eingeklappt ist die Seekarte ein 🗺️-Knopf

## 0.7.9 – 2026-12-16

- Alle übrigen Menüs sind jetzt im Karten-Stil mit Icons, passend zu Insel-, Schiffs- und Routen-Menü
- Flotte: Kacheln für Schiffe, auf See, ohne Route und Pannengefahr; jedes Schiff als Karte mit Icon, Route, Position, Zustand, Ladung und Reparatur
- Werft: Hauptinsel mit Hafenstufe oben, jedes Schiff mit großem Icon und Werten als Icons (Ladung, Tempo, Unterhalt, Kühlung, Kräne)
- Bauen: Gebäude als Karten mit Icon, Rezept als Waren-Icons, Zykluszeit und Unterhalt
- Verträge: Kacheln für Angebote, laufende Verträge und offene Prämien; Verträge mit Waren-Icon, Fortschrittsbalken und Frist
- Ziele: Kacheln für Fortschritt, Ansehen und Verträge, jedes Ziel mit eigenem Icon und Balken
- Finanzen: Kacheln mit Icons, Buchungsarten und Schiffe mit Icons, alles in Karten
- Einstellungen, Spielstände, Neues Spiel, „Während du weg warst“, Spielende und „Was ist neu“ mit Icons und im neuen Stil

## 0.7.8 – 2026-12-16

- Das Routen-Menü ist neu und im Karten-Stil: oben Kacheln für die Zahl der Routen und der Schiffe ohne Route, daneben „Neue Route“
- Jede Route als Karte: die Halte als Reihe von Inseln mit ihren Aufgaben als Icons, die bisherige Bilanz der Route, ein Papierkorb zum Löschen, die Schiffe darauf zum Anklicken und eine Auswahl, um Schiffe ohne Route direkt zuzuweisen
- Der Editor zeigt die Route schon beim Bearbeiten als Vorschau. Aufgaben wählst du über Icons (🏗️ laden, 📦 ausladen, 💰 verkaufen, 📜 liefern), Waren mit ihren Icons, und Halte lassen sich nach vorne und hinten verschieben
- Auch das Schiffsmenü nutzt die neuen Icons für Laden und Ausladen

## 0.7.7 – 2026-12-16

- Das Schiffsmenü ist neu und im Stil des Insel-Menüs: oben das Schiff mit Icon, Typ und Abzeichen für Route, Auto-Reparatur und Pannengefahr, darunter Kacheln für Tempo, bisherige Bilanz, Unterhalt und Treibstoffkosten pro Seetag
- Position als Karte: im Hafen mit Abfertigungsstatus, auf See mit Start, Ziel, Fortschritt und Ankunftszeit
- Ladung mit Icons je Ware, Route mit allen Halten und ihren Aufgaben als Icons, der nächste Halt ist hervorgehoben
- Zustand mit Reparatur-Knopf und Auto-Reparatur in einer Karte, Verkaufen als eigene Karte

## 0.7.6 – 2026-12-16

- Jede erschlossene Insel hat einen Marktplatz in der Mitte: gepflasterter Platz mit Springbrunnen, Bänken und Laternen, ein Marktstand mit gestreiftem Sonnendach für jede Ware, die hier gehandelt wird, und Leute, die einkaufen
- Das Insel-Menü ist neu: oben Hauptinsel, Wetter und Vorkommen auf einen Blick, darunter fünf Reiter mit Icons (Übersicht, Lager, Gebäude, Markt, Hafen) statt der langen Liste aufklappbarer Abschnitte
- Übersicht mit Kacheln für Lager, Gebäude, Hafen und Schiffe, einem Hinweis auf stockende Gebäude, Wetter mit Vorhersage und Verträgen hierher
- Lager mit Füllstand je Ware, Gebäude als Karten mit Status, Rohstoffen und Erzeugnissen, Markt als Karten mit Verkaufs- und Einkaufspreis, Hafen mit Ausbaustufen als Leiste
- Icons für alle Waren und Gebäude, Zahlen an den Reitern zeigen, wo etwas zu tun ist

## 0.7.5 – 2026-12-16

- Das Lager steht jetzt sichtbar auf jeder erschlossenen Insel, neben dem Weg zum Hafen, und wächst mit jedem Ausbau: je 100 Plätze ein weiteres Tor in der Lagerhalle, ab 600 eine zweite, höhere Halle dahinter, ab 800 und bei 1.000 je ein Silo. Mit der Größe wachsen auch die Kisten- und Fässerstapel im Hof
- Die Dörfer suchen sich ihren Platz um das Lager herum und behalten ihre Häuserzahl

## 0.7.4 – 2026-12-16

- Lager ausbauen: im Insel-Menü unter „Lager“. Jeder Ausbau bringt 100 Plätze je Ware mehr, bis 1.000. Der Preis steigt mit der Größe des Lagers (25 € je vorhandenem Platz, mindestens 2.000 €)
- Die Häuser in den Dörfern sind neu und detaillierter: weiß gekalkte Häuschen mit Fensterläden, Blumenkästen und eingezäuntem Gemüsegarten; Fachwerkhäuser mit Gaube; schmale Stadthäuser mit Balkon; Fischerhütten mit Veranda, Netz, Fässern und Ruderboot; rote Scheunen mit Heuballen und Handkarren
- Die Häuser sind etwas größer und zeigen ihre Front zum Hafen

## 0.7.3 – 2026-12-16

- Schiffe verkaufen: im Schiffs-Panel unter „Verkaufen“, solange das Schiff im Hafen liegt. Ein Händler zahlt je nach Zustand 20–50 % des Neupreises; die Ladung kommt ins Lager der Insel
- Gebäude verkaufen: in der Gebäudeliste der Insel. Das Gebäude wird abgerissen, du bekommst 40 % der Baukosten zurück und der Bauplatz wird frei
- Routen löschen: im Routen-Menü. Schiffe auf der Route fahren ihre Strecke zu Ende und warten dann auf neue Befehle
- Alle Schiffe fahren rund 35 % schneller. Treibstoff pro Strecke bleibt gleich
- Hafenanlagen neu und detaillierter: Holzsteg mit Pfählen, Seilgeländer, Laterne und Kisten; Kaimauer mit Fendern, Pollern, Treppe, Hafenbüro und Mobilkran mit Gitterausleger; Stückgut-Terminal mit Portalkränen auf Schienen und Lagerhalle mit Rolltoren; Containerterminal mit Containerbrücken, gestapelten Containern, Portalhubwagen und Flutlichtmasten
- In der Finanzübersicht werden Verkaufserlöse mit den Investitionen verrechnet

## 0.7.2 – 2026-12-16

- Alle Gebäude neu und detaillierter: Bauernhof mit Feldern, roter Scheune, Silo und Heuhaufen; Windmühle mit Galerie und Gitterflügeln; Fachwerk-Bäckerei mit Markise und Backofen; Fischerhütte auf Stelzen mit Trockengestell, Netz und Beiboot; Konservenfabrik aus Backstein mit Sheddach; Blockhütte des Forsthofs mit Holzstapel; offenes Sägewerk mit Bretterstapeln; Minen mit Stollen, Lore auf Schienen und Förderturm; Stahlwerk mit Hochofen und rot-weißen Schornsteinen; modernes Elektronikwerk mit Glasband und Solaranlage
- Arbeitende Gebäude bewegen sich: Mühlenflügel, Sägeblatt und Förderrad drehen sich, Schornsteine rauchen
- Gebäude sind so groß, wie es ihre Bauplätze erlauben (bis zu 30 % größer)

## 0.7.1 – 2026-12-16

- Unregelmäßigere Inseln: Halbinseln, Buchten und gestreckte Formen statt runder Scheiben
- Inseln mit viel offenem Meer um sich herum wachsen nach hinten und zur Seite, bis zu 60 % größer, mit mehr Hügeln und Bäumen; der Hafen bleibt, wo er ist
- Die Auswahl einer Insel folgt jetzt ihrer Küste
- Detailliertere Schiffe: geformter Rumpf mit Unterwasserfarbe und Wasserpass, Brücke mit Fenstern und Nock, Schornstein mit Reedereiband, Ladeluken, Bordkräne, gestapelte Container; der Holzkutter hat Groß- und Vorsegel, Ruderhaus und Decksladung; verschlissene Schiffe sehen rostig aus
- Fahrende Schiffe ziehen ein Kielwasser hinter sich her

## 0.7.0 – 2026-12-16

- Größere Inseln mit echtem Gelände: Berge mit hellen Gipfeln auf Erzinseln, bewaldete Hügel, sanfte Wiesenhügel mit Teichen, breite Palmenstrände; jede Insel hat ihre eigene Küstenlinie
- Mehr Leben: kleine Dörfer neben dem Hafen erschlossener Inseln, Möwen über den Inseln, Rauch aus den Schornsteinen arbeitender Bäckereien, Konservenfabriken und Stahlwerke, Bäume und Palmen wiegen sich im Wind (bei Sturm stärker)
- Natürlichere Grafik: Himmel mit Verlauf, Sonnenschein und ziehenden Wolken, wärmeres Sonnenlicht, Brandung entlang der echten Küste und klares Wasser, durch das der Sandboden schimmert
- Mehr Abwechslung im Bewuchs: Tannen, Laubbäume in Hainen, Büsche, Blumen, Felsen und Treibholz am Strand

## 0.6.12 – 2026-12-16

- Die Routen sind von der oberen Leiste nach unten rechts gezogen: 🧭 über ⛵ Flotte, mit einer Zahl für Schiffe ohne Route
- Auf niedrigen Bildschirmen liegen die Symbole unten rechts nebeneinander statt übereinander

## 0.6.11 – 2026-12-16

- Die Werft ist von der oberen Leiste nach unten rechts gezogen: ⚓ zwischen 🔨 Bauen und ⛵ Flotte

## 0.6.10 – 2026-12-16

- Die Knöpfe unten rechts sind jetzt große Symbole ohne Text: 🔨 Bauen und ⛵ Flotte. Ohne ausgewählte Insel ist der Hammer grau

## 0.6.9 – 2026-12-16

- Insel-Menü aufgeräumt: Vorkommen, Wetter, Lager, Gebäude, Markt, Hafen, Schiffe und Verträge sind eingeklappt und öffnen sich per Klick auf die Überschrift. Im Kopf steht jeweils eine Kurzinfo, und was du aufklappst, bleibt beim Wechsel zu einer anderen Insel offen

## 0.6.8 – 2026-12-16

- Bauen hat einen eigenen Knopf unten rechts: Insel auswählen, dann „Bauen auf …“. Das Insel-Menü zeigt nur noch die vorhandenen Gebäude
- „Flotte“ ist von oben nach unten rechts neben „Bauen“ gezogen, mit der Warnzahl für Schiffe mit Pannenrisiko

## 0.6.7 – 2026-12-16

- Minimap unten links: alle Inseln (⚓ Hauptinsel), Schiffe, Routen und ein Rahmen für den gerade sichtbaren Ausschnitt. Ein Klick fährt die Kamera dorthin, ein Klick auf eine Insel wählt sie auch aus; mit × ausblendbar
- Die Kamera springt nicht mehr zurück auf die Gesamtansicht, wenn sich das Insel-Panel öffnet, nachdem du die Karte selbst verschoben hast

## 0.6.6 – 2026-12-16

- Hauptinsel umlegen: Im Insel-Menü unter „Schiffe“ macht „Zur Hauptinsel machen“ jede erschlossene Insel zur Werft-Insel. Ein Anker ⚓ am Inselnamen zeigt, welche es gerade ist
- Vorkommen deutlicher: Symbole an den Inselnamen auf der Karte (🐟 Fisch, 🌲 Holz, ⛏️ Eisenerz, 🪨 Kohle, 🟠 Kupfer), ein eigener Abschnitt „Vorkommen“ oben im Insel-Menü, und beim Bauen steht, auf welchen Inseln es ein fehlendes Vorkommen gibt

## 0.6.5 – 2026-12-16

- Werft: Schiffe kauft man jetzt über den neuen Knopf „Werft“ oben statt im Insel-Menü
- Neue Schiffe laufen immer an der Hauptinsel vom Stapel (der Insel, auf der dein erstes Schiff lag). Große Schiffe brauchen deshalb dort den passenden Hafen

## 0.6.4 – 2026-12-16

- Vertragsfristen einstellbar: Unter Einstellungen → „Lieferverträge“ lassen sich die Fristen anderthalbfach oder doppelt so lang machen oder ganz abschalten (dann gibt es auch keine Strafen). Gilt je Spielstand und sofort auch für laufende Verträge

## 0.6.3 – 2026-12-16

- Flottenübersicht: Der Knopf „Flotte“ zeigt alle Schiffe mit Position, Zustand, Ladung und Ergebnis; eine Zahl daran warnt vor Schiffen mit Pannenrisiko
- Auto-Reparatur je Schiff: Das Schiff wird in jedem Hafen repariert, sobald das Geld reicht; in der Übersicht für alle auf einmal an- und ausschaltbar
- „Alle im Hafen reparieren“ in der Flottenübersicht
- Schiffe umbenennen: Stift neben dem Schiffsnamen

## 0.6.2 – 2026-12-15

- Kein dunkler Balken mehr am unteren Rand auf iPhone und iPad
- Inseln umbenennen: Stift neben dem Inselnamen
- Das aktuelle Spiel lässt sich unter „Spielstände“ löschen (benannte Spielstände ließen sich schon vorher löschen)

## 0.6.1 – 2026-12-15

- Ruhigeres Tempo: Ein Spieltag dauert bei 1× jetzt 72 statt 24 Sekunden
- Mehr Zeit für Lieferverträge (etwa anderthalbmal so lange Fristen) und Angebote, die drei Tage offen bleiben
- Touch: Zwei Finger zoomen und verschieben nur noch, die Karte dreht sich nicht mehr aus Versehen (Drehen lässt sich in den Einstellungen einschalten)
- Inseln sehen unterschiedlich aus: Bergketten auf Mineninseln, dichter Wald, Palmen-Atolle und Wiesen mit Hügeln, jede mit eigener Küstenform
- Schärferes Bild auf Tablets und Handys

## 0.6.0 – 2026-12-15

- Hauptmenü mit Weiterspielen, Neues Spiel, Spielständen und Einstellungen; das Spiel pausiert dahinter
- Neues Wasser: Lagunen und Brandung um die Inseln, Lichtreflexe, kein Flimmern mehr in der Ferne
- Sound: Meeresrauschen, Möwen, Schiffshorn, Klänge für Verkäufe, Bauten und Warnungen, ruhige Musik; Lautstärke in den Einstellungen
- Finanzen: Klick auf den Kontostand zeigt Einnahmen und Ausgaben nach Tag, Art, Schiff und Route
- Meldungen unten links blenden nach einigen Sekunden aus
- Versionsnummer und diese Änderungsliste im Spiel

## 0.5.0 – 2026-12-15

- Zwölf Waren in fünf Ketten: Brot, Fisch, Holz, Stahl und Elektronik
- Fünf Schiffsklassen vom Holzkutter bis zum Feeder-Containerschiff
- Endlosspiel „Smaragd-Archipel“ und eine Kampagne mit drei Kapiteln
- Inseln erschließen, Vorkommen, Ansehen, Bankrott, Ziele, Auto-Verkauf
- Einführung „Erste Schritte“

## 0.4.0 – 2026-12-15

- 3D-Weltkarte und Hafenansicht mit Kameraflug
- Wetter mit Wolken und Regen, Qualitätsstufen und 2D-Karte als Rückfall

## 0.3.0 – 2026-12-15

- Häfen mit Ausbaustufen, Liegeplätzen und Warteschlangen
- Wetter, Treibstoff, Schiffszustand, Lieferverträge und Weltereignisse
- Fortschritt, während das Spiel geschlossen ist, als Einstellung

## 0.2.0 – 2026-12-15

- Erster spielbarer Prototyp mit 2D-Karte, Routen und Spielständen im Browser

## 0.1.0 – 2026-12-15

- Projektgerüst und deterministische Simulation als Grundlage
