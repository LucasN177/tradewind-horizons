# Content-Ideen

Sammlung von Ideen für mehr Inhalt, angelegt mit Stand 0.9.1, abgeglichen mit 0.27.2. Was nicht abgehakt ist, ist nicht beschlossen. Die Liste soll zeigen, was ins Spiel passt, und als Grundlage für die nächsten Meilensteine dienen.

**✅ Version** heißt: im Spiel, seit dieser Version. Weicht die Umsetzung von der Idee ab, steht das dabei. Seit 0.22.0 hat jeder neue Inhalt einen eigenen Schalter unter „Inhalte (dieses Spiel)“.

**Leitplanken** aus [01-spielidee.md](01-spielidee.md):

- **Setting Gegenwart:** Diesel, Container, Satellitenwetter. Fantastisches (Seeungeheuer) passt nur als ausdrücklich optionaler Modus.
- **Timing statt Masse:** Jede Idee sollte Entscheidungen erzeugen wie „jetzt oder später?“, „diese Route oder die sichere?“, „liefern oder lagern?“. In den Tabellen steht dazu die Spalte **Timing-Haken**.
- **Deterministischer Core:** Alles Zufällige läuft über den Seed (`rng`). Kämpfe und Ereignisse werden deshalb als Regeln mit Wahrscheinlichkeiten modelliert, nicht als Echtzeit-Action.

**Aufwand:** S = Daten und wenig Code · M = neues kleines System · L = neues großes System.

---

## 1. Freischalten: mehr als nur Geld

Bisher schaltet fast alles Geld frei, dazu Hafenstufe, Vorkommen und Ansehen. Auf Dauer braucht es mehrere Wege, die sich gegenseitig verstärken. Vorschlag: **Jede Freischaltung kostet Geld _und_ etwas anderes.**

| Mechanik                             | Wie es funktioniert                                                                                                                                                                                                                                     | Was es freischaltet                                                                                                                | Aufwand |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------- |
| **Baukosten in Waren** ✅ 0.10.0     | Gebäude, Hafenstufen und Schiffe kosten neben Geld auch Waren, die vor Ort im Lager liegen müssen (z. B. Kaimauer: 40 Bretter + 20 Stahl; Küstenmotorschiff: 60 Stahl).                                                                                 | Alles Bauen bekommt eine eigene Lieferkette                                                                                        | M       |
| **Ansehen in Stufen** ✅ 0.11.0      | Ansehen gibt es schon (0–100). Stufen mit Namen (Kleinreeder → Reederei → Konzern) schalten Gebäude, Schiffe und größere Verträge frei.                                                                                                                 | Großfrachter, Elektronikwerk, Verträge mit hoher Prämie                                                                            | S       |
| **Insel-Gunst**                      | Jede Insel merkt sich, wie viel du dorthin geliefert hast. Ab bestimmten Mengen bietet sie Sonderbaupläne, Rabatte oder exklusive Verträge.                                                                                                             | Inseltypische Gebäude (Weinkellerei nur auf Sonnenhang …)                                                                          | M       |
| **Forschung / Technologien**         | Ein Konstruktionsbüro erzeugt Forschungspunkte. Dazu kommen Punkte aus erfüllten Verträgen und Expeditionen. Freigeschaltet wird über einen kleinen Technologiebaum.                                                                                    | Schnellere Kräne, sparsame Motoren, Kühlcontainer, Radar                                                                           | L       |
| **Baupläne als Belohnung** ✅ 0.25.0 | Seltene Verträge, Bergungsfunde oder Etappenziele geben einen Bauplan statt Geld. Umgesetzt: Wracks (40 %), Bauplan-Verträge ab Ansehen 40, Etappenziele „5 Inseln“ und „15 Verträge“.                                                                  | Schlepper, Schwerlastkran „Riese“, Leuchtturm; seit 0.26.0 auch die Nachrüstungen Radar, Stabilisatoren, Turbolader, Hybridantrieb | S       |
| **Entdeckung** ✅ 0.24.0             | Die Karte startet teilweise im Nebel. Erkundungsfahrten decken neue Inseln, Vorkommen, Wracks und Fischgründe auf. Umgesetzt: Inseln im Nebel (seit 0.27.2 bleibt erkundete See aufgedeckt), Wracks und Treibgut; Vorkommen und Fischgründe noch nicht. | Neue Inseln, Vorkommen, Handelspartner                                                                                             | M       |
| **Kapitäne mit Erfahrung** ✅ 0.26.0 | Schiffe bekommen Kapitäne, die mit Seemeilen Stufen sammeln und Eigenschaften lernen (Sturmerfahren, Sparsam, Schnelllader).                                                                                                                            | Sturmfahrt, Nachtfahrt, Konvoiführung                                                                                              | M       |
| **Lizenzen und Genehmigungen**       | Manche Dinge brauchen eine Lizenz, die man über eine Bedingung erwirbt (z. B. 50 Kühlwaren pünktlich geliefert → Lebensmittellizenz).                                                                                                                   | Kühlhäuser, Tankerverkehr, Gefahrgut                                                                                               | S       |
| **Erfolge und Chronik**              | Erfolge wie „100 Lieferungen ohne Verspätung“ oder „Sturm überstanden“ schalten Kosmetik frei (Schiffsfarben, Flaggen, Hafendeko) und gelegentlich kleine Boni.                                                                                         | Lackierungen, Flaggen, Titel                                                                                                       | S       |

**Empfehlung:** Mit **Baukosten in Waren** und **Ansehen-Stufen** anfangen. Beides nutzt vorhandene Systeme und macht die eigenen Lieferketten sofort wichtiger. Danach kommen **Entdeckung** und **Forschung** als langfristige Motivation. _Stand 0.27.2: alles bis auf Forschung umgesetzt; offen sind noch Insel-Gunst, Forschung, Lizenzen und Erfolge._

---

## 2. Waren und Lieferketten

Mit Stand 0.9.1 gab es 12 Waren in 5 Ketten, mit 0.27.2 sind es 31 Waren (dazugekommen sind die abgehakten Ketten unten). Neue Ketten sollten bestehende Waren wiederverwenden, damit sich Netze bilden statt nebeneinander laufender Linien.

| Kette                            | Ablauf                                                                            | Besonderheit                                                                       | Timing-Haken                                           | Aufwand |
| -------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------ | ------- |
| **Treibstoff**                   | Ölfeld (Vorkommen) → Raffinerie → Diesel                                          | Eigener Diesel senkt die Treibstoffkosten; Diesel wird an Häfen verkauft (Bunkern) | Bunkern, wenn der Preis tief ist                       | M       |
| **Bau** ✅ 0.12.0 (ohne Beton)   | Steinbruch → Zementwerk (+ Kohle) → Zement; Sand + Zement → Betonfertigteile      | Wird für Hafenausbau und große Gebäude gebraucht (passt zu „Baukosten in Waren“)   | Material vor dem Ausbau rechtzeitig hinbringen         | S       |
| **Obst und Saft** ✅ 0.18.0      | Obstplantage → Saftpresse → Saft; Früchte sind Kühlware                           | Ernte nur in bestimmten Jahreszeiten                                               | Ernte-Spitzen abfangen, sonst verdirbt es              | S       |
| **Kaffee / Kakao** ✅ 0.15.0     | Plantage (tropische Insel) → Rösterei → Kaffee; + Zucker → Schokolade             | Luxusgut mit hohem Preis, Nachfrage nur auf großen Inseln                          | Preisspitzen bei Nachfrageboom                         | S       |
| **Zucker und Rum** ✅ 0.14.0     | Zuckerrohrfeld → Zuckermühle → Zucker → Brennerei (+ Holzfässer) → Rum            | Fässer kommen aus dem Holz-Zweig                                                   | Rum reift: wer länger lagert, bekommt mehr Geld        | S       |
| **Textil** ✅ 0.13.0             | Baumwollfeld → Spinnerei → Garn → Weberei → Stoff → Kleidung                      | Lange Kette, viel Logistik                                                         | Mehrere Zwischenstopps planen                          | S       |
| **Glas** ✅ 0.30.0               | Sandgrube → Quarzsand; + Kohle → Glashütte → Glas; + Bretter → Glaserei → Fenster | Nutzt Kohle und Bretter aus bestehenden Ketten                                     | Kohle und Bretter zur Glashütte und Glaserei bringen   | S       |
| **Chemie**                       | Salzsaline → Salz; Raffinerie-Nebenprodukt + Salz → Chemikalien                   | Gefahrgut: nur bestimmte Schiffe, Lizenz nötig                                     | Gefahrgut darf nicht bei Sturm fahren                  | M       |
| **Fahrzeuge**                    | Stahl + Elektronik + Reifen (Kautschuk) → Autowerk → Autos                        | Ro-Ro-Schiff nötig, Endprodukt mit sehr hohem Preis                                | Großaufträge mit festen Fristen                        | M       |
| **Recycling**                    | Schrott (aus verkauften Schiffen und Gebäuden) → Recyclinghof → Stahl             | Nutzt den vorhandenen Verkauf von Schiffen und Gebäuden                            | Schrott sammeln, bis eine Ladung voll ist              | S       |
| **Energie**                      | Kohle/Diesel → Kraftwerk → Strom (nicht transportierbar)                          | Große Gebäude brauchen Strom auf ihrer Insel, sonst laufen sie langsamer           | Kraftwerk zuerst bauen, Brennstoff nie ausgehen lassen | M       |
| **Fischerei, Stufe 2** ✅ 0.21.0 | Fischfarm (ohne Vorkommen) → Frischfisch; Krabbenkutter → Krabben (Luxus)         | Fisch ohne Vorkommen, aber teurer im Unterhalt                                     | Kühlkette einhalten                                    | S       |

Dazu passende **Warenregeln**:

- **Verderb** ✅ 0.22.0**:** Kühlware verliert ohne Kühlhaus bzw. Kühlschiff Menge pro Tag. Das macht Timing direkt spürbar.
- **Jahreszeiten** ✅ 0.22.0**:** Ernte und Nachfrage schwanken über ein Spieljahr, zum Beispiel mehr Brot im Winter und mehr Saft im Sommer.
- **Qualität:** Manche Waren gibt es in zwei Qualitätsstufen; gelagerter Rum oder Kaffee aus guter Lage bringt mehr.
- **Containerwaren:** Elektronik, Kleidung und Autoteile fahren nur in Containern. Dadurch wird der Container-Sprung noch wichtiger.

---

## 3. Gebäude

### Produktion

Siehe die Ketten oben. Dazu kommen **Verbesserungen für bestehende Gebäude** (Aufwand M):

- **Stufe 2 und 3** je Gebäude: mehr Ausbeute, kostet Waren (z. B. Mühle 2 braucht 20 Stahl).
- **Module**, eines je Gebäude wählbar: „Effizient“ (weniger Rohstoff), „Schnell“ (kürzere Zykluszeit) oder „Robust“ (Streiks und Ausfälle treffen es nicht).

### Logistik und Hafen

| Gebäude                              | Wirkung                                                                                                                                                                                        | Aufwand |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| **Kühlhaus** ✅ 0.22.0               | Kühlware verdirbt dort nicht; Pflicht für Obst, Fisch und Fleisch im Lager                                                                                                                     | S       |
| **Tanklager**                        | Lagert Diesel und Chemikalien; ermöglicht Bunkern im eigenen Hafen                                                                                                                             | S       |
| ✅ **Werft (Insel)**                 | Seit 0.29.0: Werft-Gebäude auf jeder Insel, Schiffe kaufen und nachrüsten, Reparatur 30 % günstiger. Dazu das Reedereikontor (0.16.0) als zweite Werft                                         | M       |
| ✅ **Trockendock**                   | Seit 0.29.0: Generalüberholung, ein Tag im Dock, danach 100 % und 30 Tage halber Verschleiß                                                                                                    | S       |
| **Lotsenstation** ✅ 0.33.0          | Schiffe fahren schneller in den Hafen ein; weniger Wartezeit in der Schlange. Umgesetzt: halbe Anlegezeit, halbes Liegegeld, zügiger durch den Kanal; dazu der Kanal durch eine Insel mit Maut | S       |
| **Schwerlastkran „Riese“** ✅ 0.25.0 | Hafen der Insel schlägt mindestens 250 Einheiten pro Stunde um, auch als Holzsteg; braucht einen Bauplan                                                                                       | S       |
| **Hafenbahn / Lkw-Depot**            | Verbindet zwei Gebäude auf derselben Insel ohne Lager dazwischen; Zwischenlager entfällt                                                                                                       | M       |
| **Umschlaghub**                      | Große Insel als Drehkreuz: Feeder bringen Container hin, Großfrachter holen sie ab                                                                                                             | L       |
| **Leuchtturm** ✅ 0.25.0             | Senkt das Unfall- und Pannenrisiko im Umkreis, erlaubt Nachtfahrt ohne Tempoverlust. Umgesetzt anders: Schiffe laufen von dieser Insel auch im Sturm und Hurrikan aus; braucht einen Bauplan   | S       |

### Insel und Leben

| Gebäude                               | Wirkung                                                                                                                                  | Aufwand |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| **Wohnviertel / Einwohner** ✅ 0.16.0 | Inseln haben Einwohner mit Bedarf (Brot, Fisch, Kleidung). Wer den Bedarf deckt, lässt die Insel wachsen: mehr Bauplätze, höhere Preise. | L       |
| **Markthalle** ✅ 0.16.0              | Höhere Verkaufspreise und mehr Nachfrage auf der Insel                                                                                   | S       |
| **Hotel / Tourismus** ✅ 0.16.0       | Kreuzfahrtgäste und Fährverkehr bringen Geld ohne Waren, brauchen aber Luxusgüter                                                        | M       |
| **Reedereikontor** ✅ 0.16.0          | Zweites Hauptquartier: Verträge von dort, Ansehen-Bonus in der Region                                                                    | S       |
| **Konstruktionsbüro** ✅ 0.16.0       | Erzeugt Forschungspunkte (siehe Freischalten). Umgesetzt erst als −15 % Baukosten; Forschungspunkte kommen mit dem Technologiebaum.      | M       |

---

## 4. Schiffe und Fahrzeuge

### Neue Schiffsklassen

| Schiff                               | Rolle                                                                                         | Freischalten über           | Aufwand |
| ------------------------------------ | --------------------------------------------------------------------------------------------- | --------------------------- | ------- |
| **Massengutfrachter** ✅ 0.19.0      | Riesige Ladung nur für Schüttgut (Getreide, Erz, Kohle), langsam                              | Ansehen „Reederei“          | S       |
| **Tanker**                           | Diesel und Chemikalien; braucht Tanklager                                                     | Tanker-Lizenz               | S       |
| **Ro-Ro-Schiff**                     | Fahrzeuge und Maschinen, sehr schnelle Abfertigung                                            | Autowerk gebaut             | S       |
| **Großes Containerschiff** ✅ 0.19.0 | Nur zwischen Umschlaghubs, enorme Ladung                                                      | Forschung + zwei Hubs       | S       |
| **Schlepper** ✅ 0.19.0              | Kein Frachter: hilft anderen Schiffen beim Anlegen; macht seit 0.27.0 Havaristen wieder flott | Bauplan (seit 0.25.0)       | M       |
| **Bergungsschiff** ✅ 0.24.0         | Hebt Wracks und Treibgut, findet seltene Teile                                                | Entdeckung eines Wracks     | M       |
| **Fähre** ✅ 0.19.0                  | Transportiert Passagiere zwischen Inseln, regelmäßiges Einkommen                              | Wohnviertel auf zwei Inseln | M       |
| **Forschungsschiff** ✅ 0.24.0       | Erkundet den Nebel, findet Vorkommen und Fischgründe                                          | Startfreischaltung          | M       |
| **Patrouillenboot** ✅ 0.20.0        | Schutz vor Piraten (siehe Verteidigung)                                                       | Ansehen + Küstenwachposten  | M       |
| **Eisbrecher** ✅ 0.23.0             | Hält im Winter Routen im Norden offen                                                         | Jahreszeiten aktiv          | S       |

### Schiffs-Ausbau

| Idee                            | Wirkung                                                                                                                                                                                                                                                                                                                              | Aufwand |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| **Nachrüstungen** ✅ 0.26.0     | Je Schiff 1–3 Slots: Kühlcontainer, Eigenkran, sparsamer Motor, Radar, Sicherheitsteam, Zusatztank. Umgesetzt: Kupferbeschlag, Sparmotor, Bordkran, Verstärkter Rumpf, dazu mit Bauplan Radar, Stabilisatoren, Turbolader, Hybridantrieb. Kühlcontainer und Zusatztank fehlen, das Sicherheitsteam ist ein eigener Schalter (0.20.0) | M       |
| **Lackierung und Namen**        | Kosmetisch, als Belohnung aus Erfolgen                                                                                                                                                                                                                                                                                               | S       |
| **Konvois**                     | Mehrere Schiffe fahren zusammen: langsamer, aber sicherer vor Piraten und bei Sturm                                                                                                                                                                                                                                                  | M       |
| **Fahrzeuge auf Inseln**        | Lkw oder Inselbahn als sichtbare Animation zwischen Gebäuden und Hafen; spielerisch über die „Hafenbahn“ (siehe oben)                                                                                                                                                                                                                | M       |
| **Wasserflugzeug / Helikopter** | Eilzustellung kleiner Mengen über weite Strecken, sehr teuer; rettet knappe Vertragsfristen                                                                                                                                                                                                                                          | M       |

---

## 5. Gegner und Gefahren

### Menschliche Gegner

| Gegner                       | Verhalten                                                                                                                                                                                                                                        | Gegenmittel                                                     | Timing-Haken                                        | Aufwand |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- | --------------------------------------------------- | ------- |
| **Piraten** ✅ 0.20.0        | Gefahrenzonen auf der Karte, die wandern und auf der Seekarte rot schraffiert sind. Ein Schiff, das durchfährt, hat je Stunde ein Risiko, überfallen zu werden: Teil der Ladung weg oder Lösegeld. Die Zonen wachsen, wenn niemand sie bekämpft. | Umfahren, Konvoi, Sicherheitsteam, Patrouillenboot, Küstenwache | Warten, bis die Zone weiterzieht, oder Umweg zahlen | M       |
| **Schmuggler**               | Bieten verlockende Verträge (hohe Prämie, illegale Ware). Annehmen bringt Geld, aber Risiko: Kontrolle, Strafe, Ansehensverlust.                                                                                                                 | Ablehnen, Zoll bauen (macht Schmuggel unattraktiver)            | Kontrollen haben Zeitfenster                        | S       |
| **Konkurrenz-Reedereien**    | 1–3 KI-Reedereien fahren eigene Routen, kaufen Waren weg, drücken Preise und schnappen Verträge.                                                                                                                                                 | Schneller sein, exklusive Inselverträge, Preise unterbieten     | Wer zuerst liefert, bekommt den Vertrag             | L       |
| **Streiks und Gewerkschaft** | Gibt es schon als Ereignis. Neu: Löhne und Zufriedenheit pro Hafen; unzufriedene Häfen streiken öfter.                                                                                                                                           | Löhne, Sozialbauten                                             | Streik vor großer Lieferung vermeiden               | M       |
| **Zoll und Inspektion**      | Zufällige Kontrollen halten Schiffe einige Stunden fest; mit Lizenz seltener.                                                                                                                                                                    | Lizenzen, sauberes Ansehen                                      | Puffer in Fristen einplanen                         | S       |

### Natur und See

| Gefahr                        | Wirkung                                                                                      | Aufwand |
| ----------------------------- | -------------------------------------------------------------------------------------------- | ------- |
| **Riffe und Untiefen**        | Feste Gefahrenstellen; große Schiffe müssen außen herum, kleine kommen durch                 | M       |
| **Nebel** ✅ 0.27.0           | Langsamere Fahrt; mit Radar kein Verlust                                                     | S       |
| **Hurrikan-Saison** ✅ 0.27.0 | Wandernde Sturmzentren mit Vorhersage; Schiffe auf See müssen ausweichen                     | M       |
| **Eis im Winter** ✅ 0.23.0   | Nördliche Häfen frieren zu; Eisbrecher hält sie offen                                        | M       |
| **Vulkan / Erdbeben**         | Seltenes Ereignis: Insel-Gebäude beschädigt, Bau-Nachfrage explodiert                        | S       |
| **Havarie** ✅ 0.27.0         | Bei schlechtem Zustand im Sturm kann ein Schiff liegen bleiben; Schlepper oder Bergung nötig | M       |

### Optionaler Modus „Seemannsgarn“ (Fantasy)

Seeungeheuer passen nicht zur realistischen Grundidee, können aber als **abschaltbarer Modus** (Einstellung beim neuen Spiel) Spaß machen:

- **Krake / Seeschlange:** Taucht in tiefen Gewässern auf und zieht ein Schiff für einige Stunden in einen Wirbel. Ladung kann über Bord gehen.
- **Geisterschiff:** Erscheint im Nebel und lockt mit einem Schatz. Wer folgt, findet Gold oder strandet.
- **Riesenwal:** Harmlos, aber Schiffe in der Nähe werden langsamer. Eine Wal-Beobachtung bringt Tourismus-Geld.
- **Gegenmittel:** Leuchtturm mit „Seemannssegen“, Harpunenkanone als Nachrüstung, Kapitäne mit der Eigenschaft „Abergläubisch“.
- **Freischaltung:** Seemannsgarn-Erfolge geben besondere Lackierungen (Krakenrumpf, Geisterflagge).

---

## 6. Verteidigung und Sicherheit

Das Spiel bleibt **Wirtschaft, kein Kriegsspiel**. Verteidigung wirkt über Risiken und Wahrscheinlichkeiten, nicht über Echtzeitkämpfe. So bleibt der Core deterministisch und der Ton passend.

| Element                               | Typ                 | Wirkung                                                                                                                           | Aufwand |
| ------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------- |
| **Sicherheitsteam** ✅ 0.20.0         | Schiffs-Nachrüstung | Senkt das Überfallrisiko des Schiffs stark, kostet Unterhalt                                                                      | S       |
| **Wasserwerfer / Abwehr-Schallgerät** | Schiffs-Nachrüstung | Nicht tödliche Abwehr: halbiert die Chance, dass ein Überfall gelingt                                                             | S       |
| **Zitadelle (Schutzraum)**            | Schiffs-Nachrüstung | Ein Überfall kostet nur Zeit, keine Ladung                                                                                        | S       |
| **Patrouillenboot** ✅ 0.20.0         | Eigenes Schiff      | Fährt eine Patrouillenroute und senkt das Piratenrisiko im Umkreis; kann Zonen zurückdrängen                                      | M       |
| **Küstenwachposten** ✅ 0.20.0        | Gebäude             | Sicherheitszone um die Insel: dort gibt es keine Piraten mehr, Schmuggler werden erwischt (Prämie)                                | S       |
| **Küstenradar**                       | Gebäude             | Zeigt Piratenzonen und Sturmzentren früher an (Vorhersage-Fenster wird länger)                                                    | S       |
| **Hafensperre / Schwimmbarriere**     | Gebäude             | Schützt den Hafen bei Unruhen; Streiks dauern kürzer                                                                              | S       |
| **Marine-Vertrag**                    | Vertragsart         | Staatlicher Auftrag: Versorgung eines Marinestützpunkts. Gut bezahlt, verlangt aber Pünktlichkeit; schaltet Patrouillenboote frei | S       |
| **Versicherung**                      | Finanzprodukt       | Prämie pro Tag, ersetzt Ladungsverluste durch Überfall, Havarie und Ungeheuer                                                     | S       |

---

## 7. Personal

| Idee                   | Wirkung                                                                                                 | Aufwand |
| ---------------------- | ------------------------------------------------------------------------------------------------------- | ------- |
| **Kapitäne** ✅ 0.26.0 | Je Schiff ein Kapitän mit Stufe und 1–2 Eigenschaften; Anwerbung in der Hafenkneipe                     | M       |
| **Hafenmeister**       | Pro Insel: schnellere Abfertigung oder günstigeres Liegegeld                                            | S       |
| **Ingenieure**         | Senken den Verschleiß der Flotte                                                                        | S       |
| **Händler / Makler**   | Bessere Preise beim Verkauf; Vorhersage von Preisspitzen                                                | S       |
| **Zufriedenheit**      | Zu viele Überstunden (lange Wartezeiten, Sturmfahrten) machen unzufrieden; Folge: Streik oder Kündigung | M       |

---

## 8. Wirtschaft und Finanzen

- **Kredite:** Geld leihen gegen Zinsen und schneller wachsen. Gleichzeitig ein Schutz gegen Bankrott, mit Risiko. _(S)_
- **Versicherungen:** siehe Verteidigung. _(S)_
- **Warenbörse / Termingeschäfte:** Eine Lieferung zu festem Preis in X Tagen verkaufen. Klassisches Timing. _(M)_
- **Aktien der Reederei:** Spätspiel. Börsengang bringt Kapital, Aktionäre fordern dann Quartalsziele. _(M)_
- **Subventionen:** Eine Insel zahlt Zuschüsse, wenn du dort ein bestimmtes Gebäude baust. _(S)_
- **Steuern und Freihäfen:** Pro Insel unterschiedliche Abgaben; ein Freihafen als Spezialisierung. _(S)_

---

## 9. Welt, Entdeckung und Ereignisse

| Idee                              | Beschreibung                                                                                                                      | Aufwand |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------- |
| **Kartennebel** ✅ 0.24.0         | Nur bekannte Inseln sind sichtbar; Forschungsschiff oder Expeditionsverträge decken auf                                           | M       |
| **Wracks und Treibgut** ✅ 0.24.0 | Auf der Karte auftauchende Fundstellen mit Ablaufzeit; Bergung bringt Geld, Baupläne, Schrott                                     | M       |
| **Fischgründe**                   | Wandernde Schwärme: Fischerei-Ausbeute hängt davon ab, ob der Schwarm in der Nähe ist                                             | M       |
| **Mehrere Regionen**              | Zweites Meer (Nordmeer mit Eis, Tropen mit Hurrikans); später freischaltbar, mit eigenem Markt                                    | L       |
| **Story-Ereignisse**              | Kleine Geschichten mit Entscheidung: „Ein Fischer bittet um Hilfe – 2 Stunden Umweg?“ Belohnung: Ansehen, Insel-Gunst             | S       |
| **Saisonale Ereignisse**          | Erntefest (Nachfrage nach Brot und Saft), Regatta (Schiffsrennen um Ansehen), Winterhandel                                        | S       |
| **Großprojekte**                  | Gemeinsamer Ausbau, etwa „Neuer Tiefwasserhafen“: Mengen vieler Waren über mehrere Wochen liefern, Belohnung für die ganze Region | M       |

---

## 10. Umwelt und Spätspiel

- **Emissionszonen** (steht schon als „optional später“ in der Spielidee): Alte Schiffe zahlen Abgaben oder dürfen gar nicht einlaufen.
- **Grüne Technik:** Rotorsegel, LNG- oder Wasserstoffantrieb, Landstrom im Hafen. Teuer, aber billig im Betrieb und gut fürs Ansehen. _Ein erster Schritt ist die Nachrüstung Hybridantrieb (0.26.0, mit Bauplan)._
- **Ölpest-Ereignis:** Nach einer Havarie eines Tankers wird eine Insel für eine Weile gesperrt; Aufräumen kostet Geld oder Ansehen.
- **Windpark / Solarfeld:** Strom ohne Brennstoff (passt zur Energie-Kette).

---

## 11. Spielmodi und Meta

| Idee                                | Beschreibung                                                                                                                                                                                                                                                    | Aufwand      |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| **Weitere Kampagnenkapitel**        | Je Kapitel ein neues System: Piraten, Kühlkette, Hubs, Konkurrenz                                                                                                                                                                                               | S je Kapitel |
| **Herausforderungen**               | Szenarien mit Sonderregeln: „Nur ein Schiff“, „Treibstoff dreifach“, „Piratensee“                                                                                                                                                                               | S            |
| **Tägliches Szenario**              | Ein Seed pro Tag für alle, mit Bestenliste nach Geld nach 30 Tagen                                                                                                                                                                                              | M            |
| **Sandbox-Einstellungen** ✅ 0.17.0 | Beim neuen Spiel: Piraten an/aus, Seemannsgarn an/aus, Kartengröße, Startgeld, Fristen. Umgesetzt: „Welt anpassen“ (Kartengröße, Inseln, Wetter, Rohstoffe, Startkapital …), Fristen in den Einstellungen; Inhalte wie Piraten je Spielstand schaltbar (0.22.0) | S            |
| **Erfolge**                         | Liste mit Belohnungen (siehe Freischalten)                                                                                                                                                                                                                      | S            |

---

## Vorschlag für die Reihenfolge

1. ✅ **„Mehr als Geld“, Teil 1** (0.10.0–0.12.0): Baukosten in Waren, Ansehen-Stufen, neue Bau-Kette (Steinbruch, Zement). Macht vorhandene Ketten sofort wertvoller.
2. ✅ **Piraten und Sicherheit** (0.20.0): Gefahrenzonen auf der Karte, Sicherheitsteam, Küstenwachposten, Patrouillenboot. Konvoi und Versicherung fehlen noch.
3. ✅ **Verderb und Kühlkette** (0.22.0): Kühlhaus, Obst-Kette, Jahreszeiten.
4. ✅ **Entdeckung** (0.24.0, Baupläne 0.25.0): Kartennebel, Forschungsschiff, Wracks, Bergungsschiff, Baupläne.
5. ✅ **Kapitäne und Nachrüstungen** (0.26.0): Langfristige Bindung an einzelne Schiffe.
6. **Konkurrenz-Reedereien und Einwohner:** Die großen Systeme fürs Spätspiel. Einwohner sind seit 0.16.0 da, Konkurrenz fehlt noch.

Außer der Reihe dazugekommen: Gefahren auf See (Nebelbänke, Hurrikane, Havarien, 0.27.0), Eis im Winter (0.23.0), Fischerei Stufe 2 (0.21.0). 7. **Optional „Seemannsgarn“:** Erst wenn der realistische Kern rund ist.

**Offene Fragen:**

- ~~Sollen Piraten im normalen Spiel immer an sein oder als Schalter beim neuen Spiel?~~ Entschieden (0.20.0): im Endlosspiel an, abschaltbar in den Einstellungen je Spielstand.
- ~~Sollen neue Inhalte immer an sein?~~ Entschieden (0.22.0): Jeder neue Inhalt bekommt einen eigenen Schalter unter „Inhalte (dieses Spiel)“ in den Einstellungen.
- Wie weit soll das Militär gehen? Vorschlag oben: nur Schutz und Abwehr, keine eigenen Angriffe.
- Lieber viele kleine Ketten (Breite) oder wenige tiefe (lange Ketten mit vielen Stufen)?
