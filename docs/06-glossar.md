# Glossar

| Begriff                  | Bedeutung                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------- |
| **Tick**                 | Kleinster Simulationsschritt mit fester Spielzeit-Länge.                               |
| **Spielgeschwindigkeit** | Anzahl Ticks pro Realsekunde (Pause, 1x, 2x, 5x).                                      |
| **Catch-up**             | Nachsimulation der Zeit, in der die App geschlossen war.                               |
| **Command**              | Spieleraktion als Datenobjekt, die der Core validiert und im nächsten Tick anwendet.   |
| **Snapshot / Diff**      | Vom Core an die UI übertragener (Teil-)Zustand.                                        |
| **Headless Core**        | Simulationslogik ohne Abhängigkeit zu UI oder Rendering.                               |
| **Determinismus**        | Gleicher Startzustand + gleiche Commands ⇒ exakt gleiches Ergebnis.                    |
| **Seeded PRNG**          | Pseudozufallsgenerator mit Startwert, dessen Zustand im Spielstand liegt.              |
| **Produktionskette**     | Abfolge von Gebäuden, die Rohstoffe schrittweise zu Endprodukten verarbeiten.          |
| **Liegeplatz**           | Platz im Hafen, an dem ein Schiff be- oder entladen wird.                              |
| **Liegegeld**            | Kosten, die anfallen, wenn ein Schiff warten muss.                                     |
| **Wetterfenster**        | Zeitraum mit günstigen bzw. ungünstigen Bedingungen auf einer Route.                   |
| **Liefervertrag**        | Auftrag mit Ware, Menge, Ziel und Frist.                                               |
| **WorldView / PortView** | Globale Kartenansicht bzw. Detailansicht eines Hafens.                                 |
| **LOD**                  | Level of Detail – vereinfachte Darstellung bei großer Entfernung.                      |
| **Instancing**           | Rendern vieler gleicher Objekte mit einem Draw Call.                                   |
| **Draco / Meshopt**      | Kompressionsverfahren für 3D-Geometrie in `.glb`-Dateien.                              |
| **KTX2 / Basis**         | GPU-freundlich komprimiertes Texturformat, spart Grafikspeicher.                       |
| **PWA**                  | Progressive Web App – installierbare, offlinefähige Web-Anwendung.                     |
| **Eviction**             | Automatisches Löschen von Browser-Speicher durch das System.                           |
| **Küstenmotorschiff**    | Kleines Stahl-Frachtschiff für Küsten- und Inselverkehr; zweite Schiffsstufe.          |
| **Feeder**               | Kleineres Containerschiff, das Häfen mit großen Umschlagterminals verbindet.           |
| **Containerisierung**    | Umstieg auf genormte Container; beschleunigt die Abfertigung stark, braucht Terminals. |
