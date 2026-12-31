# EMBED_STYLES.md — Einbett-Stile: Vorbilder und bewusste Abweichungen

Je Stil: welche echte Anzeige er nachbildet, was davon umgesetzt ist und wo er bewusst abweicht. Ziel ist, „realistischer" überprüfbar zu machen und künftige Anpassungsrunden billig zu halten. Grundsatz seit PR #95: **keine fremden Grafiken, Fotos, Logos oder Wappen** — Nachbildungen sind eigene Zeichnungen, einzige fremde Gestaltung sind die U3-Segmente unter OFL (siehe „U-Bahn alt").

Code: `src/lib/components/embed/` (Board-Komponenten, `DotMatrixPanel.svelte`, `matrix.ts`), `src/lib/embed/` (Zeilenmodell `rows.ts`, Punktmatrix-Schrift `dotFont.ts`, U3-Segmente `u3Segments.ts`). Stilwahl über `?style=` (siehe `options.ts`).

> **Offen:** Die Fotoquellen je Generation stehen im Research-Report „Abfahrtsmonitore der Wiener Linien" (Canvas „wl-abfahrtsmonitore"), der nicht im Repository liegt. Sie werden hier ergänzt, sobald der Report vorliegt — bis dahin keine erfundenen Quellenangaben.

## Gemeinsam für alle Stile

| Merkmal                  | Umsetzung                                                                                                         | Abweichung vom Vorbild                                               |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Daten                    | Live-Abfahrten der Haltestelle bzw. aktuelle Störungen (oeffi-api), Aktualisierung ca. 20 s / 60 s (±10 % Jitter; Störungshinweise in Abfahrts-Embeds ca. 60 s; bei HTTP 429 vorübergehend länger)                    | Countdown wie vom WL-Feed geliefert, keine eigene Zeitrechnung       |
| Störungsanzeige          | Nur `oeffi`, `modern`, `epaper` (`DISRUPTION_STYLES` in `options.ts`); `tram`, `led`, `segment`, `mix`, `bahnhof`, `flughafen` fallen auf `oeffi` zurück. Linienpräfix im Titel („5, 12: …“) entfällt neben den Badges (`stripLinePrefix`); Linienfilter klein unter dem Titel (`titleLines`); eine Meldung zeigt alle ihre Linien, höchstens drei je Badge-Zeile, die Zeile wird entsprechend höher (`BADGES_PER_LINE`, `pageRows` in `board.ts`) | Die Nachbildungen zeigen wie ihr Vorbild nur Abfahrten |
| Barrierefreiheit         | Rollstuhl-Piktogramm bzw. „\_" vor den Minuten (U1–U4)                                                            | —                                                                    |
| Klimatisierung (PR #100) | Schneeflocke, nur bei `air_conditioned === true`                                                                  | **öffi-Ergänzung** — die echten Anzeiger zeigen keine Klimatisierung |
| Fußzeile                 | öffi.at-Link, Datenstand, Quellenvermerk; mit PR #98 Link „Lizenzen" (nicht entfernbar, `/lizenzen#einbettungen`) | gibt es am Bahnsteig nicht                                           |
| Bewegung                 | Laufschrift, Blinken, wandernder Stern                                                                            | Bei `prefers-reduced-motion` alles still                             |
| Seitentakt (R3)          | Alle 8 s, aus der Wanduhr (`pageBeatAt` in `board.ts`, ein Timer je Seite in `beat.svelte.ts`): alle Anzeigen einer Seite blättern gleichzeitig, auch beide Hälften von `mix`; ein Neuladen der Daten setzt den Takt nicht zurück | Takt nach Augenmaß, nicht gemessen                                   |
| Licht (R3)               | LED/Bim: weicher Lichthof je Punkt (`HALO_RADIUS`), benachbarte Höfe ergeben einen Schein um die Schrift; LCD (`segment`, graues Bim-Kastl): kein Leuchten, dafür ein schwacher Schatten der Segmente auf der Rückwand (`LCD_SHADOW`) | Stärke nach Augenmaß                                                 |
| Übergänge (R3)           | `modern`, `oeffi`: neue Seite blendet in 0,35 s ein (nur beim Seitenwechsel, nicht bei jeder Datenaktualisierung); Punktmatrix-Stile wechseln hart wie ein Anzeiger | —                                                                    |

## `oeffi` — öffi-Look

- **Vorbild:** keine Anzeige, sondern öffi.at selbst (Design-Tokens, `LineBadge`, Zeilenaufbau wie `DepartureRow.svelte`), hell/dunkel.
- **Abweichung:** keine — der Stil ist bewusst die eigene Gestaltung.

## `modern` — Bahnsteig-Bildschirm

- **Vorbild:** aktuelle TFT-Fahrgastinformation der Wiener U-Bahn (Bahnsteiganzeiger, Innenraum X-Wagen): dunkle Fläche, große weiße Grotesk, farbige Linienquadrate, Minuten rechts in Übergröße, Störungen in einer roten Infozeile.
- **Umgesetzt:** Skalierung über `--row` wie ein echter Bildschirm statt Umbruch; helle Variante = Innenraum.
- **Abweichungen:** Schrift ist Inter (OFL), nicht die Schrift der Wiener Linien; keine WL-Logos.

## `tram` — Bim-Haltestellenanzeiger (drei Gehäuse)

- **Vorbild:** die „Fahrgastinfoanzeige" an Straßenbahn-Haltestellen mit Aufdruck „Linie" / „Abfahrt in Minuten", großer Liniennummer, Niederflur-Piktogramm, zweizeiligem Ziel, großen Minuten; darunter das Haltestellenschild mit H-Zeichen.
- **Gehäuse (`?housing=`):**
  - `red` — rotes Kastl (ab etwa 2020), gelbe LED-Punktmatrix, Piktogramm eine Zeile hoch;
  - `blue` — Generation am stahlblauen Mast (ab 2018): Rahmen des Anzeigers dunkel, nicht blau; gelbe LED-Punktmatrix. Die ID heißt aus Kompatibilität weiter `blue`;
  - `grey` — graues, älteres Kastl, gelbe LCD-Segmente auf dunklem Grund, Piktogramm zwei Zeilen hoch.
- **Schrift:** eigene 5×7-Punktmatrix (`dotFont.ts`, CC0), keine übernommene Bitmap-Schrift; gefülltes Quadrat statt Minutenzahl bei Einfahrt.
- **Abweichungen:** Schneeflocke (s. o.); Gehäusefarben nach Augenmaß, nicht gemessen.

## `led` — U-Bahn-Bahnsteiganzeiger (LED)

- **Vorbild:** aktuelle LED-Bahnsteiganzeiger, eine Anzeige je Bahnsteig mit den nächsten zwei Zügen, Versalien, „Gleis" digital links, Minuten rechts; „\_" = barrierefreier Zug (U1–U4), „\*" = Zug fährt ein (wandert zwischen den letzten zwei Positionen, `ALTERNATE_MS = 600`). Störungen erscheinen im Wechsel als zentrierter zweizeiliger Text.
- **Schrift:** eigene 5×7-Punktmatrix (`dotFont.ts`).
- **Abweichungen:** Schneeflocke (s. o.); Stationsschild darunter vereinfacht (`UBahnStationSign.svelte`).

## `segment` — „U-Bahn alt" (U3-LCD-Anzeiger)

- **Vorbild:** die älteren LCD-Anzeiger (U3) mit **20 Zeichenfeldern je Zeile** (graugrüne Rechteckfelder, auch leer immer sichtbar), „Gleis 2" aufgedruckt mit gelbem Trennstrich, reflektierende gelbe Segmente ohne Leuchtschein. Abfahrten: Ziel links, Minuten rechtsbündig in den letzten Feldern. Hinweise im **Vollformat**: über beide Zeilen auf alle 20 Felder, wortweise umbrochen und je Zeile zentriert (z. B. `▢▢FAHRTBEHINDERUNG▢▢` / `▢STELLWERKSSTÖRUNG▢▢`); ebenso Statustexte (Laden, keine Abfahrten).
- **„Gleis"-Seite (`?side=left|right`):** Je nach Blickrichtung am Bahnsteig hängen die Anzeiger mit dem Aufdruck links oder rechts vom Text; rechts stehen die Minuten direkt davor. Default `left`; im Konfigurator wählbar, auch für `mix` mit `ubahn=segment`.
- **Schrift: „öffi Segments"** — die feinen LCD-Segmente der echten U3-Anzeiger, abgeleitet von [WU3 Segments](https://github.com/gheja/wu3-segments) (Copyright (c) 2024 Gabor Heja and contributors, SIL Open Font License 1.1). Lizenztext: `static/licenses/OFL-oeffi-segments.txt`.
  - Daten: `src/lib/embed/u3Segments.ts` (84 Grundsegmente + beleuchtete Segmente je Zeichen), **erzeugt** mit `node scripts/build-u3-segments.mjs <wu3-segments-checkout>` — nicht von Hand bearbeiten; die verwendete WU3-Revision steht im Dateikopf.
  - Gezeichnet in `DotMatrixPanel.svelte` (`drawSegmentText`) in das jeweilige Zeichenfeld; Zeichen ohne U3-Vorlage (Leerzeichen, U-/S-Umstiegssymbol, mit PR #100 die Schneeflocke) fallen auf die 5×7-Glyphe zurück.
  - Laut WU3-Autor sind einige Zeichen Schätzungen bzw. Näherungen (Liste im Dateikopf), u. a. `0` (derzeit segmentgleich mit `O`), `6`, `9`, `D`, `J`, `Q`, `X`, `Y`, `ß`. Korrekturen nach Fotovorlagen bitte im Original melden und dann neu erzeugen.
  - Name: eigene Ableitung „öffi Segments" — WU3 Segments erklärt keinen Reserved Font Name, der eigene Name trennt die Ableitung trotzdem vom Original.
- **Punktabstand:** geschlossen aus der Bildschirmbreite (`segmentPitch` in `matrix.ts`, nicht ganzzahlig): Die 20 Felder wachsen mit der Breite, statt dass weitere hinzukommen; Druckfeld und Matrix pendeln nicht gegeneinander (PR #101).
- **Abweichungen:** Schneeflocke (s. o.); Feldfarbe `#445652` nach Augenmaß.

## `mix` — Umsteigeknoten

- **Vorbild:** Stationen mit U-Bahn und Bim/Bus, wie man sie vor Ort sieht: oben U-Bahn-Anzeiger (nur U-Bahn-Linien, wahlweise `led` oder `segment` über `?ubahn=`), darunter der Bim-Anzeiger (Bim und Bus), gemeinsames Schild.
- **Abweichung:** Die echten Anzeiger mischen Linientypen nie — die Aufteilung bildet genau das nach; eine gemeinsame Tafel gibt es vor Ort nicht.

## `epaper` — E-Paper

- **Vorbild:** keine Anzeige der Wiener Linien, sondern E-Ink-Displays (Bilderrahmen, Türschilder, Infotafeln), üblich 800 × 480 Punkte.
- **Umgesetzt:** nur Schwarz auf Weiß (keine Grautöne, keine Linienfarben; Linien invertiert), Farbschema-Option wirkungslos; keine Bewegung (keine Laufschrift, kein Blinken, keine Überblendung) und **kein Blättern** — jeder Bildwechsel lässt ein E-Ink-Display aufblitzen. Was nicht passt, steht als „+ n weitere“ darunter, bei Hinweisen der erste plus „+ n weitere“.
- **Abruf:** Abfahrten nur jede Minute statt alle 20 s (`departuresRefreshMs` in `options.ts`), Störungen wie alle Stile etwa jede Minute.
- **Abweichungen:** keine, der Stil ist eine eigene Gestaltung.

## `bahnhof` — Abfahrtstafel am Bahnhof

- **Vorbild:** die Abfahrtsindikatoren und LED-Bahnsteiganzeiger an österreichischen Bahnhöfen ([Abfahrtsindikatoren](https://trackfwd.oebb.at/de/artikel/abfahrtsindikatoren), [LED-Bahnsteiganzeiger](https://trackfwd.oebb.at/de/artikel/led-bahnsteiganzeiger), [Monitore](https://infrastruktur.oebb.at/de/unternehmen/kundinnen-im-mittelpunkt/kundeninformation/monitore), Foto auf [bahnbilder.de](https://www.bahnbilder.de/bild/oesterreich~sonstiges~zugzielanzeiger/1260188/abfahrtsmonitor-mit-heftigen-verspaetungen-wegen-eines.html)): blaue Tafel, abwechselnd hellere und dunklere Zeilen, „Abfahrt“ gelb und „Departure“ kursiv, Uhr mit Sekunden, zweisprachige Spaltenköpfe, Punkte vor baldigen Abfahrten, gelber Infobalken unten.
- **Umgesetzt:** eine Zeile je Abfahrt (`departureRows` in `rows.ts`) mit Punkt (gelb ≤ 2 min, grün ≤ 5 min, `bahnhofDot` in `timetable.ts`), Uhrzeit, Linien-Badge, Ziel, Steig; Uhr `HH:MM:SS` mit eigenem Sekundentakt; Hinweise im gelben Balken, zweizeilig, Wechsel im Seitentakt. Leere Plätze unter der letzten Abfahrt behalten die Zeilenstreifen. Kein Blättern: es stehen so viele Abfahrten da, wie Platz haben (bzw. `rows`). Feste dunkle Gestaltung, `theme` wirkt nicht.
- **Nur eine Zeit (Entscheidung 2026-12-13):** die tatsächliche Abfahrt (`time_real`), keine Spalte „Erwartet“; bei U-Bahn und Bim kennt niemand die Planzeit, und die WL-Daten weichen fast immer 0–2 Minuten ab. Fehlt die Echtzeit, steht die Planzeit mit „*“ und der Legende „laut Fahrplan“ in der Fußzeile.
- **Abweichungen:** keine Logos, Piktogramme, Wortmarken oder Hausfarben eines Bahnunternehmens (eigenes Symbol aus Lucide, eigene Blau- und Gelbtöne nach Augenmaß); Linien-Badge statt Betreiberlogo und Zugname; Zugnummer und „über“-Halte (bis zu drei, klein unter dem Ziel) nur für Züge der ÖBB aus dem Soll-Fahrplan (`/v1/stations/{id}/timetable`, alle 5 min, immer „laut Fahrplan“ mit `*`), WL-Zeilen ohne; keine Sektoren und Wagenreihung, kein weißer Punkt „bereitgestellt“, keine Ausfälle (alles nicht in den WL-Daten). Schrift Inter. Schneeflocke und Rollstuhl wie in den anderen Stilen.
- **Geplant:** Bahnsteiganzeiger-Ansicht (ein Zug groß).

## `flughafen` — Fallblattanzeiger

- **Vorbild:** die früheren Fallblattanzeiger am Flughafen Wien (Fotos 2010 auf austrianwings.info, Foto einer Abflugtafel auf [Pixabay](https://pixabay.com/photos/advertisement-airport-departures-2462858/)): schwarze Tafel aus Klappmodulen, schräg gestellte gelbe zweisprachige Spaltenköpfe (Plan/Scheduled, Flugsteig/Gate, Nach/To), Uhrzeiten vierstellig ohne Doppelpunkt, zwei Lampen je Zeile, Uhr als eigenes Klappmodul, gelbes Schild für Hinweise.
- **Umgesetzt:** Spalten wie an der Wiener Abflugtafel: Linie · Zeit · Hinweis · Steig · Nach. Klappmodule `FlapCell.svelte`/`FlapText.svelte`; Zeichenvorrat und Aufteilung in `src/lib/embed/flap.ts` (Versalien, Ä Ö Ü, Ziffern, `. , - / : ( ) + *`; ß → SS, Akzente weg, sonst Leerzeichen). Klappmechanik nach [`split-flap-referenz.md`](split-flap-referenz.md) (nur die Mechanik übernommen, keine Seite `/monitor`): je Feld Rückwand aus zwei Hälften, genau zwei bewegte Klappen und die Mittelnaht. Ein Schritt: obere Klappe fällt 110 ms (0° → −90°), untere schlägt direkt danach 110 ms auf (90° → 0°), beide `cubic-bezier(0.4, 0, 1, 0.45)`, dann 60 ms Rastung, kein Prellen (`FLAP_FALL_MS`, `FLAP_LAND_MS`, `FLAP_SETTLE_MS`, Takt `FLAP_MS` = 280 ms). Ein Feld läuft vorwärts durch den Zeichenvorrat bis zu seinem Zeichen, ohne Abkürzung (`flapSequence`); Start je Spalte um 15 ms von links versetzt (`FLAP_COLUMN_STAGGER_MS`), die Tafel beruhigt sich nach und nach. **Schnelllauf** (13 s für einen vollen Umlauf wären viel zu lang): Zwischenzeichen im 40-ms-Takt (`FLAP_FAST_MS`) ohne 3D-Klappen, erst oben das neue Zeichen, dann unten (wie mitten im Fall); nur die letzten zwei Klappen vor dem Ziel im vollen Takt (`FLAP_FULL_STEPS`, `flapStepTiming`). Längster Wechsel 2,4 s plus Spaltenversatz statt gut 13 s; lange Wege enden weiter später als kurze. Leistung (Container ohne GPU, Produktions-Build, volle Tafel 800 px): 49 statt 34 Bilder/s, 2 statt 29 lange Frames; Felder mit `contain: size layout style`, `will-change` nur auf den Klappen, die es nur im vollen Takt gibt. Ein neues Ziel während des Laufs gilt ab dem nächsten Schritt, die laufende Klappe wird fertig. Schritte über die Web Animations API fest auf der Zeitachse (`startTime`), hochkant stehende Klappen per `visibility` unsichtbar. Farben: Karten `#0b0b0b`, Fugen schwarz, Zeichen `#f2ead8`, Zeitspalte amber `#ffc53d`; Zellen 5:7, Höhe gerade ganze Pixel (sonst verrutschen die Hälften und die Naht wirkt dick). **Abweichungen von der Spezifikation:** Ziffern laufen nur durch Ziffern (Zeitmodule echter Tafeln), Zeichenvorrat mit Ä Ö Ü und `( ) + *` (48 Zeichen, ein voller Umlauf dauert gut 13 s), bestehende Schrift Inter statt Archivo Narrow, Spaltenversatz zählt Tafelspalten einschließlich Trennfeldern. Umsetzung ohne Neuaufbau während des Klappens; die Zeilen sind nach Position verknüpft, damit nichts verrutscht; bei `prefers-reduced-motion` sofortiger Wechsel. Hinweisspalte: „STÖRUNG“ bei Störung der Linie, sonst „JETZT“ bei Abfahrt, „PLAN“ ohne Echtzeit. ÖBB-Züge (Soll-Fahrplan, wie beim Bahnhof-Stil) wechseln im Seitentakt (8 s) zwischen Ziel/Hinweis und „ÜBER …“ (bis zu drei Halte) mit der Zugnummer in der Hinweisspalte (ohne Leerzeichen, wenn sie sonst nicht passt; schmal ohne Hinweisspalte nur „ÜBER …“); „ÜBER …“ nimmt so viele Halte, wie ganz ins Feld passen; übrige Zeilen bleiben stehen. Die Linienspalte wächst auf breiten Tafeln mit dem längsten Liniennamen bis 5 Felder (`flapLayout(width, lineChars)`, z. B. `REX62`), sonst 3. Lampen an bei Abfahrt in ≤ 2 min, blinkend bei 0. Feldzahl nach Breite (`flapLayout`): 40 Felder je Zeile, unter 560 px 26 Felder ohne Hinweisspalte; die Schrift richtet sich nach der Feldbreite, damit auch W und M ganz im Feld stehen — die Felder wachsen mit der Breite. Bildschirmleser bekommen je Zeile den Klartext.
- **Hinweiszeile (öffi-Ergänzung):** unter der Tafel ein gelbes Schild „Hinweis / Notice“ und zwei Klappzeilen mit dem vollen Text, wortweise umbrochen (`flapLines`), zwei Zeilen je Seitentakt. Die Wiener Tafeln hatten so etwas nicht.
- **Abweichungen:** keine Logos, kein Flugzeugsymbol, keine Hausfarben; Linie statt Flugnummer, keine Check-in- und Codeshare-Spalten; höchstens sechs Zwischenzeichen statt des ganzen Alphabets; Schrift Inter statt der schmalen Modulschrift; Farben nach Augenmaß. Schmale Einbettungen zeigen „laut Fahrplan“ nicht (keine Hinweisspalte).

## Pflege

- Neue Generation oder Gehäusefarbe: hier eintragen (Vorbild, Fotoquelle, Abweichungen), dann umsetzen.
- Neue Zeichen für „U-Bahn alt": im WU3-Original ergänzen lassen und `u3Segments.ts` neu erzeugen; eigene Änderungen an der Geometrie fallen unter die OFL (Ableitung bleibt OFL, Name „öffi Segments").
