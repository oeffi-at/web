# Selbstbetrieb

Die Website ist ein einzelner Node-Prozess ohne eigene Datenbank. Die Daten kommen von der Schnittstelle [`oeffi-at/api`](https://github.com/oeffi-at/api), die du selbst betreiben musst: Die öffentliche Schnittstelle nimmt Browser-Anfragen nur von öffi.at an.

## Einstellungen

| Variable | Wann | Inhalt |
| --- | --- | --- |
| `PUBLIC_API_BASE` | beim Bauen | Adresse der Schnittstelle ohne `/v1`. Steht danach fest im Build, auch in der Content-Security-Policy. |
| `OPERATOR_NAME` | im Betrieb, Pflicht | Name für Impressum und Datenschutzerklärung |
| `OPERATOR_LOCATION` | im Betrieb, Pflicht | Ort, zum Beispiel `Musterstadt, Österreich` |
| `OPERATOR_EMAIL` | im Betrieb, Pflicht | Kontaktadresse für Impressum, Datenschutzerklärung und „Problem melden“ |
| `PORT` | im Betrieb | Vorgabe 3000 |
| `MAINTENANCE_MODE`, `MAINTENANCE_MESSAGE` | im Betrieb | siehe [Wartungsmodus](#wartungsmodus) |

Fehlt eine Betreiberangabe, startet der Server nicht und nennt die Variable. Gelesen werden die Angaben im Betrieb, nicht beim Bauen; nach einer Änderung genügt ein Neustart. `pnpm dev` zeigt Beispielwerte. Den übrigen Text von Impressum und Datenschutzerklärung (`src/routes/(site)/(pages)/`) musst du für deinen eigenen Betrieb prüfen und anpassen.

Name und Logo „öffi.at“ gehören nicht zur Lizenz (siehe [`NOTICE.md`](../NOTICE.md)). Die Adressen der Website stehen in `src/lib/site/cities.ts` und `server/site.js`, die der Statusseite in `src/lib/statusPage.ts` und `server/status-page.js`.

## Ohne Docker

Voraussetzungen: Node.js 24 und pnpm.

```sh
pnpm install --frozen-lockfile
PUBLIC_API_BASE=https://api.example.org pnpm build
cp .env.example .env        # OPERATOR_* eintragen
node --env-file=.env server.js
```

Auf dem Server braucht es nur `build/`, `server/`, `server.js`, `package.json` und die Pakete aus `pnpm install --prod`. Der Release-Workflow (`.github/workflows/release.yml`) packt genau das in ein ZIP.

Tausche `build/` beim Aktualisieren nicht unter dem laufenden Prozess aus: Lege den neuen Stand daneben, benenne um und starte neu. Der Server kennt sonst nur die Dateien des alten Builds.

## Mit Docker

```sh
docker build --build-arg PUBLIC_API_BASE=https://api.example.org -t oeffi-web .
docker run -d --env-file .env -p 3000:3000 oeffi-web
```

`docker run --env-file` übernimmt Anführungszeichen und Kommentare hinter einem Wert mit. Schreibe die Werte dort ohne Anführungszeichen. Fertige Images werden nicht veröffentlicht.

## Hinter einem Proxy

Der Server spricht HTTP. TLS übernimmt ein vorgeschalteter Proxy, der den `Host`-Header weitergibt: Danach richten sich die Weiterleitungen zwischen den Adressen. HSTS setzt `server.js` selbst.

## Wartungsmodus

`MAINTENANCE_MODE=true` beantwortet jede Seite mit `503`, `Retry-After: 60` und einer eigenständigen Hinweisseite (`server/maintenance-page.js`). Assets bleiben erreichbar, `/status` leitet weiter auf die Statusseite. `MAINTENANCE_MESSAGE` ersetzt den Standardtext. Beides gilt nach einem Neustart, ohne neuen Build.

Ist nur die Schnittstelle nicht erreichbar, zeigt die Website von selbst einen Hinweis und versucht es alle 30 Sekunden erneut. Impressum und Datenschutzerklärung bleiben dabei erreichbar.

Einen eigenen Pfad für Health-Checks gibt es nicht. `/favicon.ico` antwortet auch im Wartungsmodus mit 200, eine normale Seite dann mit 503.

## Was server.js übernimmt

adapter-node liefert vorgerenderte Seiten aus, bevor `src/hooks.server.ts` greift. Was für jede Anfrage gelten muss, steht deshalb in `server.js`:

- Weiterleitungen zwischen den Adressen der App ([`docs/STAEDTE.md`](STAEDTE.md)) und von alten URLs (`?id=…`, `?archive=1`, `/karte`)
- Wartungsmodus
- Security-Header (`Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`)
- geordnetes Beenden bei `SIGTERM` und `SIGINT`

Die Content-Security-Policy setzt SvelteKit (`vite.config.ts`).

## Einbettungen (`/embed/`)

Die einbettbaren Anzeigen sind die einzige Ausnahme vom Framing-Verbot: `server.js` setzt dort kein `X-Frame-Options`, `src/hooks.server.ts` öffnet `frame-ancestors` und setzt `X-Robots-Tag: noindex`. Die Routen sind nie vorgerendert, weil `frame-ancestors` in einem `<meta>` wirkungslos ist. Gastseiten laden `static/embed.js`, das die Höhe des iframes an den Inhalt anpasst. Alle Optionen sind URL-Parameter, siehe `src/lib/embed/options.ts`.

## Share-Bilder (`/og/`)

`/og/stoerung/{id}.png` und `/og/haltestelle/{id}.png` entstehen beim Aufruf mit satori und resvg als WASM. Ein natives Binding müsste zur Zielmaschine passen, die WASM-Datei nicht.

Fertige Bilder liegen je Prozess im Speicher (LRU). Ein Render-Budget (`src/lib/server/og/budget.ts`) begrenzt die Last ohne Speicherung von IP-Adressen; ist es erschöpft, antworten die Endpunkte mit `503` und `Retry-After`. Das Budget (wie der LRU) gilt **je Node-Prozess**. Ändert sich das Layout, zähle `OG_DESIGN_VERSION` in `src/lib/ogImage.ts` hoch.

## Sitemaps

`/sitemap.xml` und `/sitemap-news.xml` entstehen beim Aufruf aus der Schnittstelle. Hintergrund: [`docs/GOOGLE_NEWS.md`](GOOGLE_NEWS.md).
