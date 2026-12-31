# öffi.at – Website

**Deutsch** · [English](#english)

[öffi.at](https://öffi.at) zeigt, was bei den Wiener Öffis gerade los ist: Störungen, Bauarbeiten, Aufzüge, Abfahrten, Linien und Verbindungen. Dazu kommen ein Archiv mit Statistik und Anzeigen zum Einbetten auf anderen Websites. Kostenlos, ohne Werbung, ohne Tracking.

Dieses Repository enthält die Website. Die Daten liefert die eigene Schnittstelle [`oeffi-at/api`](https://github.com/oeffi-at/api).

öffi.at ist ein unabhängiges Privatprojekt und steht weder mit den Wiener Linien noch mit den ÖBB in Verbindung.

## So funktioniert es

```mermaid
flowchart LR
  Q["Offene Daten<br>Wiener Linien, ÖBB, GeoSphere"] -->|"Import alle 5 Minuten"| A["oeffi-api<br>+ PostgreSQL"]
  Q -->|"Abfahrten und Verbindungen<br>direkt bei der Anfrage"| A
  A -->|"JSON unter /v1"| W["Website<br>(dieses Repository)"]
  W --> B["Browser"]
  W --> E["Eingebettete Anzeigen"]
  A --> B
```

1. **Daten holen:** `oeffi-api` liest die Quellen der Verkehrsbetriebe, bringt sie in ein gemeinsames Format und speichert den Verlauf jeder Meldung.
2. **Seite ausliefern:** Ein Node-Server liefert die Seiten dieser SvelteKit-App aus, auch die Vorschaubilder für geteilte Links.
3. **Aktuell halten:** Im Browser lädt die App neue Daten direkt von der Schnittstelle nach.
4. **Persönliches bleibt am Gerät:** Gemerkte Linien und Haltestellen stehen nur im Speicher des Browsers. Es gibt kein Konto und keine Cookies.

Karten, Schriften und Symbole kommen vom eigenen Server, nicht von Google oder einem CDN.

| Bereich | Ort im Code |
| --- | --- |
| Seiten einer Stadt (Störungen, Linien, Haltestellen, Verbindungen …) | `src/routes/[city=city]/` |
| Allgemeine Seiten (Hilfe, Einstellungen, Rechtstexte …) | `src/routes/(site)/` |
| Eingebettete Anzeigen | `src/routes/embed/` |
| Komponenten und Logik | `src/lib/` |
| Farben, Radius, Schrift ([Design-Tokens](docs/DESIGN_TOKENS.md)) | `design/tokens/` |
| Produktionsserver (Weiterleitungen, Wartungsmodus) | `server.js`, `server/` |

Technik: [SvelteKit](https://svelte.dev) mit Svelte 5, Tailwind CSS 4, MapLibre GL JS, TypeScript.

## Lokal starten

Voraussetzungen: Node.js 24 und [pnpm](https://pnpm.io).

```sh
pnpm install
PUBLIC_API_BASE=http://localhost:3000 pnpm dev
```

Die Website läuft dann auf `http://localhost:5173`. `PUBLIC_API_BASE` ist die Adresse der Schnittstelle ohne `/v1`. Sie wird beim Build fest eingebaut und steht auch in der Content-Security-Policy.

Dafür muss [`oeffi-at/api`](https://github.com/oeffi-at/api#lokal-starten) lokal laufen, mit `http://localhost:5173` in `ALLOWED_ORIGINS`. Die öffentliche Schnittstelle nimmt Browser-Anfragen nur von öffi.at an.

## Prüfen

```sh
pnpm test          # Unit-Tests
pnpm check         # Typprüfung
pnpm test:browser  # Browser-Tests gegen eine nachgestellte Schnittstelle
pnpm test:seo      # Titel, Adressen, Weiterleitungen und Sitemaps
pnpm test:storybook  # Bausteine in hell und dunkel, mit Prüfung auf Barrierefreiheit
```

`pnpm check` und `pnpm build` brauchen `PUBLIC_API_BASE`.

Ändert sich die Schnittstelle, kopiere `openapi/openapi.json` aus `oeffi-api`, führe `pnpm api:generate` aus und committe beide Dateien.

## Betrieb

Die Website läuft als Node-Anwendung, mit oder ohne Docker. Name, Ort und Kontakt für Impressum und Datenschutzerklärung kommen aus Umgebungsvariablen (`OPERATOR_NAME`, `OPERATOR_LOCATION`, `OPERATOR_EMAIL`). Anleitung: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Weitere Dokumentation

- [Mehrere Städte](docs/STAEDTE.md)
- [Stile der eingebetteten Anzeigen](docs/EMBED_STYLES.md)
- [Design-Tokens](docs/DESIGN_TOKENS.md)
- [Storybook: Bausteine ansehen und dokumentieren](docs/STORYBOOK.md)
- [Kartengrundlage](docs/BASEMAP.md)
- [News-Sitemap](docs/GOOGLE_NEWS.md)

## Mitmachen

Fehler und Ideen gern als [Issue](https://github.com/oeffi-at/web/issues). Sicherheitslücken bitte nicht öffentlich melden, sondern wie in [`SECURITY.md`](SECURITY.md) beschrieben.

Wer mit Claude Code arbeitet, aktiviert bitte einmal je Klon `git config core.hooksPath .githooks`. Der Hook hält Links auf Claude-Code-Sessions aus Commit-Nachrichten heraus.

## Lizenz

Copyright © 2026 Klaus Kirnbauer. Der Quellcode steht unter der [AGPL-3.0](LICENSE): Du darfst ihn nutzen, ändern und weitergeben. Betreibst du eine geänderte Fassung als Website, musst du deren Quellcode ebenfalls unter dieser Lizenz anbieten.

Name und Logo „öffi.at“ gehören nicht dazu. Schriften, Karten und Daten haben eigene Lizenzen, siehe [`NOTICE.md`](NOTICE.md).

---

# English

[öffi.at](https://öffi.at) shows what is happening on Vienna’s public transport right now: disruptions, construction works, lifts, departures, lines and journeys. It also offers an archive with statistics, and displays you can embed on other websites. Free, no ads, no tracking.

This repository contains the website. The data comes from the project’s own API, [`oeffi-at/api`](https://github.com/oeffi-at/api).

öffi.at is an independent private project and is not affiliated with Wiener Linien or ÖBB.

## How it works

1. **Fetch data:** `oeffi-api` reads the transport operators’ sources every five minutes, converts them to a common format and stores the history of each notice. Departures and journeys are fetched at the moment of the request.
2. **Serve pages:** A Node server delivers the pages of this SvelteKit app, including preview images for shared links.
3. **Stay up to date:** In the browser, the app loads new data directly from the API.
4. **Personal data stays on the device:** Saved lines and stops are kept in the browser’s storage only. There are no accounts and no cookies.

Maps, fonts and icons come from the project’s own server, not from Google or a CDN.

| Area | Location |
| --- | --- |
| City pages (disruptions, lines, stops, journeys …) | `src/routes/[city=city]/` |
| General pages (help, settings, legal …) | `src/routes/(site)/` |
| Embedded displays | `src/routes/embed/` |
| Components and logic | `src/lib/` |
| Colours, radius, font ([design tokens](docs/DESIGN_TOKENS.md)) | `design/tokens/` |
| Production server (redirects, maintenance mode) | `server.js`, `server/` |

Built with [SvelteKit](https://svelte.dev) and Svelte 5, Tailwind CSS 4, MapLibre GL JS and TypeScript. The documentation in `docs/` and most code comments are in German.

## Run locally

Requirements: Node.js 24 and [pnpm](https://pnpm.io).

```sh
pnpm install
PUBLIC_API_BASE=http://localhost:3000 pnpm dev
```

The website then runs on `http://localhost:5173`. `PUBLIC_API_BASE` is the address of the API without `/v1`. It is fixed at build time and is also part of the Content Security Policy.

You need [`oeffi-at/api`](https://github.com/oeffi-at/api#run-locally) running locally, with `http://localhost:5173` in `ALLOWED_ORIGINS`. The public API only accepts browser requests from öffi.at.

## Checks

```sh
pnpm test          # unit tests
pnpm check         # type check
pnpm test:browser  # browser tests against a mock API
pnpm test:seo      # titles, addresses, redirects and sitemaps
```

`pnpm check` and `pnpm build` need `PUBLIC_API_BASE`.

When the API changes, copy `openapi/openapi.json` from `oeffi-api`, run `pnpm api:generate` and commit both files.

## Deployment

The website runs as a Node application, with or without Docker. The name, location and contact shown in the legal pages come from environment variables (`OPERATOR_NAME`, `OPERATOR_LOCATION`, `OPERATOR_EMAIL`). Guide (German): [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Contributing

Bugs and ideas are welcome as [issues](https://github.com/oeffi-at/web/issues). Please do not report security vulnerabilities publicly; follow [`SECURITY.md`](SECURITY.md) instead.

If you work with Claude Code, please run `git config core.hooksPath .githooks` once per clone. The hook keeps links to Claude Code sessions out of commit messages.

## Licence

Copyright © 2026 Klaus Kirnbauer. The source code is licensed under the [AGPL-3.0](LICENSE): you may use, change and share it. If you run a modified version as a website, you must offer its source code under the same licence.

The name and logo “öffi.at” are not included. Fonts, maps and data have their own licences, see [`NOTICE.md`](NOTICE.md).
