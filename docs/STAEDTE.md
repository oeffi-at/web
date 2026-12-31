# Städte

öffi.at ist eine App für mehrere Städte. Die Marke heißt überall „öffi.at“, die Stadt steht als erstes Pfadsegment in der Adresse (`öffi.at/wien/…`). Seit dem Umzug ist das die Vorgabe jedes Builds; `VITE_CITY_PATHS=false` baut als Rückweg die frühere Form (`wien.öffi.at/…`, Stadt als Subdomain).

## Wo was steht

| Was | Wo |
| --- | --- |
| Städte, Marke, Adressen, Schalter | `src/lib/site/cities.ts` |
| Pfade bauen und zerlegen | `src/lib/site/paths.ts` (`cityPath`, `sitePath`, `canonicalUrl`, `routePathname`) |
| Stadt der aktuellen Seite, Links und Stadttexte in Komponenten | `src/lib/site/current.ts` (`cityHref`, `siteHref`, `cityText`, `cityName`) |
| Abbildung alter Adressen auf die Stadt-Routen | `src/hooks.ts` (`reroute`), `src/params.ts` (Matcher `city`) |
| Dieselben Werte für `server.js` (läuft ohne `src/`) | `server/site.js`, Adressform des Builds in `build/site.json` |

Stadtbezogene Seiten liegen unter `src/routes/[city=city]/…`: Startseite, `linien`, `linie`, `haltestelle`, `stoerung`, `archiv`, `statistik`, `betreiber`, `abfahrtsmonitor`. Allgemeine Seiten (Hilfe, Neuerungen, Einstellungen, Feeds, Einbetten, Widgets, Rechtstexte) und die Einbettungen (`/embed/…`) haben keine Stadt im Pfad.

## Regeln für neuen Code

- Link auf eine stadtbezogene Seite: `cityHref('/linie/u6')`, in `load`-Funktionen `cityPath(params.city, '/linie/u6')`. Gemischte Listen (Navigation): `siteHref(path)`.
- Absolute Adressen (Canonical, Sitemap, geteilte Links): `canonicalUrl(path)`. Seitenname: `SITE.name`.
- Keine feste Adresse (`wien.öffi.at`) und kein fester Stadtname im Code. `test/site-guard.test.js` und `pnpm test:seo` schlagen sonst an.
- Vergleich mit dem Pfad der aktuellen Seite: `currentPath()` (ohne Stadt), nicht `page.url.pathname`.

## Prüfen

- `pnpm test:seo` vergleicht Titel, Beschreibungen, Canonicals, JSON-LD, interne Links, Weiterleitungen, Sitemaps und `robots.txt` mit dem festgehaltenen Stand (`scripts/fixtures/seo-snapshot.json`). Gewollte Änderungen mit `node scripts/seo-snapshot.mjs --write` übernehmen und im Diff prüfen.
- Derselbe Lauf meldet jede stadtbezogene Seite, jeden Link, jedes Canonical und jede Sitemap-Adresse ohne Stadt.

## Texte je Stadt

Texte, die eine Stadt oder ihren Verkehrsbetrieb im Wortlaut nennen, stehen im Block `city.<stadt>` von `src/lib/i18n/de-AT.ts` und `en.ts`. Allgemeine Texte nennen die Stadt über den Platzhalter `{{city}}` (`t('home.heading', { city: cityName() })`).

Eine neue Stadt liefert in beiden Sprachen (`test/city-texts.test.js` prüft die Vollständigkeit):

| Schlüssel | Verwendung | Wien |
| --- | --- | --- |
| `name` | Platzhalter `{{city}}` | Wien |
| `homeTitle` | Titel der Startseite | Aktuelle Störungen Wiener Linien |
| `homeMetaDescription` | Beschreibung der Startseite | Live-Störungen im Wiener Öffi-Netz … |
| `archiveMetaDescription` | Beschreibung des Archivs | Archiv vergangener Störungen im Wiener Öffi-Netz … |
| `statsMetaDescription` | Beschreibung der Statistik | Störungsstatistik für das Wiener Öffi-Netz … |
| `linesMetaTitle`, `linesMetaDescription`, `linesSubtitle` | Linienübersicht | Alle Linien der Wiener Linien in Wien … |
| `operatorsMetaTitle`, `operatorsMetaDescription` | Betreiberübersicht | Betreiber: Wiener Linien und ÖBB in Wien … |

### Noch an Wien oder die Wiener Linien gebunden

Diese Texte beschreiben die Datenquelle Wiener Linien oder Wiener Eigenheiten und bleiben bis zur zweiten Stadt, wie sie sind. Mit einer zweiten Stadt brauchen sie eine Fassung je Datenquelle:

- Hilfe (`support.*`): Datenherkunft, Abfahrten („laut Wiener Linien“), Glossar (Bim, RBL), FAQ „Ist öffi.at ein Angebot der Wiener Linien?“.
- Hinweise zur Echtzeit (`monitor.liveUnavailable`, `embed.liveUnavailable`), Bestätigung der Wiener Linien, `stats.stationHint`, `disruption.source`.
- Einbettungen: Stilnamen („Wiener Mix“), Texte der Seiten Einbetten und Widgets, Beispielhaltestelle Karlsplatz.
- Fußzeile (`footer.independent`), Kartenvermerk (`map.attribution`), Quellenvermerk der Share-Bilder (`src/lib/server/og/inputs.ts`).
- Rechtstexte: Lizenzen (Datenquellen), Datenschutz, Impressum.
- Die Schritte zur Google-Quellenauswahl nennen die Adresse `wien.öffi.at` und ändern sich mit dem Umzug. Der Seitenname im Titel ist schon „öffi.at“; die Stadt im Titel kommt mit dem Umzug dazu.

## Karte je Stadt

Kartendatei, Kartenbereich, Startausschnitt und Zoomgrenze stehen je Stadt unter `map` in `src/lib/site/cities.ts`. `RouteMap.svelte` nimmt die Werte der Stadt, in der die Seite steht (`currentCity()`); Einbettungen und allgemeine Seiten nehmen die Standardstadt. Wie die Kartendatei entsteht, steht in `docs/BASEMAP.md`. Eine österreichweite Grundkarte statt einer Datei je Stadt ist geplant, aber zurückgestellt.

## Einstellungen je Stadt

- Gemerkte Linien, Lieblingshaltestellen und Verlauf liegen im Browser unter `oeffi:<stadt>:…` (`src/lib/cityStorage.ts`). Sprache, Darstellung, Homescreen-Hinweis und Bestätigungen gelten für alle Städte.
- Die früheren Schlüssel ohne Stadt (`oeffi:meine-linien`, `oeffi:monitor:…`) übernimmt `migrateCityStorage` beim ersten Laden einmalig für Wien: erst schreiben, zurücklesen, dann den alten Schlüssel löschen.
- Sicherungen (Datei und Code) tragen ab Version 3 einen Abschnitt je Stadt (`cities.wien` bzw. `c.wien`). Dateien und Codes der Versionen 1 und 2 werden weiter gelesen und gelten für Wien. Die Formatkennung `wien.öffi.at/einstellungen` bleibt, damit alte Sicherungen lesbar sind.

## Umzug auf öffi.at/<stadt>

Wien lief bis Dezember 2026 unter `wien.öffi.at`. Was hier steht, gilt für Builds mit Stadt im Pfad (Vorgabe).

### Adressen

`server/site.js` (`hostRedirect`) entscheidet vor allem anderen, welche Adresse wohin weiterleitet:

| Anfrage | Antwort |
|---|---|
| `wien.öffi.at/linie/u6` (stadtbezogene Seite) | 301 auf `öffi.at/wien/linie/u6` |
| `wien.öffi.at/hilfe` (allgemeine Seite, Sitemaps, uralte Adressen wie `/?id=…`) | 301 auf `öffi.at/hilfe?von=wien` |
| `wien.öffi.at/embed/…`, `/embed.js`, `/_app/…`, `/umzug.html`, Downloads, Lizenztexte, Icons, `robots.txt` | bleibt unter der früheren Adresse |
| `www.öffi.at/…` | 301 auf `öffi.at/…` |
| `öffi.at/linie/u6`, `www.öffi.at/linie/u6` (frühere Adresse ohne Stadt) | 301 auf `öffi.at/wien/linie/u6` |
| `öffi.at/` | 302 auf `öffi.at/wien` (`src/routes/+server.ts`), später die zuletzt besuchte Stadt |

Der Zusatz `?von=wien` verhindert eine Endlosschleife: Vor dem Umzug leitete `öffi.at/hilfe` dauerhaft (301) auf `wien.öffi.at/hilfe`, und Browser merken sich eine 301 ohne Ablauf. Ginge es von dort auf genau `öffi.at/hilfe` zurück, drehte sich ein solcher Browser im Kreis. `öffi.at/hilfe?von=wien` kann sich kein Browser gemerkt haben. Die App nimmt den Zusatz nach dem Laden aus der Adresszeile (`withoutMoveMarker`), Canonicals nennen ihn nie. Stadtbezogene Seiten brauchen ihn nicht, weil ihr Ziel `öffi.at/wien/…` ohnehin eine neue Adresse ist. `test/host-redirect.test.js` spielt einen Browser mit gemerkten Weiterleitungen für alle Adressarten durch.

Alle Weiterleitungen zwischen den Adressen tragen `Cache-Control: public, max-age=86400` (`HOST_REDIRECT_MAX_AGE`). Browser behalten sie damit höchstens einen Tag, eine spätere Änderung kommt bei allen an.

Einbettungen bleiben unter der früheren Adresse, weil eine Weiterleitung bestehende iframes auf eine andere Herkunft schickte. `static/embed.js` nimmt Höhen von jeder Adresse an, von der es auf der Gastseite geladen wurde; alte und neue Einbettcodes laufen nebeneinander.

### Titel

Meldung, Haltestelle, Archiv, Statistik und Abfahrtsmonitor nennen die Stadt im Titel (`cityPageTitle` aus `#lib/site/current.js`, Formen in `src/lib/site/titles.ts`). Startseite, Linien und Betreiber nennen sie schon in ihrem Text.

### Umzug der gespeicherten Daten

Der Browser-Speicher hängt an der Adresse: Was unter `wien.öffi.at` gemerkt wurde, sieht `öffi.at` nicht.

1. `öffi.at` lädt beim ersten Besuch einmalig `wien.öffi.at/umzug.html` als unsichtbaren iframe (`src/lib/site/handoverClient.ts`). Beide Adressen sind dieselbe Site, der iframe sieht deshalb denselben Speicher wie ein direkter Besuch.
2. Die Seite (`server/umzug-page.js`, reines Server-HTML) schickt Linien, Haltestellen, Sprache, Darstellung, letzte Sicherung und den Homescreen-Vermerk per `postMessage` ausschließlich an die Hauptadresse. Ihre CSP erlaubt das Einbetten nur durch die Hauptadresse.
3. `öffi.at` prüft Herkunft und Absender der Nachricht, verwirft unbekannte Schlüssel und schreibt die Einträge (`src/lib/site/handover.ts`). Was unter der neuen Adresse schon gemerkt ist, bleibt.
4. Sind alle Einträge angekommen, bestätigt `öffi.at` das, und die Seite löscht ihre Fassung unter der früheren Adresse. Die Daten sind damit umgezogen, nicht kopiert; „Lokale Daten löschen“ unter der neuen Adresse lässt nichts zurück.
5. `öffi.at` lädt einmal neu und zeigt einen kurzen Hinweis. Der Vermerk `oeffi:umzug` verhindert eine Wiederholung.

Antwortet die frühere Adresse nicht (offline, Wartung), versucht es die nächste Sitzung wieder. Rückfall für Browser, in denen der iframe nichts lesen darf: `wien.öffi.at/umzug.html` direkt aufrufen, der Knopf dort nimmt die Einträge im Fragment mit.

Folge für einen Rückweg: Nach einem Zurückschalten liegen bereits umgezogene Daten unter `öffi.at`, nicht mehr unter `wien.öffi.at`. Ein Rückweg bräuchte dieselbe Übergabe in Gegenrichtung.

Prüfen lässt sich die Übergabe nur mit den echten Adressen. Lokal: `pnpm build`, `node server.js`, und im Browser-Test beide Adressen auf den lokalen Server leiten (Host-Header mitgeben).

Sobald `wien.öffi.at` nur noch weiterleitet und kaum noch Übergaben anfallen, können `handover*.ts`, `umzug-page.js` und `legacyOrigin` wieder entfallen.
