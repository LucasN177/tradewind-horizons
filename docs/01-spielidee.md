# Spielidee

## Elevator Pitch

*Tradewind Horizons* ist eine Wirtschafts- und Logistiksimulation: Der Spieler baut Häfen und Produktionsketten auf Inseln auf und verbindet sie über eine globale Flotte. Erfolg entsteht nicht durch reine Produktionsmenge, sondern durch gutes **Timing** – Lieferzeiten, Wetterfenster, Hafenkapazitäten und schwankende Weltmarktpreise.

**Inspiration** (nur als Genre-Referenz, keine Übernahme von Namen, Assets oder Inhalten):
- Aufbau- und Warenkreislauf-Spiele (Insel-/Hafenaufbau, Produktionsketten)
- Reederei-/Hafensimulationen (Flottenmanagement, Routen, Zeitdruck, Ereignisse)

## Zielgruppe & Plattform

- Spieler von Aufbau- und Wirtschaftssimulationen, die gerne optimieren
- Sessions von 5 Minuten (mobil, „kurz nach dem Rechten sehen") bis zu mehreren Stunden (Desktop)
- PWA für Desktop (Maus/Tastatur) und Tablet/Smartphone (Touch)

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

## Abgrenzung (bewusst *nicht* im Scope)

- Kein Kampf-/Militärsystem
- Kein detaillierter Städtebau auf Gebäudeebene in der ersten Version
- Keine Echtzeit-Physiksimulation von Schiffen; Bewegung ist simulationsgetrieben
