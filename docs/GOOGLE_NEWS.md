# Google News — Vorbereitung

Ziel (2026-08-17): technische Voraussetzungen für Google News schaffen. Dieses Dokument beschreibt, was umgesetzt wurde und
was außerhalb von Code liegt.

## Umgesetzt

- **`NewsArticle`-Structured-Data** (`schema.org`, JSON-LD) auf jeder
  Meldungs-Detailseite (`/stoerung/{slug}/`, `src/routes/[city=city]/stoerung/[id]/+page.svelte`):
  `headline`, `datePublished`/`dateModified` (`first_seen_at`/`last_changed_at`),
  `articleBody`, `articleSection` (Kategorie), `keywords` (betroffene Linien),
  `author` (der jeweilige Betreiber — Wiener Linien/ÖBB, da diese die
  eigentliche Meldung verfassen, nicht öffi.at), `publisher` (öffi.at
  mit Logo) und `image`: das eigens je Meldung erzeugte Share-Bild
  (`/og/stoerung/{id}.png`, 1200×630, Titel, Linien und Meldungstyp — keine
  generische Grafik), dasselbe wie `og:image`. Vorher bewusst ohne `image`,
  weil es keine zuverlässige Bildquelle je Meldung gab; mit den Share-Bildern
  gibt es sie.
- **Open-Graph-Article-Tags** (`og:type=article`, `article:published_time`,
  `article:modified_time`, `article:section`) auf denselben Seiten, über neue
  optionale Props auf `MetaTags.svelte` (`type`, `publishedTime`,
  `modifiedTime`, `section`). Alle anderen Seiten bleiben `og:type=website`.
- **News-Sitemap** (`sitemap-news.xml`, `google.com/schemas/sitemap-news/0.9`):
  `src/routes/sitemap-news.xml/+server.ts` — seit dem Umstieg auf
  `@sveltejs/adapter-node` (2026-08-27) eine dynamische Route statt eines
  `postbuild`-Skripts, siehe `docs/DEPLOYMENT.md`. Fragt `GET /v1/disruptions`
  bei jedem Request live gegen `oeffi-api` ab und listet nur Meldungen, deren
  `first_seen_at` höchstens 48 Stunden zurückliegt — Google akzeptiert im
  News-Sitemap ausschließlich Artikel aus diesem Zeitfenster. Bei fehlendem
  oder nicht erreichbarem Backend wird eine leere, aber valide Sitemap
  ausgeliefert statt ein Serverfehler (additives Feature, nicht kritisch für
  den Rest der Seite).
- **`robots.txt`**: zweite `Sitemap:`-Zeile für `sitemap-news.xml` ergänzt,
  damit Googlebot sie eigenständig findet (derselbe Mechanismus wie für die
  reguläre Sitemap).

## Nicht Teil dieser Aufgabe / außerhalb von Code

- **Google Publisher Center**: Domainaufnahme bei Google News ist ein
  manueller, externer Schritt (Google-Konto, Domainverifizierung,
  Publikationsprofil) — kann nicht per Code erledigt werden.
- **Deploy-Frequenz — erledigt (2026-08-27)**: ursprünglich war die Seite komplett
  statisch vorgerendert (`adapter-static`), es gab zur Laufzeit keinen Server, der
  `sitemap-news.xml` neu erzeugen konnte — ein periodischer Rebuild wäre nötig
  gewesen, um innerhalb des 48-Stunden-Fensters aktuell zu bleiben. Mit dem
  Umstieg auf `@sveltejs/adapter-node` ist `sitemap-news.xml` jetzt eine
  dynamische Route (siehe oben), die bei jedem Request aktuell ist — kein
  periodischer Rebuild mehr nötig.
- **Bildmaterial**: Für eine reichhaltigere Google-News-Darstellung (Bilder
  in der Artikelübersicht) bräuchte es eine zuverlässige Bildquelle pro
  Meldung — aktuell nicht vorhanden (siehe oben).


## Nutzeraktion: bevorzugte Quellen (geprüft am 27. September 2026)

Google dokumentiert für **Google Search** einen Deeplink zu
`https://www.google.com/preferences/source?q=<Website>` und ein JavaScript-Widget:
[offizielle Dokumentation](https://developers.google.com/search/docs/appearance/preferred-sources).
Dies ist keine von öffi.at kontrollierte Einstellung einer primären Google-News-Quelle.

Die Auffindbarkeit von `wien.öffi.at` im Auswahlwerkzeug konnte nicht bestätigt
werden. `/hilfe/google` verlinkt deshalb das allgemeine Auswahlwerkzeug mit einer
kurzen DE/EN-Anleitung. Kein Widget, kein Drittanbieter-Script, keine eigene
Erfolgsbestätigung. Einen vorausgefüllten Domain-Link erst nach bestätigter
Auffindbarkeit ergänzen.
