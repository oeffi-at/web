<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Ein Klappmodul der Fallblattanzeige (Stil `flughafen`), nach
  docs/split-flap-referenz.md.

  Aufbau wie ein echtes Modul (Abschnitt 4.2): ruhende Rückwand aus oberer
  und unterer Hälfte, darüber genau zwei bewegte Klappen und die Mittelnaht.
  Ein Klappschritt (4.3): Die obere Klappe mit der oberen Hälfte des alten
  Zeichens fällt in FLAP_FALL_MS nach vorn (0° → −90°) und gibt die obere
  Hälfte des neuen Zeichens frei; exakt danach schlägt die untere Klappe mit
  der unteren Hälfte des neuen Zeichens auf (90° → 0°), dann FLAP_SETTLE_MS
  harte Rastung. Kein Prellen, kein Überblenden.

  Ändert sich das Zeichen, läuft das Modul vorwärts durch den Zeichenvorrat
  bis zum Ziel (flapSequence, ohne Abkürzung): Zwischenzeichen im Schnelllauf,
  die letzten Klappen im vollen Takt (flapStepTiming). Start je Spalte um
  FLAP_COLUMN_STAGGER_MS versetzt (4.6). Kommt während des Laufs ein neues
  Ziel, wird die laufende Klappe zu Ende geführt und dann zum neuen Ziel
  weitergeblättert. Die Schritte sind fest auf der Zeitachse verankert
  (Web Animations API mit startTime), damit nichts driftet; Zeichen werden
  nur getauscht, wenn die betroffene Ebene verdeckt oder deckungsgleich ist.
  Bei prefers-reduced-motion wechselt das Zeichen sofort. Für Bildschirmleser
  unsichtbar (FlapText ist aria-hidden, die Tafel liefert den Klartext).
-->
<script lang="ts" module>
  /**
   * Gemeinsamer Startzeitpunkt aller Felder, die sich in derselben
   * Aktualisierung ändern (innerhalb von 100 ms): Der Spaltenversatz zählt
   * von hier aus, nicht von der zufälligen Reihenfolge der Effekte.
   */
  let batchStart = -Infinity
  function flapBatchStart(): number {
    const now = Number(document.timeline.currentTime ?? performance.now())
    if (now - batchStart > 100) batchStart = now
    return batchStart
  }
</script>

<script lang="ts">
  import { tick, untrack } from 'svelte'
  import {
    FLAP_COLUMN_STAGGER_MS,
    FLAP_EASING,
    FLAP_MS,
    flapSequence,
    flapStepTiming,
  } from '#lib/embed/flap.js'

  interface Props {
    char: string
    /** Spalte auf der Tafel (0 = links) für den Startversatz. */
    column?: number
  }
  let { char, column = 0 }: Props = $props()

  // Ruhezustand: alle Ebenen zeigen dasselbe Zeichen. Während eines Schritts
  // zeigt `shown` das alte, `next` das neue Zeichen.
  let shown = $state(untrack(() => char))
  let next = $state(untrack(() => char))
  let flapping = $state(false)

  let flapTop: HTMLSpanElement | undefined = $state()
  let flapBottom: HTMLSpanElement | undefined = $state()

  /** Ziel, auf das das Modul gerade zuläuft (kann sich während des Laufs ändern). */
  let target = untrack(() => char)
  let running = false
  let stopped = false
  let current: Animation[] = []

  $effect(() => {
    target = char
    untrack(() => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        cancel()
        shown = next = target
        flapping = false
        return
      }
      if (!running && target !== shown) void run()
    })
  })

  $effect(() => () => {
    stopped = true
    cancel()
  })

  function cancel() {
    for (const a of current) a.cancel()
    current = []
  }

  /** Wartet bis zum Zeitpunkt `time` der Dokument-Zeitachse (feste Zeitpunkte, kein Aufsummieren von Verzug). */
  function until(time: number): Promise<void> {
    return new Promise((resolve) => {
      const check = () => {
        const left = time - Number(document.timeline.currentTime ?? performance.now())
        // Die Zeitachse kann langsamer laufen als die Uhr (Animationen verlangsamt): neu prüfen.
        if (left <= 0 || stopped) resolve()
        else setTimeout(check, left)
      }
      check()
    })
  }

  /** Blättert Schritt für Schritt zum jeweils aktuellen Ziel; ein neues Ziel gilt ab dem nächsten Schritt. */
  async function run() {
    running = true
    let at = flapBatchStart() + column * FLAP_COLUMN_STAGGER_MS
    while (!stopped && shown !== target) {
      const path = flapSequence(shown, target)
      const step = path[0]
      if (step === undefined) break
      const timing = flapStepTiming(path.length)
      if (timing.step < FLAP_MS) {
        // Schnelllauf: Die Klappe wäre nur ein Bild lang zu sehen, also ohne 3D-Ebenen.
        // Erst oben das neue Zeichen (unten noch das alte, wie mitten im Fall), dann unten.
        flapping = false
        cancel()
        next = step
        await until(at + timing.fall)
        if (stopped) break
        shown = step
        at += timing.step
        await until(at)
        continue
      }
      next = step
      flapping = true
      await tick()
      if (!flapTop || !flapBottom) break
      cancel()
      const fall = flapTop.animate(
        [
          { transform: 'rotateX(0deg)', visibility: 'visible' },
          // Hochkant wäre die Klappe mit der Perspektive als Strich zu sehen.
          { offset: 0.99, visibility: 'visible' },
          { transform: 'rotateX(-90deg)', visibility: 'hidden' },
        ],
        { duration: timing.fall, easing: FLAP_EASING, fill: 'both' },
      )
      const land = flapBottom.animate(
        [
          // Wartend hochkant und unsichtbar, erst mit Beginn des Aufschlags da.
          { transform: 'rotateX(90deg)', visibility: 'hidden' },
          { offset: 0.01, visibility: 'visible' },
          { transform: 'rotateX(0deg)', visibility: 'visible' },
        ],
        // Rastung als endDelay: Der Schritt ist erst nach dem vollen Takt fertig.
        { duration: timing.land, delay: timing.fall, endDelay: timing.step - timing.fall - timing.land, easing: FLAP_EASING, fill: 'both' },
      )
      fall.startTime = at
      land.startTime = at
      current = [fall, land]
      try {
        await land.finished
      } catch {
        break
      }
      // Schritt fertig: Rückwand übernimmt das neue Zeichen. Die Klappen liegen
      // jetzt deckungsgleich auf (oben weggefallen, unten aufgelegt), der Tausch
      // ist unsichtbar; die nächsten Animationen entstehen im selben Durchlauf.
      shown = step
      at += timing.step
    }
    flapping = false
    cancel()
    running = false
  }
</script>

<span class="cell">
  <!-- Rückwand: oben schon das neue Zeichen, unten noch das alte. -->
  <span class="half top"><span>{next}</span></span>
  <span class="half bottom"><span>{shown}</span></span>
  {#if flapping}
    <!-- Obere Klappe: obere Hälfte des alten Zeichens, fällt nach vorn. -->
    <span class="half top flap" bind:this={flapTop}><span>{shown}</span></span>
    <!-- Untere Klappe: untere Hälfte des neuen Zeichens, startet hochgeklappt. -->
    <span class="half bottom flap" bind:this={flapBottom} style:transform="rotateX(90deg)" style:visibility="hidden"><span>{next}</span></span>
  {/if}
  <span class="seam"></span>
</span>

<style>
  .cell {
    position: relative;
    display: inline-block;
    width: var(--cell-w);
    height: var(--cell-h);
    /* Spezifikation 4.2: Perspektive 4 × Zellhöhe. */
    perspective: calc(var(--cell-h) * 4);
    /* Zeichen ~78 % der Zellhöhe; breite Versalien (W, M) müssen ganz ins Feld passen. */
    font-size: min(calc(var(--cell-h) * 0.78), calc(var(--cell-w) * 0.94));
    font-weight: 700;
    color: var(--flap-fg, #f2ead8);
    background: var(--flap-bg, #0b0b0b);
    border-radius: 2px;
    box-shadow: 0 0 0 1px rgb(255 255 255 / 0.05);
    /* Größe steht fest: Zeichenwechsel lösen Layout und Neuzeichnen nur innerhalb des Felds aus. */
    contain: size layout style;
  }
  .half {
    position: absolute;
    left: 0;
    right: 0;
    height: 50%;
    overflow: hidden;
    background: var(--flap-bg, #0b0b0b);
    backface-visibility: hidden;
  }
  .half > span {
    position: absolute;
    left: 0;
    right: 0;
    height: var(--cell-h);
    line-height: var(--cell-h);
    text-align: center;
  }
  .top {
    top: 0;
    border-radius: 2px 2px 0 0;
    transform-origin: 50% 100%;
  }
  .bottom {
    bottom: 0;
    border-radius: 0 0 2px 2px;
    transform-origin: 50% 0%;
  }
  .bottom > span {
    top: calc(var(--cell-h) * -0.5);
  }
  /* Bewegte Klappen: dezente Kante (1 px Verlaufsschatten oben), damit die Drehung plastisch wirkt. */
  .flap {
    z-index: 2;
    /* Eigene Ebene nur, solange das Feld klappt (die Klappen gibt es nur dann). */
    will-change: transform;
    background-image: linear-gradient(rgb(255 255 255 / 0.06), transparent 1px);
  }
  /* Mittelnaht über allem: 1 px tiefschwarz, darunter 1 px Lichtkante der gefallenen Karte. */
  .seam {
    position: absolute;
    z-index: 3;
    left: 0;
    right: 0;
    top: calc(50% - 1px);
    height: 1px;
    background: #000;
    box-shadow: 0 1px 0 rgb(255 255 255 / 0.07);
    pointer-events: none;
  }
</style>
