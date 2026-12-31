# Karte — selbstgehostete PMTiles-Basemap

Ausgangslage (2026-08-20): die `/karte`-Seite zeigte bisher keinerlei
Kartenkontext (keine Straßennamen, keine Orientierung — siehe
die frühere `DisruptionMap.svelte` (Kommentar "Keine externe
Basemap")). Statt externer Kartenkacheln (verboten durch die CSP-Hardening,
`vite.config.ts`'s `connect-src`) wird eine **selbstgehostete Vector-Basemap
im PMTiles-Format** eingebunden: eine einzelne, same-origin ausgelieferte
Datei (`static/basemap/vienna.pmtiles`, ~82 MB, committed), kein separater
Tile-Server-Prozess zur Laufzeit.

## Was umgesetzt ist

- `src/lib/components/RouteMap.svelte` (Style-Aufbau: `src/lib/mapStyle.ts`) registriert das
  `pmtiles`-Protokoll bei MapLibre, bindet die Vector-Source
  `pmtiles:///basemap/vienna.pmtiles` ein und rendert sie mit
  `@protomaps/basemaps`' fertigen Light-/Dark-Style-Layern (passend zum
  bestehenden Theme-Toggle) unterhalb des eigenen Liniennetzes.
- `static/basemap/vienna.pmtiles` — echte, generierte und verifizierte
  PMTiles-Datei (gültiger `PMTiles`-Magic-Header, 82 MB), Zuschnitt exakt auf
  dieselbe Großraum-Wien-Bounding-Box wie `oeffi-api`'s `map-repository.ts`
  (`VIENNA_BBOX`: `lon 15.9–16.9, lat 47.9–48.5`).
- `static/basemap/fonts/` und `static/basemap/sprites/` — die Glyph- und
  Sprite-Assets von `protomaps.github.io/basemaps-assets`, ebenfalls
  selbstgehostet und committet (zusammen ~900 KB): drei Fontstacks
  (`Noto Sans Regular`/`Medium`/`Italic`) mit den Unicode-Bereichen `0-255`,
  `256-511` und `8192-8447`, sowie Light-/Dark-Sprites inkl. `@2x`.

  **Diese Dateien sind nicht optional.** `basemaps.layers(..., { lang: 'de' })`
  erzeugt `symbol`-Layer mit `text-field`; MapLibre akzeptiert einen Style mit
  solchen Layern nur, wenn `glyphs` gesetzt ist (analog `sprite` für
  `icon-image`). Fehlt das, verwirft MapLibre den **kompletten** Style beim
  Laden, `map.on('load')` feuert nie, und die Karte bleibt komplett leer —
  auch das eigene Liniennetz und die Haltestellen, obwohl die mit den Glyphs
  nichts zu tun haben. Genau dieser Fehler zeigte sich als
  durchgehend graue Karte.

- **Zoom-/Schwenkgrenze:** `RouteMap.svelte` setzt `maxBounds` und `minZoom`
  aus dem Städte-Verzeichnis (`map.bounds`, `map.minZoom` in
  `src/lib/site/cities.ts`; für Wien die BBox oben, leicht gepolstert, und 9); MapLibre begrenzt dadurch auch das Herauszoomen auf den Bereich
  mit Kartenmaterial. Der PMTiles-Header (`minzoom 0`, `maxzoom 15`) nennt eine
  größere BBox (ca. lon 9.5–17.2, lat 46.4–49.0) als die dokumentierte
  Generierung — bewusst gilt die konservative Doku-BBox. Über Zoom 15 wird
  überzoomt.

- Fehlt dagegen nur `vienna.pmtiles` (z. B. nach einem Neu-Clone ohne die
  große Datei), rendert MapLibre lediglich die Basemap-Ebene leer — das
  Liniennetz, die Störungs-Hervorhebung und die Haltestellen funktionieren
  unverändert weiter.

### Neu-Erzeugung der Glyphs/Sprites

```bash
for font in "Noto Sans Regular" "Noto Sans Medium" "Noto Sans Italic"; do
  enc=$(printf '%s' "$font" | sed 's/ /%20/g')
  mkdir -p "static/basemap/fonts/$font"
  for range in 0-255 256-511 8192-8447; do
    curl -f -o "static/basemap/fonts/$font/$range.pbf" \
      "https://protomaps.github.io/basemaps-assets/fonts/$enc/$range.pbf"
  done
done
mkdir -p static/basemap/sprites
for f in light dark; do
  for ext in json png; do
    curl -f -o "static/basemap/sprites/$f.$ext" \
      "https://protomaps.github.io/basemaps-assets/sprites/v4/$f.$ext"
    curl -f -o "static/basemap/sprites/$f@2x.$ext" \
      "https://protomaps.github.io/basemaps-assets/sprites/v4/$f@2x.$ext"
  done
done
```

Die drei Unicode-Bereiche decken Latin-1 (inkl. Umlaute), Latin Extended-A
und die allgemeine Interpunktion ab — für deutsche Straßen- und Ortsnamen
ausreichend. Kämen andere Schriftsysteme dazu, müssten die passenden Bereiche
ergänzt werden; MapLibre fordert fehlende Bereiche sonst an und rendert die
betroffenen Labels leer (bricht dann aber nicht den ganzen Style).

## Generierung (verifiziert, für eine künftige Neu-Erzeugung z. B. bei
## geänderter Bbox oder neuerer OSM-Daten)

Der Tile-Generator (`protomaps/basemaps`, Java/Planetiler-basiert) liegt auf
GitHub und wird **aus dem Quellcode gebaut**, nicht als fertiges Release-Jar
heruntergeladen (das war ein früherer, falscher Versuch in diesem Dokument —
korrigiert):

```bash
# 1. Repo klonen und die Java-Toolchain bauen (Java 21+, Maven nötig)
git clone https://github.com/protomaps/basemaps
cd basemaps/tiles
mvn clean package -DskipTests
# → erzeugt target/protomaps-basemap-HEAD-with-deps.jar

# 2. Österreich-Extrakt laden (~800 MB, nicht committen)
mkdir -p data/sources
curl -L -o data/sources/austria.osm.pbf \
  https://download.geofabrik.de/europe/austria-latest.osm.pbf

# 3. Clip-Boundary als GeoJSON FeatureCollection anlegen — WICHTIG: eine
#    nackte Polygon-Geometrie ohne Feature/FeatureCollection-Hülle wird vom
#    Tool als "leer" behandelt und bricht mit
#    "FileFormatException: Empty clipping geometry" ab (selbst erlebt).
cat > vienna-bbox.geojson <<'EOF'
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": {},
      "geometry": {
        "type": "Polygon",
        "coordinates": [[[15.9,47.9],[16.9,47.9],[16.9,48.5],[15.9,48.5],[15.9,47.9]]]
      }
    }
  ]
}
EOF

# 4. Generieren — lädt beim ersten Lauf zusätzlich automatisch Natural
#    Earth, Wasser-/Landflächen, Landcover, QRank und Font-Encoding-Daten
#    nach (--download), dauert insgesamt ca. 15-20 Minuten.
java -jar target/protomaps-basemap-HEAD-with-deps.jar \
  --area=austria --clip=vienna-bbox.geojson --clip-buffer=0 \
  --download --force --output=vienna.pmtiles

# 5. Datei ins Repo legen
cp vienna.pmtiles ../../oeffi/static/basemap/vienna.pmtiles
```

Ergebnis (dieser Lauf): 82 MB, `PMTiles`-Magic-Header verifiziert.

Falls sich `VIENNA_BBOX` in `oeffi-api`'s `map-repository.ts` mal ändert,
hier die Koordinaten in Schritt 3 entsprechend anpassen, damit die Basemap
denselben Kartenausschnitt abdeckt wie das eigene Liniennetz.

## Zweite Ursache für dieselbe graue Karte: MapLibre-Worker-404

Auch mit den Glyphs kann die Karte im Build
grau bleiben — diesmal mit sichtbaren Zoom-Buttons und Attribution, aber ohne
Basemap/Liniennetz/Haltestellen. Ursache: MapLibre GL JS v6 lädt seinen Web
Worker zur Laufzeit über eine relativ zu seinem **eigenen** Chunk gebaute URL
(`import.meta.url` + `./maplibre-gl-worker.mjs`), nicht per statisch
analysierbarem `new URL(...)`. Der dynamische `import('maplibre-gl')` in
`RouteMap.svelte` landet gehasht unter `_app/immutable/...` — dort liegt
diese Datei nie, der Worker-Fetch 404et. Ohne Worker verarbeitet MapLibre
keine Tiles/Geometrien mehr; nur der synchron im Hauptthread laufende
`background`-Layer rendert noch (daher die flächige grau/dunkle Fläche statt
eines leeren Canvas).

Fix: `maplibre-gl-worker.mjs` **und** die von ihm per relativem Import
nachgeladene `maplibre-gl-shared.mjs` unverändert aus
`node_modules/maplibre-gl/dist/` nach `static/vendor/maplibre/` kopiert
(committed, same-origin, stabiler unhashter Pfad) und MapLibre per
`maplibregl.setWorkerUrl(...)` in `RouteMap.svelte` explizit auf diesen
Pfad verwiesen, statt sich auf die eigene (im Build falsche)
URL-Erratung zu verlassen. Ein reiner `?url`-Import nur der Worker-Datei
reicht **nicht** — Vite verfolgt/kopiert deren internen relativen Import von
`maplibre-gl-shared.mjs` dabei nicht mit, das 404et dann stattdessen.

Bei einem MapLibre-Versionsbump beide Dateien neu kopieren:

```bash
cp node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs \
   node_modules/maplibre-gl/dist/maplibre-gl-shared.mjs \
   static/vendor/maplibre/
```

Playwright gegen einen lokalen Produktions-Build (`npm run build` +
`node build/index.js`) mit `page.on('response', ...)` bzw. `console`-Logs
zeigt einen `404` auf `.../maplibre-gl-worker.mjs` sofort — der zuverlässigste
Weg, diese Ursache von der Glyphs-Ursache oben zu unterscheiden (dort bleibt
`map.on('load')` komplett stumm, hier feuert es, nur eben mit leerem
Rendering).
