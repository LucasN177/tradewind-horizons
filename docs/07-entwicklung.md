# Entwicklung & Hosting

## Voraussetzungen

- Node.js ≥ 24 (empfohlen: Version aus `.nvmrc`)
- pnpm (Version steht in `package.json` unter `packageManager`)

## Befehle

| Befehl           | Zweck                                              |
| ---------------- | -------------------------------------------------- |
| `pnpm install`   | Abhängigkeiten installieren                        |
| `pnpm dev`       | Dev-Server (ohne Service Worker)                   |
| `pnpm build`     | Typecheck + Produktions-Build nach `dist/`         |
| `pnpm preview`   | Build lokal ausliefern (mit Service Worker)        |
| `pnpm lint`      | ESLint, inkl. Headless-Regeln für `src/core`       |
| `pnpm typecheck` | TypeScript-Prüfung                                 |
| `pnpm test`      | Vitest einmalig; `pnpm test:watch` im Watch-Modus  |
| `pnpm format`    | Prettier schreiben; `pnpm format:check` nur prüfen |

Den Pages-Build lokal testen (PowerShell):

```powershell
$env:BASE_PATH = '/tradewind-horizons/'; pnpm build; pnpm preview --base /tradewind-horizons/
```

Hinweis: In Git Bash wandelt MSYS Pfade in Umgebungsvariablen um (`/tradewind-horizons/` → `C:/Program Files/Git/...`). Dort `MSYS_NO_PATHCONV=1` voranstellen oder PowerShell nutzen.

## PWA testen

- Der Service Worker ist nur im Build aktiv (`pnpm build` + `pnpm preview` bzw. GitHub Pages), nicht in `pnpm dev`.
- Updates werden automatisch installiert (`registerType: 'autoUpdate'`). Sobald es Spielstände gibt, auf „Update verfügbar"-Hinweis umstellen, damit kein laufendes Spiel neu geladen wird.
- iPhone/iPad: Seite in Safari öffnen → Teilen → „Zum Home-Bildschirm". Erst dann läuft sie als installierte App (Anzeige „Installierte App" auf der Startseite).

## Hosting auf GitHub Pages

Für die Test- und Prototypphase ist GitHub Pages gut geeignet:

- **Vorteile:** kostenlos, HTTPS (Pflicht für Service Worker), automatisches Deployment bei Push auf `main`, auf echten Geräten installierbar.
- **Grenzen:**
  - App läuft unter `/<repo>/` → Vite-`base`, Manifest-`scope`/`start_url` und Service-Worker-Scope werden über `BASE_PATH` gesetzt (im Workflow automatisch).
  - Keine eigenen HTTP-Header (z. B. COOP/COEP für `SharedArrayBuffer`, eigene Cache-Header). Für M0–M2 nicht nötig.
  - Keine Vorschau-Deployments pro Pull Request.
  - Kein Server-seitiges Routing → App nutzt keine Pfad-Routen (später ggf. Hash-Routing).
  - Bei privaten Repos nur mit kostenpflichtigem GitHub-Plan; die Seite selbst ist immer öffentlich.
- **Wechsel später:** Cloudflare Pages oder Netlify, falls Header oder PR-Vorschauen gebraucht werden. Der Build bleibt gleich (`BASE_PATH=/`).

### Einrichtung (einmalig)

Im Repository unter **Settings → Pages → Build and deployment → Source** „GitHub Actions" auswählen. Danach deployt `.github/workflows/deploy-pages.yml` bei jedem Push auf `main`.

## CI

`.github/workflows/ci.yml` prüft bei Push und Pull Request: Lint, Format, Typecheck, Tests, Build.
