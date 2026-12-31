# Split-Flap-Display: Referenz und Emulations-Spezifikation

## 1. Ziel und Kontext

- Komponente: retro Split-Flap-Board („Solari-Board"), das Abfahrtsinformationen wie ein mechanischer Flapdisplay-Anzeiger umblättert.
- Einsatz: `/monitor?rbl=...&title=...`, mobil-first (rund 80 % mobile Nutzer).
- Stack: SvelteKit, Svelte 5 (Runes), TypeScript, Tailwind CSS v4, shadcn-svelte, pnpm. Keine neuen Abhängigkeiten, kein CDN, alles läuft im Browser.
- Fidelität: Optik plus echte Flip-Animation per CSS 3D. Kein Sound, kein Canvas, kein Video.
- SSR-sicher: Server rendert die ruhende Tafel, Animation läuft nur bei Updates im Browser.

## 2. Wie ein echtes Split-Flap-Display funktioniert

### 2.1 Aufbau: Modul, Spindel, Kartenstapel

Eine Tafel besteht aus einem Raster identischer Module. Jedes Modul zeigt genau ein Zeichen und ist eine eigene kleine Maschine:

- Eine horizontale Welle (Spindel) trägt einen Stapel flacher Karten, der „Flaps", typischerweise 40 Stück, teils 48 oder 64.
- Die Karten hängen übereinander auf der Welle, die in der vertikalen Mitte des Moduls sitzt.
- Ein Schrittmotor dreht die Spindel um jeweils eine Kartenposition. Ein Magnet bzw. Rasthebel hält die vorderste Karte oben in der Anzeigeposition, bis sie nach vorne fällt.

### 2.2 Der Halbzeichendruck (Kern des Prinzips)

Das Entscheidende: Jede Karte zeigt zwei halbe Zeichen benachbarter Zeichen aus der Modul-Sequenz, je ein Halbschein pro Kartenseite.

- Vorderseite der Karte: obere Hälfte des Zeichens K.
- Rückseite derselben Karte: untere Hälfte des nächsten Zeichens K+1.

Im Ruhezustand sieht der Betrachter zwei Karten gleichzeitig:

- Obere Blende: eine Karte liegt oben an und zeigt mit der Vorderseite die obere Hälfte des aktuellen Zeichens.
- Untere Blende: die zuletzt gefallene Karte hängt unten und zeigt mit der Rückseite die untere Hälfte desselben Zeichens.

Ein Umblättervorgang ist eine einzige kontinuierliche Drehung einer Karte um 180 Grad nach vorne um die Mittelachse: Die obenliegende Karte kippt nach vorn, die obere Hälfte des alten Zeichens verschwindet, die dahinterliegende Karte kommt zum Vorschein (obere Hälfte des neuen Zeichens), und die gefallene Karte landet unten und zeigt die untere Hälfte des neuen Zeichens. Die horizontale Naht in Zeichenmitte bleibt dabei immer sichtbar.

### 2.3 Feste Zeichenfolge und Ein-Richtungs-Logik

- Jedes Modul hat eine feste, unveränderliche Zeichenfolge auf dem Stapel, etwa: Leerzeichen, A bis Z, 0 bis 9, dann Satzzeichen. Insgesamt ca. 40 Positionen.
- Der Stapel dreht nur in eine Richtung. Von „B" auf „A" ist kein Rücksprung möglich; das Modul läuft vorwärts durch die gesamte Sequenz (Z, Zahlen, Satzzeichen, Leerzeichen) bis zum Ziel.
- Folge: Eine Aktualisierung dauert umso länger, je weiter das Zielzeichen in der Sequenz entfernt liegt. Das erzeugt das typische, ungleichmäßige „Durcheinanderklappern" einer ganzen Tafel.

### 2.4 Zeitverhalten

- Eine einzelne Kartenbewegung dauert etwa 100 bis 200 ms: Die Karte fällt beschleunigt nach vorn und stoppt hart am Anschlag.
- Eine Tafel aktualisiert alle Module gleichzeitig und unabhängig; weil jedes Modul eine andere Schrittzahl braucht, entsteht eine mehrtsekündige „Flurry"-Phase, in der verschiedene Zellen unterschiedlich lange nachlaufen.
- Die Aktualisierung ist akustisch hörbar (metallisches Klappern), was Aufmerksamkeit erzeugt. Für die Emulation: bewusst kein Sound (siehe ADR 2).

### 2.5 Physikalische Eigenschaften

Vorteile des Originals (die die Emulation visuell transportieren soll):

- Extreme Lesbarkeit aus der Distanz und aus flachen Blickwinkeln: helle Zeichen auf mattschwarzem Grund, feste Zellpositionen.
- Ruhender Zustand verbraucht keine Energie, die Anzeige flackert nicht.
- Eindeutige Wahrnehmung von Änderungen: Halbzeichen-Naht und Fallbewegung markieren die betroffene Zelle.

Grenzen (die die Emulation getreu nachbilden soll, weil sie den Retro-Charme ausmachen):

- Kein Rücksprung, nur vorwärts durch die Sequenz.
- Keine Kleinbuchstaben, keine Proportional-Schrift, kein Zeilenumbruch innerhalb einer Zelle.
- Aktualisierung dauert sekundenweise, ist aber genau das charmante Zeichen-Drama.

### 2.6 Historie (Kontext, eine Zeile pro Fakt)

- Hersteller Solari di Udine (Italien); Fermo und Remigio Solari patentierten in den 1950ern das elektromechanische Flapsystem; 1956 wurde das erste Exemplar an den Bahnhof Lüttich verkauft.
- Verbreitet ab den 1960ern bis in die 1990er an Bahnhöfen und Flughäfen; im mitteleuropäischen Raum auch unter dem tschechischen Herstellername „Pragotron" bekannt.
- Umgangssprachlich heißen die Tafeln bis heute „Solari boards", analog zu „Tempo" oder „Edding".

## 3. Optik: Design-Vertrag

Die folgenden Regeln sind verbindlich für die visuelle Umsetzung.

### 3.1 Raster und Zellen

- Jedes Zeichen steht in einer festen, rechteckigen Zelle. Zellverhältnis Breite zu Höhe `SPEC 5:7` (Beispiel: 40 x 56 px bei Basiskachelgröße, per CSS skaliert).
- Zellenabstand: `SPEC 2 px` (optisch getrennte Module, wie ein echtes Modulraster mit Gehäusefugen).
- Zeichen füllen rund 75 bis 80 % der Zellenhöhe, immer zentriert; kein Kerning, kein Umbruch.
- Zeilenabstand: `SPEC 6 px` Naht-äußere Distanz; eine Zeile ist ein geschlossenes Modulfeld mit dunkler Tiefe (drum interior).

### 3.2 Naht und Tiefe

- Quer über jede Zelle verläuft in exakter Zeichenmitte eine horizontale Trennlinie: `SPEC 1 bis 2 px`, tiefschwarz mit feinem hellen Akzent von 1 px unterhalb (Lichtkante der gefallenen Karte).
- Der Bereich oberhalb der Zeichen (Trommelinneres) ist minimal dunkler als die Kartenfläche; die animierten Flaps bekommen eine dezente Kante (1 px Verlaufsschatten oben), damit die Drehung plastisch wirkt.
- Kein Glow, kein Gradient-Banner, keine Schatten-Orgelei. Das Board wirkt flach, mechanisch, matt.

### 3.3 Typografie und Farben

- Nur Großbuchstaben und Ziffern aus dem Zeichenvorrat, niemals gemischte Schriftlagen.
- Schrift: schmale Grotesk ohne Serifen, self-hosted als woff2 im Projekt (kein CDN, keine System-Ausweichschrift, wenn vermeidbar). Vorschlag: „Archivo Narrow" oder eine im Projekt bereits vorhandene kondensierte Schrift.
- Farben `SPEC`:
  - Kartenfläche: `#0b0b0b` (mattschwarz, leicht rau)
  - Standardzeichen: `#f2ead8` (Creme, kein reines Weiß)
  - Akzentzeichen (Abfahrtszeit-Spalte, Verspätung): `#ffc53d` (Amber, wie Zufalls- oder Neu-Kennzeichnung echter Tafeln)
  - Gehäusefugen/Naht: `#000000`, Zellrahmen `rgba(255,255,255,0.05)`
- Kontrast: Creme auf Schwarz und Amber auf Schwarz liegen klar über 4.5:1; nie Farbe als einziges Unterscheidungsmerkmal (Zeicheninhalt bleibt identisch).
- Dark und Light Mode: Das Board bleibt in beiden Modi dunkel (ein Original gibt es nicht in hell). Im Light-Mode der Seite bekommt das Board einen dezenten Rahmen, damit es sich absetzt.

### 3.4 Verhalten bei Aktualisierung (Flurry)

- Alle Zellen starten gleichzeitig mit ihren Zielberechnungen, aber mit gestaffeltem Beginn: `SPEC 15 ms` Versatz pro Spalte von links nach rechts (mechanisches Ripple).
- Jede Zelle blättert unabhängig und stoppt individuell; die Tafel „beruhigt sich" nach und nach von links.
- Beim Erreichen des Zielzeichens: eine kurze, harte, nicht weiche Endrastung (das Gegenstück zum mechanischen Anschlag, siehe 4.3).

## 4. Digitaler Emulations-Ansatz

### 4.1 ADR 1: CSS 3D-Transforms statt Canvas, Sprite oder Video

**Status:** Vorgeschlagen (von diesem Dokument beschlossen)
**Kontext:** Die Flip-Animation muss ohne Abhängigkeiten, SSR- und hydrationssicher, auflösungsunabhängig und mit barrierefreier Textschicht umsetzbar sein.
**Entscheidung:** Reine DOM-Elemente mit `perspective` und `rotateX`, animiert mit CSS-Transitions auf `transform`.

**Alternativen:**

- Canvas/WebGL: verworfen. Keine semantische Textschicht, Screenreader sehen nichts, Anti-Aliasing-Aufwand, keine Naht im DOM stylbar.
- Sprite-Sheet/prärenderte Frames: verworfen. Fixe Auflösungen, große Assets, kein Theme-Fit, widerspricht local-first.
- Lottie/GIF/Video: verworfen. Externe Abhängigkeit oder schwere Assets, kein Textaustausch pro Zelle möglich.

**Folgen:** Nur `transform` und `opacity` werden animiert (GPU-kompositorisch), der Text bleibt DOM und damit adressierbar für Screenreader und SEO.

### 4.2 DOM-Modell einer Zelle

Jede Zelle besteht aus genau sechs Elementen, alle `aria-hidden="true"` (die barrierefreie Textschicht liegt außerhalb, siehe 4.9):

```html
<span class="sfc-cell">              <!-- perspective: 4 * Zellhöhe -->
  <span class="sfc-half sfc-static-top">…obere Hälfte NEUES Zeichen…</span>
  <span class="sfc-half sfc-static-bottom">…untere Hälfte ALTES Zeichen…</span>
  <span class="sfc-flap sfc-flap-top">…obere Hälfte ALTES Zeichen…</span>   <!-- dreht 0 zu -90° -->
  <span class="sfc-flap sfc-flap-bottom">…untere Hälfte NEUES Zeichen…</span> <!-- dreht 90° zu 0° -->
  <span class="sfc-seam"></span>
</span>
```

- `sfc-static-top` und `sfc-static-bottom` sind die ruhende Rückwand: Sie zeigt bereits das Zielzeichen oben und das alte Zeichen unten.
- `sfc-flap-top` liegt darüber und zeigt das alte Zeichen oben; er fällt weg und gibt die obere Hälfte frei.
- `sfc-flap-bottom` startet hochgeklappt (90°) und fällt auf, wenn `sfc-flap-top` kippt; er deckt die untere Hälfte mit dem neuen Zeichen ab.
- `sfc-seam`: die Mittelnaht aus 3.2, liegt über allem.

### 4.3 Animations-Choreografie (ein Flip-Schritt)

`SPEC`-Timings (alle als CSS-Custom-Properties, zentral konfigurierbar):

| Phase | Element | Von, Nach | Dauer | Easing |
|---|---|---|---|---|
| 1. Fall oben | `sfc-flap-top` | `rotateX(0deg)` zu `rotateX(-90deg)` | 110 ms | `cubic-bezier(0.4, 0, 1, 0.45)` (fallend, beschleunigt) |
| 2. Aufschlag unten | `sfc-flap-bottom` | `rotateX(90deg)` zu `rotateX(0deg)` | 110 ms | `cubic-bezier(0.4, 0, 1, 0.45)`, Start exakt beim Ende von Phase 1 |
| 3. Rastung | keine | kurzer Pauswert | 60 ms | hart, kein Bounce |

- `transform-origin` oben: untere Kante (Naht); unten: obere Kante (Naht). Beide drehen um die Nahtlinie, das ist die Scharnierachse aus Abschnitt 2.2.
- `backface-visibility: hidden` auf beiden Flaps, damit beim Umschlag keine Rückseiten durchscheinen.
- Der Übergang von Phase 1 zu Phase 2 ist ein harter Schnitt, kein Crossfade: Die echte Karte ist im 90°-Moment flächig unsichtbar (kantig), das gleiche gilt digital.
- Kein Bounce am Ende: eine Karte stoppt am Anschlag. Diese Härte ist Stilmerkmal.

### 4.4 Halbschnitt-Technik (Clipping)

Die Halbschichten realisieren die Zeichenteilung ohne Bild-Assets:

```css
.sfc-half, .sfc-flap { overflow: hidden; height: 50%; }
.sfc-glyph { display: block; height: 200%; line-height: 1; }
.sfc-static-top .sfc-glyph,
.sfc-flap-top .sfc-glyph { transform: translateY(0); }        /* obere Zeichenhälfte */
.sfc-static-bottom .sfc-glyph,
.sfc-flap-bottom .sfc-glyph { transform: translateY(-100%); } /* untere Zeichenhälfte */
```

Das Zeichen wird also einmal als 200 % hohes Inline-Element gerendert und per `overflow: hidden` auf die obere bzw. untere Hälfte beschnitten. Für `sfc-flap-bottom` muss die Glyph-Position zusätzlich die Drehung berücksichtigen: Der Flap liegt initial auf 90° geklappt, sein Inhalt ist identisch aufgebaut wie die statische untere Hälfte.

### 4.5 Sequenz-Algorithmus

Zentrale Konfiguration in `src/lib/data/splitflap.ts` (Inhalte gehören in Daten-/Konfig-Dateien, nie in Templates):

```ts
export const SPLITFLAP_CHARSET =
  " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.:,-/'" as const;
export const SPLITFLAP_CONFIG = {
  flipMs: 220,        // 110 + 110, siehe 4.3
  settleMs: 60,
  columnStaggerMs: 15,
} as const;
```

- `stepCount(from, to) = (to - from + L) % L` mit `L = CHARSET.length`. Nur vorwärts, niemals zurück, analog 2.3.
- Ein Zeichenwechsel, der in der Sequenz „hinter" dem aktuellen liegt, erzeugt viele Zwischenschritte; das ist beabsichtigt und wird nicht wegoptimiert. Auch das Leerzeichen ist ein normales Sequenzelement und wird nicht abgekürzt: gleiche Mechanik für jedes Zielzeichen.
- Umlaute: Falls Haltestellennamen Umlaute benötigen (Ä, Ö, Ü, ß zu SS), am Ende des Charset erweitern; Reihenfolge der Erstbelegung fixieren und nicht mehr ändern, sonst springen Laufweiten. Standard: Wiener Haltestellen sind in Großbuchstaben ohne Umlaute darstellbar (Beispiel: `JOSEFSTAEDTER STRASSE`).

### 4.6 Stagger und Flurry

- Board-Update: alle Zellen erhalten ihr Ziel gleichzeitig; der Startzeitpunkt pro Zelle verzögert sich um `columnIndex * 15 ms`.
- Jede Zelle betreibt eine kleine Zustandsmaschine (`current`, `target`, `running`) mit `setTimeout`-Kette pro Flip-Schritt; kein globaler rAF-Loop nötig, da CSS die Zwischenbilder komponiert.
- Abbruchregel: Kommt während eines Laufs ein neues Ziel, wird es als neues Ziel übernommen, der laufende Flip-Schritt wird zu Ende geführt (kein Mitten-im-Flip-Abbruch, das sieht digital kaputt aus).

### 4.7 Komponenten-API (Svelte 5)

```ts
// Props
SplitFlapBoard: { rows: string[]; columns: number; accentColumns?: number[] }
SplitFlapRow:   { text: string; columns: number; accentColumns?: number[] }
SplitFlapCell:  { char: string }   // intern: Zustandsmaschine + Zielindex
```

- Svelte 5 Runes: `$state` für `current/target/running` pro Zelle, `$derived` für Schrittzahl und Renderzeichen, keine Stores, kein Klassensyntax.
- Komposition statt Konfiguration: Board rendert Rows, Rows rendern Cells; keine prop-getriebenen Render-Callbacks.
- SSR: Beim ersten Render zeigt jede Zelle direkt das Zielzeichen (ruhende Tafel), alle Animation-Props sind erst nach `onMount` aktiv.
- Ordnerstruktur: `src/lib/components/split-flap/` mit `SplitFlapBoard.svelte`, `SplitFlapRow.svelte`, `SplitFlapCell.svelte`, `types.ts`; Konfiguration in `src/lib/data/splitflap.ts`; Styles zentral im bestehenden Tailwind-v4-Entry, neue Tokens im `@theme inline`-Block ergänzen (Vorgehen wie bei den shadcn-svelte-Bridging-Tokens).

### 4.8 Performance

- Nur `transform` und `opacity` animieren; niemals `top/left/height` oder `box-shadow` in der Animation.
- `will-change: transform` nur während eines aktiven Flips setzen (Klasse beim Start hinzufügen, nach Rastung entfernen).
- Sichtbarkeit: `document.visibilitychange` pausiert laufende Ketten; `IntersectionObserver` auf Zeilen hält Off-Screen-Rows an (mobil relevanter als desktop, wegen Akku).
- `content-visibility: auto` auf Zeilen außerhalb des Viewports.
- Obergrenze: Ein Monitor mit 6 Zeilen x 16 Spalten = 96 Zellen; davon flippen real gleichzeitig höchstens 2 Elemente pro Zelle aktiv. Das ist unproblematisch; trotzdem gilt als Regressionsschutz: kein Layout-Thrash (DevTools Performance-Panel, keine erzwungenen Reflows in der Flip-Loop).

### 4.9 Barrierefreiheit

- Das Board selbst ist `aria-hidden="true"`. Daneben existiert eine visuell versteckte Spiegeltextschicht (`sr-only`) pro Zeile mit dem aktuellen Text, Container mit `aria-live="polite"` und `aria-label="Abfahrten"`.
- Screenreader erhalten so sofort den Zieltext, ohne die Animation mitzulesen.
- `prefers-reduced-motion: reduce`: keine Flips; Text wird direkt getauscht (transition: none). Gilt auch für die Flurry-Phase.
- Tastatur: Das Board ist ein statisches Anzeigeelement, keine interaktiven Kinder, keine Fokusfallen. Filter und Steuerung des Monitors bleiben in den bestehenden shadcn-svelte-Komponenten.
- Kontraste nach 3.3 geprüft; Farbbetonung (Amber) ist Zusatz, nie alleiniges Unterscheidungsmerkmal.

### 4.10 ADR 2: Kein Sound

**Status:** Vorgeschlagen (beschlossen)
**Kontext:** Reale Tafeln klappern hörbar; das MBTA in Boston ersetzt alte Solari-Tafeln durch digitale Boards mit nachgebautem Klappergeräusch als Aufmerksamkeits-Cue.
**Entscheidung:** Keine Sound-Emulation in v1.
**Grund:** Autoplay-Audio wird von Browsern blockiert und gilt als aufdringlich; für `/monitor` ist die visuelle Flurry ausreichend. Eine spätere Erweiterung (opt-in, Web Audio, erst nach Nutzergeste) ist möglich, ohne die Komponenten-API zu ändern.
**Folgen:** Kein Audio-Asset, kein Berechtigungscode, kein Muting-UI in v1.

## 8. Out of Scope (v1)

- Sound (ADR 2).
- Rückwärts-Flips (mechanisch unmöglich, wird nicht emuliert).
- Kleinbuchstaben, Emoji, Grafikflaps.
- Canvas/WebGL-Rendering, externe Animation-Library, Video-Assets.
- Änderungen an Linien-Badge-Farben oder bestehenden shadcn-svelte-Komponenten.

## 9. Quellen

- Wikipedia: Split-flap display (Prinzip, Verbreitung, Alternativen, Solari/Pragotron): https://en.wikipedia.org/wiki/Split-flap_display
- Split Flap TV, Historie und Mechanik (Solari-Patent, Lüttich 1956, Modulaufbau): https://splitflaptv.com/blog/the-evolution-of-split-flap-displays-from-train-stations-to-digital-screens/
- Hello Mat, React-Split-Flap (Mechanik-Modellierung, DOM-Ansatz): https://hello-mat.com/design-engineering/split-flap-display