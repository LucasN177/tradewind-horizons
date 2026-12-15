# Release, Playtest und Gerätemessung (Meilenstein 6)

## Versionen

- Die Versionsnummer steht in `package.json` und folgt den Meilensteinen: 0.6.0 = Meilenstein 6. Kleine Korrekturen dazwischen erhöhen die letzte Stelle (0.6.1).
- `vite.config.ts` liest sie beim Build als `__APP_VERSION__` ein, dazu den kurzen Commit-Hash als `__APP_BUILD__` (lokal „dev“). Beides steht unten im Hauptmenü.
- Die Änderungsliste ist [CHANGELOG.md](../CHANGELOG.md). Das Spiel liest dieselbe Datei und zeigt sie unter „Was ist neu“. Ein Test prüft, dass ihr oberster Eintrag zur Version in `package.json` passt.
- Nach einem Update öffnet sich „Neu in Version …“ einmal von selbst; gemerkt wird das in der Einstellung `lastSeenVersion`. Neue Spieler sehen es nicht, Spieler mit einem Spielstand von vor 0.6.0 schon.

### Ablauf einer neuen Version

1. Eintrag oben in `CHANGELOG.md` (`## 0.6.1 – JJJJ-MM-TT` und Stichpunkte in Spielersprache).
2. `version` in `package.json` anheben.
3. Prüfen: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build`.
4. Auf `main` pushen. Der Workflow `deploy-pages.yml` baut und veröffentlicht auf GitHub Pages.
5. Offene Spiele bekommen den Hinweis „Neue Version verfügbar“ und laden nach dem Speichern neu.

## Gerätemessung

Ziel: die Qualitätsstufen und Budgets aus [10-grafik.md](10-grafik.md#performance-budgets) auf echter Hardware bestätigen.

| Gerät                         | Warum                                       |
| ----------------------------- | ------------------------------------------- |
| Aktuelles iPhone (Safari)     | häufigstes Mobilgerät, Safari-eigenes WebGL |
| Mittelklasse-Android (Chrome) | typische „mittel“-Stufe                     |
| Älteres Tablet oder Handy     | prüft „niedrig“ und das Herunterstufen      |
| Laptop mit integrierter GPU   | Desktop-Untergrenze                         |

So messen:

1. Seite mit `?debug` öffnen (z. B. `https://<name>.github.io/tradewind-horizons/?debug`).
2. Endlosspiel „Smaragd-Archipel“ starten (größte Karte), 1× Geschwindigkeit.
3. Je 30 Sekunden: Weltansicht, Hafenansicht, Weltansicht bei Sturm. Fps, Draw Calls, Dreiecke und die angezeigte Stufe notieren.
4. Einstellungen → Grafik einmal auf jede feste Stufe stellen und wiederholen.
5. Nach 10 Minuten Spiel: Wird das Gerät warm? Wie viel Akku ging verloren?

Ergebnisse in die Tabelle in [10-grafik.md](10-grafik.md#performance-budgets) eintragen. Liegt ein Gerät auf „Automatisch“ dauerhaft unter 30 fps, die Startstufe in `src/render/quality.ts` (`detectQuality`) oder die Werte der Stufen anpassen.

## Playtest

Ziel: herausfinden, wo neue Spieler hängen bleiben und ob die Kampagne zu leicht oder zu schwer ist. Drei bis fünf Leute reichen für eine erste Runde.

**Vorbereitung:** Link zur Pages-Seite schicken, am besten auf dem Handy als App installieren lassen. Nichts erklären.

**Aufgaben** (in dieser Reihenfolge, je Person etwa 45 Minuten):

1. Kampagne, Kapitel 1 „Zwei Inseln“ spielen, bis gewonnen oder verloren.
2. Ein Endlosspiel starten und 15 Minuten frei spielen.
3. App schließen, nach einer Stunde wieder öffnen.

**Beobachten** (still mitschreiben):

- Wo zögert die Person länger als 20 Sekunden? Was sucht sie?
- Liest sie die Karte „Erste Schritte“? Folgt sie ihr?
- Versteht sie, warum Geld weggeht (Finanzen gefunden)?
- Wann wird der Ton leiser gestellt oder abgeschaltet?

**Fragen danach:**

1. Was war das Ziel des Spiels, in deinen Worten?
2. Was war verwirrend oder nervig?
3. In welchem Moment hat es am meisten Spaß gemacht?
4. Kapitel 1: zu leicht, passend oder zu schwer? Wie viele Spieltage hast du gebraucht?
5. Würdest du morgen weiterspielen? Warum (nicht)?

**Auswerten:** Häufige Stolpersteine zuerst angehen (Einführung, Texte, Bedienung), dann Balancing in `src/data` nachziehen und mit `pnpm vitest run src/data/balancing.test.ts` prüfen, dass jedes Kapitel gewinnbar bleibt.
