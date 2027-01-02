# Changelog

Versionen entsprechen den Release-Tags `vX.Y.Z`. Die Version in `package.json` setzt der Release-Workflow (`.github/workflows/release.yml`, „Run workflow“ mit `bump`), nicht dieser Eintrag. Die Texte für Besucher stehen in `src/lib/changelog.ts` (Seite „Neuerungen“).

## Unveröffentlicht

### Neuerungen

- Neue Karten zu diesem Release. Sie tragen vorläufig den 2.1.2027, beim Release in `src/lib/changelog.ts` auf den Tag der Veröffentlichung setzen.
- Alle Karten zu v2.7.0 tragen das Datum der Veröffentlichung (31.12.2026), die Karte zum Umzug steht zuerst. Nachgetragen: „Offener Quellcode“, „Linienfarben wie im Fahrplan“, „Linienfilter besser lesbar“.

### Karten folgen der Strecke

- Linien auf den Karten (Linienseite, Meldung, Haltestelle) folgen Gleis oder Straße statt gerader Verbindungen, auch der rote Abschnitt einer Störung. Ecken in den Streckendaten sind zu Kurven gerundet. Die Punkte der Haltestellen sitzen auf der Linie. Liegen die Linien an einem großen Umsteigeknoten weiter als 25 Meter auseinander, hat er von weitem einen Punkt und nah herangezoomt (ab Zoom 15) je Linie einen. Dann stehen an jedem dieser Punkte der Name und die Linien, die dort halten.
- Neu ist `/strecken.json?linie=…`: Der Server holt das Liniennetz der API (`/v1/map`) höchstens einmal je Stunde und gibt nur die gefragten Linien weiter, für Lücken bei Umleitungen dazu einmal alle Bim-Gleise oder Busstraßen (0,7 bis 35 KB statt 340 KB). Fällt die API aus, fragt er höchstens einmal je Minute erneut und nutzt das letzte Netz bis zu 24 Stunden weiter. Fehlen die Daten, bleiben die geraden Verbindungen.

### Neues Aussehen (Farben, Schrift, Rundungen, Schatten)

- Die Website übernimmt die Farben der App: warme Cremetöne statt Blaugrau, dunkel ein warmes Braunschwarz. Knöpfe, Links und die aktive Navigation sind fast schwarz, Links im Text unterstrichen. Rot steht nur noch für akute Störungen.
- Die Startseite zeigt im Kopf Himmel, Wiener Skyline und einen Flexity, im dunklen Aussehen bei Nacht. Die Navigation am Desktop schwebt als Pille, die Linie unter dem Seitenkopf entfällt.
- Die Startseite zeigt am Desktop (ab 1024 Pixel) links die Meldungen und rechts die gewählte Meldung, zuerst die oberste. Ein Klick wechselt rechts die Meldung und übernimmt ihre Adresse, Zurück, Neuladen und Öffnen in einem neuen Tab funktionieren wie bei einem normalen Link. Am Handy ändert sich nichts. Nach dem Klick auf eine Meldungsart beginnt die Liste wieder oben.
- Die Linienseite zeigt am Desktop (ab 1024 Pixel) links die Linie mit ihren Meldungen und rechts den Linienverlauf. Der Verlauf ist auf allen Breiten dieselbe senkrechte Liste mit Umsteigelinien und Abfahrten je Haltestelle, Linien mit mehr als 14 Haltestellen stehen am Desktop in zwei Spalten. Das ersetzt den waagrechten Netzplan, den man seitlich verschieben musste. Neu sind der Link „Alle Linien“ und der Hinweis, wenn es keine akute Störung gibt.
- Karten und Listen haben überall einen weichen Schatten statt eines Rahmens.
- Meldungsarten und der aktive Menüpunkt haben zart gefüllte Symbole, Aufzugsmeldungen ein eigenes Aufzug-Symbol statt zweier Pfeile, auch auf den Share-Bildern. Lucide ist auf 1.98.0 aktualisiert.
- Filter, Suchfelder und runde Knöpfe sind weiß mit weichem Schatten, Felder in Karten hellcreme. Akute Störungen liegen auf einem klaren hellen Rot.
- Abstände und Rundungen folgen dem Goldenen Schnitt (3, 5, 8, 13, 21, 34 Pixel). Innere Flächen sind um den Innenabstand weniger gerundet als die Karte, in der sie liegen.
- Karten mit weichem Schatten, Linien-Badges mit runderen Ecken, Seitentitel 26 und 33 statt 36 und 48 Pixel, Titel in Meldungslisten 16 statt 15 Pixel. Die Lichtinseln im Hintergrund entfallen.
- Farben gibt es nur noch einmal für Website und App (`design/tokens/color.*.json`), dazu neu Schatten. Der Grundradius `--radius` ist durch feste Stufen ersetzt.
- Fehlerseite, Farbe der Browserleiste und Einbettungen im Stil öffi.at folgen den neuen Farben.

### Intern (Werte für die Android-App)

- Die App bekommt eigene Farben, Textstile, Abstände und Radien in `design/tokens/app/`: warme Cremetöne, größere Rundungen, Schriftgrößen von 13 bis 33. `OeffiTokens.kt` ist daraus erzeugt. Die Website ändert sich nicht.

### Lesbarkeit (Schriftgrößen)

- Die kleinste Schrift auf den Seiten ist jetzt 12 statt 10 oder 11 Pixel: Hinweis auf Aufzugsausfälle, Übersetzungshinweis, Navigation auf sehr schmalen Handys, Achsen der Statistik, Markierung betroffener Haltestellen im Linienverlauf und Kopf- und Fußzeile der Einbettung im Stil öffi.at.

### Intern (Aufräumen im Design-System)

- 24 ungenutzte Bausteine von shadcn-svelte, `NoticeRow` und `DisruptionBodyDetail` entfernt, dazu die Pakete `layerchart` und `vaul-svelte`. Schriftgrößen haben nur noch benannte Stufen, neu ist `text-card-title` (15 px). Der Paketname in `OeffiTokens.kt` ist `at.oeffi.app.design`.

## v2.7.0 – 2026-12-31

Release mit `bump: minor`. Braucht `oeffi-at/api` v2.11.0.

### Abgewählte Linien im Filter

- Abgewählte Linien im Filter und im Archiv sind grau mit feinem Rand statt halb durchsichtig. Die Schrift erreicht jetzt mindestens 4,5:1 Kontrast (vorher 1,8:1), der Rand mindestens 3:1.

### Intern (Werte für die Android-App)

- `pnpm tokens` erzeugt zusätzlich `design/android/OeffiTokens.kt`: Farben für hell und dunkel mit den Rollen von Material 3, Linienfarben, Textstile, Abstände und Radien. Die Website ändert sich nicht. Storybook zeigt dazu Textstile, Abstände und die Sammelzeile.

### Intern (Storybook)

- `pnpm storybook` zeigt Farben, Schrift, Radien und fünf Bausteine (Linien-Badge, Button, Meldungskarte, Statusanzeige, Filter-Pillen) mit Regeln zur Verwendung. `pnpm test:storybook` prüft alle Beispiele in hell und dunkel mit axe. Nur für die Entwicklung, die Website ändert sich nicht. Anleitung in `docs/STORYBOOK.md`.

### Intern (Design-Tokens)

- Farben, Grundradius, Schrift und Linienfarben stehen in `design/tokens/*.json`. `pnpm tokens` erzeugt daraus `src/routes/tokens.css` und `src/lib/tokens.ts`; ein Test meldet veraltete Dateien. Keine sichtbare Änderung. Anleitung in `docs/DESIGN_TOKENS.md`.

### Neu (Betreiberangaben und Docker)

- Name, Ort und Kontaktadresse in Impressum, Datenschutzerklärung und „Problem melden“ kommen beim Aufruf aus `OPERATOR_NAME`, `OPERATOR_LOCATION` und `OPERATOR_EMAIL`. Fehlt eine Angabe, startet der gebaute Server nicht und nennt die Variable. Im Entwicklungsmodus stehen dort Beispielwerte.
- `Dockerfile` für den Selbstbetrieb, Anleitung mit und ohne Docker in `docs/DEPLOYMENT.md`.

### Neu (Repository öffentlich)

- Quellcode unter AGPL-3.0 (`LICENSE`, `NOTICE.md`), Meldeweg für Sicherheitslücken (`SECURITY.md`), README auf Deutsch und Englisch, Copyright-Header in den Quelldateien, Lizenzhinweis mit Link zum Quellcode in der Fußzeile. Seite „Lizenzen & Nutzung“ nennt die Lizenz und verlinkt die öffentlichen Repositories `oeffi-at/web` und `oeffi-at/api`. Lizenztexte von MapLibre, Noto Sans, Inter und den Karten-Symbolen liegen bei den Dateien.

### Geändert (Hilfe „andere Städte“)

- Hilfeartikel `/hilfe/andere-staedte`: Begründung aktualisiert: Verbünde haben Fahrpläne, aber noch keine Echtzeit und Störungen; Fahrpläne für ganz Österreich sind geplant.

### Geändert (Linienfarben)

- Linienfarben wie im GTFS-Fahrplan der Wiener Linien (`routes.txt`, `route_color`/`route_text_color`): U1 #e3000f, U2 #a862a4, U3 #ef7c00, U4 #319f49, U6 #9d6830, Straßenbahn #c00808, Bus #0a295d, Nachtbus #0a295d mit gelber Schrift (#ffed00). Badner Bahn unverändert (nicht im Feed). Gilt für Badges auf allen Seiten, in der Karte, in eingebetteten Anzeigen und in Vorschaubildern (Designversion `d2`). U2 (4,2:1), U3 (2,8:1) und U4 (3,4:1) bleiben mit weißer Schrift unter dem WCAG-Kontrast von 4,5:1; bewusst originalgetreu.

### Neu (Verbindungssuche: Abschluss)

- Verbindungssuche: Seite in der Sitemap, Neuerungen-Karte „Verbindungssuche“ (setzt `ROUTING_ENABLED` in der API voraus). Barrierefreiheit: Haltestellen-Links in den Verbindungen unterstrichen (axe `link-in-text-block`), Fokus bleibt nach der Auswahl eines Vorschlags oder des Standorts im Feld (auf „anderen Ort wählen“).

### Neu (Verbindungssuche: Adresse und Standort)

- Verbindungssuche (Plan F3): Start und Ziel auch als Straße, Adresse oder eigener Standort. Das Feld sucht ab 3 Zeichen über `GET /v1/places` (Haltestellen, Straßen, Adressen mit Symbol und Art), darunter nur Haltestellen; ist die Ortssuche aus oder gestört, sucht es weiter nur Haltestellen. Knopf „Mein Standort“ fragt den Standort nur auf Klick ab, rundet auf 4 Nachkommastellen (etwa 10 m) und schickt ihn als `from_lat`/`from_lon` bzw. `to_lat`/`to_lon`; bei Ablehnung, Zeitüberschreitung oder fehlender Unterstützung ein klarer Hinweis. Adressen stehen teilbar in der Adresse der Seite (`?von=48.2009,16.3609&von_name=…`), der eigene Standort nie. Koordinaten nennt die Liste mit dem gewählten Namen statt dem der Wiener Linien.

### Neu (Verbindungssuche)

- Verbindungssuche `/<stadt>/verbindung` (Plan F1, oeffi-api `GET /v1/journeys`): Haltestelle zu Haltestelle, Abfahrt jetzt / ab / Ankunft bis, Verbindungen als aufklappbare Karten mit Linien, Umstiegen, Fußwegen, Steigen, Zwischenhalten und Störungen je Teilstrecke; „Spätere Verbindungen“. Suche steht in der Adresse (`?von=&nach=&zeit=&ankunft=1`). Hinweise: keine ÖBB-Fernzüge, Daten der Wiener Linien. Solange `ROUTING_ENABLED` aus ist (503 `routing_disabled`), zeigt die Seite einen Hinweis. Menüpunkt „Route“ (Handy und Desktop, Beschriftung am Desktop erst ab `lg`, weil sechs Ziele sonst nicht passen). Noch nicht in Sitemap oder Prerender.
- Haltestellenseite: „Verbindung von hier / hierher“ öffnet die Suche mit der Haltestelle als Start oder Ziel (Plan F2).
- `openapi/openapi.json` und `schema.d.ts` auf den Stand von oeffi-api#117.

### Neu (Züge in eingebetteten Abfahrtstafeln)

- Einbett-Stile `bahnhof` und `flughafen`: ÖBB-Züge aus `GET /v1/stations/{id}/timetable?operator=oebb` (3 h, alle 5 min) in derselben Zeitfolge wie die Live-Abfahrten (`departureRowsWithTrains` in `rows.ts`), immer „laut Fahrplan“. Bahnhof: Zugnummer und bis zu drei „über“-Halte klein unter dem Ziel, Linienspalte breiter bei Linien über 4 Zeichen. Flughafen: Zugzeilen wechseln im Seitentakt zwischen Ziel/Hinweis und „ÜBER …“/Zugnummer; die Linienspalte wächst auf breiten Tafeln bis 5 Felder (ÖBB-Linien wie `REX62`). Zugnummer entfällt, wenn sie nur die Linie wiederholt. Solange Züge zu sehen sind, nennt die Fußzeile „Fahrplan: ÖBB-Personenverkehr AG“ (CC BY 4.0, Lizenzen-Seite ergänzt). Ohne Endpunkt (404) oder bei Fehler bleiben die Tafeln wie bisher. Vorschau mit Beispielzug.

Setzt `oeffi-at/api` mit `GET /v1/stations/{id}/timetable` voraus (oeffi-api#110, ADR-0055). Ohne diesen Endpunkt fehlen nur die neuen Blöcke, die Seite bleibt sonst unverändert.

„Mein öffi“: nur Frontend, keine API-Änderung.

### Neu

- Haltestellenseite: eigener Block „Züge“ unter den Abfahrten der Wiener Linien mit den geplanten ÖBB-Abfahrten (Uhrzeit, Linie, Zugnummer, Richtung, „über“-Halte, Gleis), gekennzeichnet als Fahrplan ohne Echtzeit. Wird alle 5 Minuten neu geladen; vergangene Abfahrten fallen laufend weg. Erscheint nur, wenn Züge kommen und der Filter „Alle“ oder „Zug“ gewählt ist.
- Haltestellenseite: Fällt die Echtzeit der Wiener Linien aus, stehen unter der Fehlermeldung die Abfahrten laut Fahrplan. Fehlt für den Tag ein Fahrplan (z. B. nach dem Fahrplanwechsel), steht das dort.
- Lizenzen: Soll-Fahrplan der ÖBB-Personenverkehr AG (CC BY 4.0) ergänzt, Fahrpläne bei den Wiener-Linien-Daten genannt. Neuerungen: zwei Karten.
- `openapi/openapi.json` und `schema.d.ts` auf den Stand von oeffi-api#110.
- „Mein öffi“: `/einstellungen` heißt in Menü, Fußzeile und Überschrift „Mein öffi“ und zeigt alle lokal gespeicherten Daten: Linien, Lieblingshaltestellen (jetzt einzeln entfernbar), Sprache und Darstellung (inkl. „wie das Gerät“), Verlauf, bestätigte Störungen, dazu „Alle Daten auf deinem Gerät löschen“ (#161)
- Sicherung Format v2 (`OEFFI2.…`, Datei `version: 2`): zusätzlich Sprache und Darstellung, Verlauf nur per Häkchen. Version 1 wird weiter gelesen und lässt Sprache, Darstellung und Verlauf unberührt. Neues Modul `src/lib/localProfile.ts` mit allen Schlüsseln (#161)
- Einlesen mit Vorschau und „Zusammenführen“/„Ersetzen“/„Abbrechen“ (#161)
- Link zum Übertragen: `/einstellungen#profil=OEFFI2.…`, nie mit Verlauf; das Fragment geht nicht an den Server und wird nach dem Öffnen per `replaceState` entfernt (#161)
- Speicher: Status von `navigator.storage.persisted()`, Knopf „Dauerhaft speichern“, `persist()` nach jeder Sicherung; neuer Schlüssel `oeffi:profile:lastBackup` für „Zuletzt gesichert“ (#161)
- Datenschutzerklärung (Stand 13.12.2026), Hilfeartikel „Meine Linien“ und Neuerungen angepasst (#161)
- Einbett-Stile `bahnhof` (Abfahrtstafel am Bahnhof) und `flughafen` (Fallblattanzeiger) für die Abfahrtsanzeige: eine Zeile je Abfahrt mit nur einer Uhrzeit (tatsächlich, ohne Echtzeit die Planzeit mit Kennzeichen, `departureRows` in `rows.ts`), feste dunkle Gestaltung, nur Abfahrten (Störungsanzeige fällt auf `oeffi` zurück). Flughafen mit Klappmodulen (`FlapCell`/`FlapText`, `flap.ts`) und Hinweiszeile. Konfigurator, Vorschau und `/widgets` kennen beide; Vorbilder und Abweichungen in `docs/EMBED_STYLES.md`. Keine API-Änderung nötig.

### Umzug auf öffi.at/wien

Die App für Wien zieht von `wien.öffi.at` auf `öffi.at/wien`, als Grundlage für weitere Städte unter `öffi.at/<stadt>`. Beschreibung: `docs/STAEDTE.md`. Die API braucht nur geänderte Konfiguration (`ALLOWED_ORIGINS`, `PUBLIC_SITE_URL`), keinen neuen Code.

- Städte-Verzeichnis `src/lib/site/cities.ts`; stadtbezogene Seiten liegen in den Routen unter `[city=city]/…`, Links entstehen über `cityPath`/`sitePath` (#166)
- Gespeicherte Einstellungen je Stadt (`oeffi:wien:…`, bestehende Einträge werden übernommen); Sicherungsformat 3 (`OEFFI3.…`) mit Abschnitt je Stadt, ältere Sicherungen werden weiter gelesen (#167)
- Karte: Kacheldatei, Ausschnitt und Zoomstufen je Stadt aus dem Städte-Verzeichnis (#168)
- Weiterleitungen (`hostRedirect` in `server/site.js`): `wien.öffi.at/<pfad>` mit einer 301 auf `öffi.at/wien/<pfad>`, allgemeine Seiten auf `öffi.at/<pfad>?von=wien`; `www.öffi.at` auf `öffi.at`; frühere Adressen ohne Stadt unter `öffi.at` auf `öffi.at/wien/…`; `öffi.at/` mit 302 auf `öffi.at/wien` (#169, #170)
- Der Zusatz `?von=wien` verhindert eine Endlosschleife in Browsern, die sich die bisherige dauerhafte Weiterleitung `öffi.at/<pfad>` auf `wien.öffi.at/<pfad>` gemerkt haben; die App entfernt ihn aus der Adresszeile. Weiterleitungen zwischen den Adressen tragen `Cache-Control: public, max-age=86400` (#170)
- Einbettungen bleiben unter `wien.öffi.at/embed/…` und `wien.öffi.at/embed.js` ohne Weiterleitung erreichbar; `embed.js` nimmt Höhenmeldungen von beiden Adressen an (#169)
- Im Browser gespeicherte Daten (Linien, Haltestellen, Sprache, Darstellung) ziehen beim ersten Besuch über `wien.öffi.at/umzug.html` (unsichtbarer iframe, `postMessage` nur an die Hauptadresse) mit und werden dort nach Bestätigung gelöscht; einmaliger Hinweis für Besucher (#169)
- Seitentitel mit Stadt für Meldung, Haltestelle, Abfahrtsmonitor, Archiv und Statistik (`cityTitle`) (#169)
- Schalter `VITE_CITY_PATHS`: Stadt im Pfad ist die Vorgabe, `false` baut die frühere Adressform. `pnpm build` schreibt die Adressform nach `build/site.json`, `server.js` liest sie von dort (#169, #170)
- `pnpm test:seo` prüft den Stand in der neuen Adressform samt Weiterleitungen (#170)
- Hilfeartikel „Warum gibt es öffi.at nur für Wien?“ (`/hilfe/andere-staedte`, Deutsch und Englisch), in der Fußzeile als „Andere Städte“ verlinkt: nur offen lizenzierte Daten (#170)
- Neuerungen: Karte „öffi.at ist umgezogen“.

## v2.6.0 – 2026-12-11

Release mit `bump: minor`. Setzt `oeffi-at/api` v2.9.0 voraus (neue Pfade `/v1/stations…` und `/v1/lines/{line}/route`, `/v1/overview`, `incident`, `is_campaign`); mit älterer API gehen Haltestellen und Linienverläufe nicht.

### Neu

- Startseite serverseitig gerendert: die Meldungen stehen im HTML. Der Server holt `GET /v1/overview` (10 s im Prozess, danach `If-None-Match`, bei API-Ausfall bis 30 min der letzte Stand), ohne den Endpunkt wie bisher Laden im Browser. Dynamische Antworten mit Brotli/gzip komprimiert (`hooks.server.ts`) (#156)
- Live-Abgleich von Startseite, Suche und Störungs-iframe über `/v1/overview` mit ETag: bei gleichem Stand 304 ohne Body; bei 429 kein Rückfall auf die seitenweise Liste (#157)
- Vorfallseite (oeffi-api ADR-0047): `/stoerung/[id]` zeigt alle Meldungen eines Vorfalls mit vollem Text; Liste, Startseite, Linienseite und Archiv führen einen Vorfall als einen Eintrag mit allen Linien (#154)
- Folgehinweise: ein Hinweis, dessen `stop_notice.group` auf einen eigenständigen Hinweis zeigt, steht eingeklappt bei diesem unter „Akut“ (#154)
- Aktionen (`is_campaign`, oeffi-api ADR-0050) einmal je Text als eigene Zeile auf der Startseite statt unter den Haltestellenhinweisen (#157)
- Betreiberseiten `/betreiber` und `/betreiber/[slug]` mit aktiven Meldungen, Linien und Statistik der letzten 30 Tage; Kachel „Betreiber“ auf der Linienseite (#157)
- „Meine Linien“ (Stern auf der Linienseite, nur `localStorage`) oben auf der Startseite; `/einstellungen` mit Export/Import als Datei oder Code `OEFFI1.…`; Hilfeartikel „Meine Linien“ (#157)
- Begriffe: „Meldung“ als Oberbegriff, „Störung“ nur akut; „gleichlautend bestätigt bis“. Seitentitel, H1, Navigation, Archiv-, Statistik- und Embed-Titel bleiben „Störungen“ (SEO) (#157)
- Kontraste: `--destructive` `#C40A2D`, `--success` `#08804A`, Links im Fließtext unterstrichen, Embeds mit `main`. Linien-Badges bleiben bewusst weiß (axe meldet U3/U4) (#157)
- API-Pfade: `/v1/stations…` und `/v1/lines/{line}/route` statt `/v1/monitor/…` (oeffi-api ADR-0054) (#157)
- Badner Bahn: Meldungen mit Linie `LB` verlinken direkt auf `/linie/wlb` (#154)

### Sicherheit

- HSTS in `server.js`, CI nur mit Leserechten (#155); HSTS gilt auch für Weiterleitungen und die Wartungsseite, also auch für öffi.at selbst (#159)

### Geändert

- `/sitemap.xml` und `/sitemap-news.xml` mit Brotli/gzip komprimiert (#159)
- Startseite: schlägt `/v1/overview` fehl, fragt der Server 10 s lang nicht erneut, auch wenn ein alter Stand bereitliegt; bei hängender API wartete sonst jeder Aufruf bis zum 4-s-Timeout (#159)

## v2.5.7 – 2026-12-04

Release mit `bump: patch`. Läuft mit `oeffi-at/api` ab v2.8.6.

### Neu

- Schneeflocke immer neben der nächsten Abfahrt, wenn genau dieses Fahrzeug klimatisiert ist; auch in den Embed-Stilen (#149)
- `/status` leitet mit 307 auf `status.öffi.at` weiter, Links zeigen direkt dorthin, Versionen in der Fußzeile (#150)
- Geplante und laufende Wartungen von status.öffi.at (RSS-Feed, über `/statusseite.json`) oben auf jeder Seite (#152)

### Intern

- Release-Workflow ohne `expected_api_version`, API-Basis fest `https://api-next.öffi.at` (#151)
- dompurify 3.5.0 (#153)

## v2.5.6 – 2026-11-26

Release mit `bump: patch` und `expected_api_version: 2.8.6`. Die Haltestellen in Baden bei Wien findet die Suche erst mit `oeffi-at/api` v2.8.6; die Liniensuche funktioniert auch mit älterer API.

### Neu

- Liniensuche toleranter (#147, `src/lib/lineSearch.ts`): Klarnamen für die Badner Bahn (Kürzel `WLB`, früher auch `LB`/`BB`): „Badner Bahn“, „Badener Bahn“, „Baden“, „Wiener Lokalbahnen“, „Lokalbahn“ (ab drei Zeichen); in der Trefferliste steht „Badner Bahn“ neben dem Kürzel. Groß-/Kleinschreibung, Leer-/Satzzeichen und Umlaut-Schreibweisen zählen nicht. Linien schon ab einem Zeichen (nur Namensanfang), damit D oder 2 auffindbar sind; Haltestellen und Meldungen weiter ab zwei Zeichen. Rang: exakt, Anfang, enthält, Klarname
- Neuerungen: Karte „Treffsicherere Suche“

## v2.5.5 – 2026-11-26

Release mit `bump: patch` und `expected_api_version: 2.8.5`. Setzt `oeffi-at/api` v2.8.5 voraus (Badner Bahn als `WLB`, Steige ohne Abfahrtsliste); mit älterer API fehlen nur die Badner-Bahn-Abfahrten weiterhin.

### Neu

- Haltestelle: Ein Steig ohne Abfahrt, zu dessen Linie es eine Meldung genau für diese Haltestelle gibt (z. B. Bahnsteigsperre an der U6 Neue Donau), steht sichtbar in der Abfahrtsliste und verlinkt die Meldung, statt in der eingeklappten Zeile „ohne Abfahrten“ mit „keine Live-Daten“ zu verschwinden (#144)
- Badner Bahn: Die Wiener Linien führen sie in ihren Daten mal unter dem Kürzel `LB`, mal unter `WLB`. Seit API v2.8.5 heißt sie überall `WLB`; das Frontend ordnet alle Schreibweisen (`WLB`, `LB`, `BB`) und den Mode `badner_bahn` als Überlandstraßenbahn der Bim zu (Filter, Zähler, Sortierung; bisher „Bahn“), färbt `LB` bis zum Monitor-Import wie `WLB` ein und leitet die alte Linienseite `/linie/lb` dauerhaft (308) auf `/linie/wlb` um (#145, Einordnung als Bim #146)

## v2.5.4 – 2026-11-21

- Haltestellenhinweise ohne Meldung stehen nur noch unter „Akut“, wenn sie frisch (höchstens 12 Stunden alt) und kurz (höchstens 12 Stunden geplant) sind; nächtliche Bauarbeiten-Hinweise bleiben immer Hinweise. Als Beginn zählt der spätere von `start_time` und `first_seen_at` (#143)
- Bei gewählter Meldungsart gehen Hinweise nicht mehr verloren: Hinweise ohne geladene Meldung stehen im Abschnitt ihrer eigenen Art, Hinweise zu Baustellen hängen wieder eingeklappt an ihr (#143)

## v2.5.3 – 2026-11-21

- Haltestellenhinweise ohne zugehörige Meldung (`stop_notice.group` ist die eigene id) zählen auf Startseite und Linienseite als Störung und stehen unter „Akut“; Hinweise mit Meldung zeigen auf der Detailseite „Haltestellenhinweis“ statt „Akute Störung“ (#142)

## v2.5.2 – 2026-11-21

- Störungsseite: Alte Adressen (Legacy-ID, zusammengelegte Phasen) leiten mit 308 auf die gültige Meldung weiter, statt sie unter der alten Adresse anzuzeigen (#141)

## v2.5.1 – 2026-11-20

- Haltestellenseite: Zeile „N Haltestellenhinweise gehören dazu“ entfernt, die Hinweise waren dort nicht zu sehen (#140)
- Release-Workflow: vertauschte Eingaben (`bump` und `expected_api_version`) werden früh abgefangen (#139)

## v2.5.0 – 2026-11-20

Release mit `bump: minor` und `expected_api_version: 2.8.0`. Setzt `oeffi-at/api` v2.8.0 voraus (Felder `elevator_notice`, `relation`, `is_stop_notice`, `repeat_count`); mit älterer API fällt die Darstellung auf das bisherige Verhalten zurück.

### Neu

- Startseite Variante C: Live-Stand, Akut-Fläche, Zähler je Verkehrsmittel, Haltestellenhinweise als Zeile je Haltestelle (#136, #130)
- Störungsdetailseite: Meldung als Card, Verlauf als Timeline, zugehörige Meldungen im Accordion, kompakter KI-Hinweis (#136)
- Haltestellenseite mit Bereichen Abfahrten und Störungen (Tabs am Handy, `#stoerungen`), Linienseite im selben Stil (#135)
- Schwebende, wischbare Bottom-Nav am Handy (#136)
- Aufzüge: Pill „Wartung“ / „Außer Betrieb“, „Betrifft mich noch“ nur bei akuten Störungen und Aufzugsstörungen (#132)
- Homescreen: Web-App-Manifest, Browserleistenfarbe, dezenter Hinweis am Handy, Hilfeartikel `/hilfe/homescreen`, überarbeitete `/hilfe/google` (#134)
- Hinweisseite eines Haltestellenhinweises zeigt die Details der zugehörigen Meldung (#130)

### Behoben

- Zeilenumbrüche in Störungstexten ohne HTML bleiben erhalten (#129)
- Lighthouse: Kontrast der Filterzähler, unterstrichene Footer-Links, Logo mit Abmessungen, kein Layout Shift durch den Footer (#133)
- Kartenseite: MapLibre-Worker passend zu MapLibre 6.19 (#131, behebt #111)
- `/status` zeigt nur noch die laufenden Versionen von App und API; der Hinweis „gegen API vX getestet, es läuft aber vY“ entfällt (Abweichung nur noch in der Konsole)

### Wartung

- Abhängigkeiten aktualisiert (#131)

