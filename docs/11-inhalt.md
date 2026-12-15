# Inhalt und Balancing (Stand Meilenstein 5)

Alle Werte stehen in `src/data`. Geld in Euro; ein Produktionszyklus dauert 2 Spielstunden (12 Zyklen pro Tag).

## Produktionsketten

| Kette      | Gebäude (Kosten · Unterhalt/Tag)                                                | Rezept je Zyklus                       |
| ---------- | ------------------------------------------------------------------------------- | -------------------------------------- |
| Brot       | Getreidefarm (1.500 · 20) → Mühle (2.500 · 35) → Bäckerei (3.000 · 35)          | → 2 Getreide · 2 → 1 Mehl · 1 → 2 Brot |
| Fisch      | Fischerei* (2.500 · 30) → Konservenfabrik (4.500 · 50)                          | → 3 Frischfisch · 3 → 2 Konserven      |
| Holz       | Forsthof* (2.000 · 25) → Sägewerk (4.000 · 45)                                  | → 3 Rundholz · 3 → 2 Bretter           |
| Stahl      | Eisenerzmine* (6.000 · 60) + Kohlemine* (5.500 · 55) → Stahlwerk (15.000 · 150) | → 3 Erz, → 3 Kohle · 3 + 3 → 3 Stahl   |
| Elektronik | Kupfermine* (8.000 · 80) + Stahl → Elektronikwerk (30.000 · 250)                | → 2 Kupfer · 2 Kupfer + 1 Stahl → 2    |

\* braucht ein passendes Vorkommen auf der Insel. Frischfisch ist Kühlware: nur das Kühlschiff transportiert ihn, sonst wird er vor Ort zu Konserven verarbeitet.

## Schiffe

| Stufe | Schiff                 | Preis  | Unterhalt/Tag | Ladung | Tempo (Einheiten/Tag) | Treibstoff/Tag | Besonderheit                          |
| ----- | ---------------------- | ------ | ------------- | ------ | --------------------- | -------------- | ------------------------------------- |
| 1     | Alter Holzkutter       | 4.000  | 50            | 40     | 250                   | 12             | Verschleißt schneller                 |
| 2     | Küstenmotorschiff      | 16.000 | 130           | 120    | 380                   | 40             | Stahlrumpf                            |
| 3     | Mehrzweckfrachter      | 45.000 | 300           | 300    | 420                   | 95             | Eigene Kräne: 120 Einheiten/h         |
| 4     | Kühlschiff             | 55.000 | 360           | 200    | 480                   | 110            | Kühlware, braucht Kaimauer            |
| 5     | Feeder-Containerschiff | 80.000 | 500           | 900    | 520                   | 220            | Nur Containerterminals (Hafenstufe 3) |

Häfen: Holzsteg → Kaimauer mit Mobilkran (6.000) → Stückgut-Terminal (20.000) → Containerterminal (60.000).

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
| Zwei Inseln         | 23 / 31 / 35                     | 55    |
| Holz für den Norden | 49 / 59 / 58                     | 75    |
| Containerzeitalter  | 101 / 134 / 111                  | 150   |

Stand 0.6.1 (längere Vertragsfristen). Bei 1× dauert ein Spieltag 72 s, Kapitel 1 also etwa eine halbe Stunde.

Im Archipel verdient der Brot-Bot in 60 Tagen rund 25.000 € und bleibt im Plus. Erkenntnisse aus dem Tuning:

- Der alte Starter verlor Geld, weil Brot in Ostkap im vollen Lager lag. Auto-Verkauf löst das; Kutter-Treibstoff und Verschleiß wurden gesenkt.
- Schwerindustrie trug sich anfangs nicht: Stahlwerk und Elektronikwerk laufen jetzt im 2-h-Takt mit höherer Ausbeute, der Feeder kostet 80.000 statt 120.000 €.
- Ziele, die schon zu Beginn erfüllt sind (Neuhaven hat eine Kaimauer, drei Inseln sind offen), wurden angehoben.
- Offen: Playtest mit echten Spielern, vor allem für Kapitel 3 und die späten Etappen des Archipels.
