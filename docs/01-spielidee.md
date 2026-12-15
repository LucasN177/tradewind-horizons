# Spielidee

## Elevator Pitch

_Tradewind Horizons_ ist eine Wirtschafts- und Logistiksimulation: Der Spieler baut Häfen und Produktionsketten auf Inseln auf und verbindet sie über eine globale Flotte. Erfolg entsteht nicht durch reine Produktionsmenge, sondern durch gutes **Timing** – Lieferzeiten, Wetterfenster, Hafenkapazitäten und schwankende Weltmarktpreise.

**Inspiration** (nur als Genre-Referenz, keine Übernahme von Namen, Assets oder Inhalten):

- Aufbau- und Warenkreislauf-Spiele (Insel-/Hafenaufbau, Produktionsketten)
- Reederei-/Hafensimulationen (Flottenmanagement, Routen, Zeitdruck, Ereignisse)

## Alleinstellungsmerkmal: Timing als Kernmechanik

Die Mischung aus Aufbau- und Reedereisimulation ist der Rahmen, aber noch keine eigene Idee. Der Kern, auf den alle Systeme ausgerichtet werden:

> **Gute Spieler gewinnen durch Timing, nicht durch Masse.**

- Lieferverträge mit Fristen erzeugen Zeitdruck.
- Wetterfenster entscheiden, ob eine Route jetzt oder später gefahren wird.
- Volle Häfen und Warteschlangen machen Abfahrts- und Ankunftszeiten zur Planungsaufgabe.
- Marktpreise schwanken, sodass der richtige Verkaufszeitpunkt zählt.

Jedes neue Feature wird daran gemessen, ob es interessante Timing-Entscheidungen erzeugt.

## Zielgruppe & Plattform

- Spieler von Aufbau- und Wirtschaftssimulationen, die gerne optimieren
- Sessions von 5 Minuten (mobil, „kurz nach dem Rechten sehen") bis zu mehreren Stunden (Desktop)
- PWA für Desktop (Maus/Tastatur) und Tablet/Smartphone (Touch)

## Session-Design

| Session                 | Gerät          | Typische Aktionen                                                                                                                        |
| ----------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Kurz (≈ 5 Min.)**     | Smartphone     | „Während du weg warst"-Zusammenfassung lesen, Verträge annehmen/ablehnen, auf Ereignisse reagieren, eine Route anpassen, Schiff umleiten |
| **Mittel (15–30 Min.)** | Tablet         | Neue Route aufbauen, Hafen ausbauen, Produktionskette erweitern                                                                          |
| **Lang (1 h+)**         | Desktop/Tablet | Neue Insel erschließen, Netzwerk umplanen, Markt gezielt bedienen                                                                        |

Folgen für das Design:

- Die wichtigsten Kurz-Aktionen müssen mit wenigen Taps und einhändig erreichbar sein.
- Ein zentraler Posteingang bzw. eine Aufgabenliste (Verträge, Ereignisse, Warnungen) ist der Einstiegspunkt jeder Session.
- Nichts Wichtiges darf nur in der 3D-Ansicht sichtbar sein; das HUD muss allein bedienbar bleiben.

## Spielziel & Scheitern

Noch offen (siehe [04-bewertung.md](04-bewertung.md#offene-entscheidungen)). Grundsatz: Ohne echten Druck wird eine Wirtschaftssimulation beliebig. Mögliche Druckmittel:

- Bankrott bei dauerhaft negativem Kontostand
- Vertragsstrafen und Ruf-Verlust bei Verspätungen (schlechterer Ruf = schlechtere Verträge)
- Szenarien mit Zielen und Zeitlimit

## Kern-Gameplay-Loop

```
Produzieren ──▶ Lagern ──▶ Verladen ──▶ Transportieren ──▶ Verkaufen / Weiterverarbeiten
     ▲                                                              │
     └──────────── Gewinn reinvestieren (Gebäude, Schiffe, Häfen) ◀─┘
```

1. **Produzieren:** Rohstoffe auf Inseln abbauen, in Produktionsketten weiterverarbeiten.
2. **Lagern:** Lagerhäuser puffern Produktion und Nachfrage; begrenzte Kapazität.
3. **Verladen:** Hafenkapazität (Liegeplätze, Kräne) bestimmt, wie schnell Schiffe abgefertigt werden.
4. **Transportieren:** Schiffe fahren Routen; Fahrzeit hängt von Schiffstyp, Wetter und Route ab.
5. **Verkaufen:** Waren auf dem Weltmarkt oder an Inseln/Städte mit Bedarf verkaufen; Preise schwanken.
6. **Reinvestieren:** Neue Gebäude, Schiffe, Upgrades, neue Inseln/Häfen erschließen.

## Spielsysteme

### Wirtschaft & Produktion

- Rohstoffe → Zwischenprodukte → Endprodukte (Ketten mit 2–4 Stufen)
- Produktionsgebäude mit Taktzeit, Input/Output und Unterhalt
- Bevölkerung/Arbeitskräfte als begrenzende Ressource (optional, siehe Roadmap)

### Häfen

- Liegeplätze, Kräne, Lagerfläche als ausbaubare Kapazitäten
- Warteschlangen bei Überlastung → Liegegeld und Verzögerungen
- Hafengebühren als Einnahmequelle für eigene Häfen

### Flotte & Routen

- Schiffstypen mit Unterschieden in Kapazität, Geschwindigkeit, Verbrauch, Unterhalt, Ladungsarten
- Routen mit mehreren Stopps, Lade-/Entladeregeln je Stopp
- Treibstoff- bzw. Betriebskosten pro Strecke

### Zeit & Wetter

- Weltzeit mit einstellbarer Geschwindigkeit (Pause, 1x, 2x, 5x)
- Wetterfenster (Stürme, Flauten, saisonale Muster) beeinflussen Routen und Fahrzeiten
- Lieferverträge mit Fristen: pünktlich = Bonus, verspätet = Strafe

### Weltmarkt

- Dynamische Preise je Ware und Region aus Angebot/Nachfrage
- Ereignisse (Engpässe, Booms, Krisen) verschieben Preise temporär

### Ereignisse

- Zufällige und geplante Ereignisse (Havarie, Streik, Großauftrag, Sturmwarnung) mit Entscheidungen

## Darstellung & Atmosphäre

- Zoombare Weltkarte: von der globalen Übersicht bis in einen einzelnen Hafen
- Stilisierter Low-Poly-Look (Schiffe, Kräne, Lagerhäuser, Inseln)
- Lebendiges Wasser und Wetter als Stimmungsträger; Lesbarkeit hat Vorrang vor Realismus

## Spielmodi

- **Singleplayer** (Fokus) mit Offline-Fortschritt
- **Multiplayer** (später): asynchron (gemeinsamer Markt, Handel zwischen Spielern) als realistischster erster Schritt

## Abgrenzung (bewusst _nicht_ im Scope)

- Kein Kampf-/Militärsystem
- Kein detaillierter Städtebau auf Gebäudeebene in der ersten Version
- Keine Echtzeit-Physiksimulation von Schiffen; Bewegung ist simulationsgetrieben
