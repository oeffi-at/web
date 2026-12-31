<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  BoardUBahn.svelte — Wiener U-Bahn-Bahnsteiganzeiger, eine Anzeige je
  Bahnsteig (Linie + Richtung) mit den nächsten zwei Zügen, gelb in
  Versalien. Links „Gleis 2" hinter einem Trennstrich, rechts die Minuten;
  „_" davor kennzeichnet auf U1–U4 barrierefreie Züge (V-/X-Wagen), „*"
  einen einfahrenden Zug. Störungen erscheinen wie am Bahnsteig im Wechsel
  als zentrierter zweizeiliger Text.

  - `led`: aktuelle LED-Anzeiger, „Gleis" digital auf der Matrix.
  - `segment`: ältere LCD-Anzeiger (U3) mit einem graugrünen Rechteckfeld je
    Zeichen, „Gleis 2" aufgedruckt. Die Zeichen bestehen aus den feinen
    LCD-Segmenten der echten U3-Anzeiger („öffi Segments", abgeleitet von
    WU3 Segments, SIL OFL 1.1 — siehe #lib/embed/u3Segments.ts).

  `bare`: nur die Anzeigen, ohne Schild/Hintergrund (für BoardMix.svelte).
-->
<script lang="ts">
  import DotMatrixPanel from './DotMatrixPanel.svelte'
  import StopPlate from './StopPlate.svelte'
  import UBahnStationSign from './UBahnStationSign.svelte'
  import DataStatus from './DataStatus.svelte'
  import EmbedAttribution from './EmbedAttribution.svelte'
  import type { BoardProps } from './board'
  import { pageBeat } from './beat.svelte'
  import { segmentPitch, UBAHN_UNIT_DOTS, SEGMENT_PRINT_UNITS, SEGMENT_FIELDS, type MatrixRow, type MatrixCell } from './matrix'
  import { fitText, balancedLines, wrapText, textWidth, transferGlyphs, MONO_CELL, monoWrap, GLYPH_SNOWFLAKE } from '#lib/embed/dotFont.js'
  import { marksBarrierFree, ubahnCountdown, type BoardRow } from '#lib/embed/rows.js'
  import { lineColor, lineTextColor } from '#lib/lineColor.js'
  import { t } from '#lib/i18n/index.js'

  let { variant, bare = false, ...board }: BoardProps & { variant: 'led' | 'segment'; bare?: boolean } = $props()

  /** LED: Spalte für „Gleis"/Nummer, Trennstrich, Textbeginn, Minutenfeld (Punkte). */
  const LABEL_W = 24
  const BAR_X = 26
  const TEXT_X = 30
  const TIME_W = 16
  /** Schneeflocke (5 Punkte) plus Abstand zum Ziel. */
  const SNOW_W = 5 + 3
  /** „*" ist 5 Punkte breit; ein Zeichenschritt sind 6 Punkte (Glyphe + Abstand). */
  const STAR_W = 5
  const STAR_STEP = 6
  /** Höhe einer Anzeige in Punkten: zwei Zeilen plus Rand. */
  const UNIT_DOTS = UBAHN_UNIT_DOTS
  const UNIT_GAP = 8
  /** „U-Bahn alt": Breite des Druckfelds samt Abstand, in Anzeigenhöhen (siehe `.print`). */
  const PRINT_UNITS = SEGMENT_PRINT_UNITS
  /** Innenabstand des Bildschirms links + rechts (siehe `.screen`). */
  const SCREEN_PAD_X = 8
  const STOP_PAD = 8

  let cols = $state(0)
  let dotPitch = $state(0)
  /**
   * Breite eines Bildschirms in px — hängt nur von der Breite des iframes ab,
   * nicht von der Höhe. Bewusst von allen `.screen` (Meldung, Anzeigen,
   * Leerzustand) gebunden: Sie sind gleich breit, und welcher gerade
   * gerendert wird, liefert den Wert.
   */
  let screenWidth = $state(0)
  /** Gemeinsamer Seitentakt (beat.svelte.ts): beide Hälften von „Wiener Mix" wechseln gleichzeitig. */
  const phase = $derived(pageBeat())

  let stageHeight = $state(0)
  /** Schild + Fußzeile: unabhängig davon, wie viele Anzeigen gerade zu sehen sind. */
  let footHeight = $state(0)

  const upper = (text: string) => transferGlyphs(text).toUpperCase()


  /** „U-Bahn alt": Punktabstand geschlossen aus der Breite, ohne Rückkopplung über das Druckfeld. */
  const segPitch = $derived(variant === 'segment' ? segmentPitch(screenWidth - SCREEN_PAD_X, UNIT_DOTS, PRINT_UNITS) : 0)
  /** Höhe des Bildschirms einer Anzeige in px (nach dem ersten Messen genau, vorher geschätzt). */
  const unitPx = $derived(segPitch > 0 ? UNIT_DOTS * segPitch : dotPitch > 0 ? UNIT_DOTS * dotPitch : 56)
  /** Gehäuse um den Bildschirm: 5px oben + 5px Abstand + 8px Edelstahlband (siehe `.housing`). */
  const HOUSING_PX = 18
  const unitPitchPx = $derived(unitPx + HOUSING_PX + UNIT_GAP)

  /**
   * Wie viele Anzeigen untereinander passen — nur aus Größen, die nicht von
   * der Zahl der gezeigten Anzeigen abhängen, sonst schaukelt sich die
   * Messung beim Schrumpfen fest.
   */
  /** Natürliche Höhe (height=auto) ohne `rows`: so viele Bahnsteige. */
  const AUTO_UNITS = 4

  const fit = $derived.by(() => {
    if (board.autoHeight || bare) return AUTO_UNITS
    if (stageHeight <= 0 || footHeight <= 0) return 3
    return Math.max(1, Math.floor((stageHeight - STOP_PAD * 2 - footHeight) / unitPitchPx))
  })
  const limit = $derived(board.maxRows === null ? fit : Math.min(fit, board.maxRows))
  const pageCount = $derived(Math.max(1, Math.ceil(board.rows.length / limit)))
  // Abfahrten: nur die nächsten Bahnsteige; Störungen: durchblättern.
  const visible = $derived(
    board.kind === 'disruptions'
      ? board.rows.slice((phase % pageCount) * limit, (phase % pageCount) * limit + limit)
      : board.rows.slice(0, limit),
  )

  function alertsFor(row: BoardRow) {
    const line = row.lines[0]
    return board.ticker.filter((a) => a.lines.length === 0 || (line !== undefined && a.lines.includes(line)))
  }

  /** `null` = Abfahrten zeigen, sonst der Störungstext, der gerade an der Reihe ist. */
  function messageFor(row: BoardRow): string | null {
    if (board.kind === 'disruptions') return row.text
    const alerts = alertsFor(row)
    if (alerts.length === 0) return null
    const step = phase % (alerts.length + 1)
    return step === 0 ? null : alerts[step - 1].text
  }

  function labelFor(row: BoardRow): { caption: string; value: string } {
    // „Gleis" gibt es nur bei der U-Bahn; Bus/Bim an derselben Station zeigen ihre Linie.
    if (board.kind === 'departures' && row.platform && /^U\d/.test(row.lines[0] ?? '')) {
      return { caption: 'Gleis', value: row.platform }
    }
    return { caption: t('embed.legendLine'), value: row.lines[0] ?? '' }
  }

  // ── LED: alles auf der Matrix ───────────────────────────────────────────
  function ledRows(row: BoardRow): MatrixRow[] {
    if (cols === 0) return []
    const label = labelFor(row)
    const bars = [{ x: BAR_X, h: 20 }]
    const left: MatrixCell[] = [{ text: fitText(label.caption, LABEL_W), x: 1, w: LABEL_W, align: 'center' }]
    const leftB: MatrixCell[] = [{ text: fitText(label.value, LABEL_W), x: 1, w: LABEL_W, align: 'center' }]
    const message = messageFor(row)
    if (message !== null) {
      const w = cols - TEXT_X - 1
      const [first, second] = wrapText(upper(message), w)
      return [
        { cells: [...left, { text: first, x: TEXT_X, w, align: 'center' }], bars },
        { cells: [...leftB, ...(second ? [{ text: second, x: TEXT_X, w, align: 'center' as const }] : [])] },
      ]
    }
    const destW = cols - TEXT_X - TIME_W - 3
    const train = (i: number): MatrixCell[] => {
      const dest = row.destinations[i]
      const minutes = row.times[i]
      if (dest === undefined || minutes === undefined) return []
      const marked = marksBarrierFree(row.lines[0] ?? '') && (row.barrierFrees[i] ?? false)
      // Einfahrt: „*" wandert zwischen den letzten zwei Zeichenpositionen.
      const lastX = cols - 1 - STAR_W
      const time: MatrixCell =
        minutes <= 0
          ? { text: '*', x: lastX - STAR_STEP, w: STAR_W, alternate: { dx: STAR_STEP } }
          : { text: ubahnCountdown(minutes, marked).trimStart(), x: cols - TIME_W - 1, w: TIME_W, align: 'right' }
      // Klimatisiert (öffi-Ergänzung): Schneeflocke direkt hinter dem Ziel dieses Zuges.
      if (!(row.airConditioneds[i] ?? false)) return [{ text: fitText(upper(dest), destW), x: TEXT_X, w: destW }, time]
      const textW = destW - SNOW_W
      const fitted = fitText(upper(dest), textW)
      return [
        { text: fitted, x: TEXT_X, w: textW },
        { text: GLYPH_SNOWFLAKE, x: TEXT_X + Math.min(textWidth(fitted), textW) + 3, w: 5 },
        time,
      ]
    }
    return [
      { cells: [...left, ...train(0)], bars },
      { cells: [...leftB, ...train(1)] },
    ]
  }

  // ── Zeichenfelder: Text in festen Feldern, „Gleis" aufgedruckt ─────────
  // Genau 20 Felder wie am echten Anzeiger (segmentPitch); nie mehr, falls das Raster Luft hat.
  const fields = $derived(Math.min(SEGMENT_FIELDS, Math.floor(cols / MONO_CELL)))

  /**
   * Hinweis im Vollformat wie am echten Anzeiger: über beide Zeilen auf alle
   * 20 Felder, wortweise umbrochen und je Zeile zentriert. Immer zwei Zeilen,
   * damit auch die leere Zeile ihr Feldraster zeigt.
   */
  function segmentMessage(text: string): MatrixRow[] {
    // Über das tatsächlich gezeichnete Feldraster zentrieren (ohne „Gleis"-Aufdruck bleiben rechts Felder übrig).
    const shown = Math.max(1, Math.floor(cols / MONO_CELL))
    let wrapped = monoWrap(upper(text), shown)
    // Passt alles in eine Zeile, trotzdem an der ausgewogensten Wortgrenze auf beide Zeilen verteilen:
    // so steht der Hinweis auch senkrecht mittig im Zwei-Zeilen-Anzeiger.
    if (wrapped.length === 1) {
      const words = wrapped[0].split(' ')
      let best = -1
      let bestGap = Infinity
      for (let k = 1; k < words.length; k++) {
        const gap = Math.abs([...words.slice(0, k).join(' ')].length - [...words.slice(k).join(' ')].length)
        if (gap < bestGap) [best, bestGap] = [k, gap]
      }
      if (best > 0) wrapped = [words.slice(0, best).join(' '), words.slice(best).join(' ')]
    }
    const lines = wrapped.map((line): MatrixRow => {
      const start = Math.floor((shown - [...line].length) / 2)
      return { cells: [{ text: line, x: start * MONO_CELL, w: shown * MONO_CELL }] }
    })
    while (lines.length < 2) lines.push({ cells: [] })
    return lines
  }

  function segmentRows(row: BoardRow): MatrixRow[] {
    if (fields === 0) return []
    const message = messageFor(row)
    if (message !== null) return segmentMessage(message)
    const destFields = fields - 4
    const train = (i: number): MatrixCell[] => {
      const dest = row.destinations[i]
      const minutes = row.times[i]
      if (dest === undefined || minutes === undefined) return []
      const marked = marksBarrierFree(row.lines[0] ?? '') && (row.barrierFrees[i] ?? false)
      // Einfahrt: „*" springt zwischen dem vorletzten und letzten Zeichenfeld.
      const time: MatrixCell =
        minutes <= 0
          ? { text: '*', x: (fields - 2) * MONO_CELL, w: MONO_CELL, alternate: { dx: MONO_CELL } }
          : { text: ubahnCountdown(minutes, marked), x: (fields - 3) * MONO_CELL, w: 3 * MONO_CELL }
      if (!(row.airConditioneds[i] ?? false)) return [{ text: [...upper(dest)].slice(0, destFields).join(''), x: 0, w: destFields * MONO_CELL }, time]
      // Klimatisiert: Schneeflocke im Zeichenfeld nach einem Leerfeld hinter dem Ziel.
      const chars = [...upper(dest)].slice(0, destFields - 2)
      return [
        { text: chars.join(''), x: 0, w: chars.length * MONO_CELL },
        { text: GLYPH_SNOWFLAKE, x: (chars.length + 1) * MONO_CELL, w: MONO_CELL },
        time,
      ]
    }
    return [{ cells: train(0) }, { cells: train(1) }]
  }

  const hasUBahn = $derived(board.kind === 'departures' && board.rows.some((r) => r.lines.some((l) => /^U\d/.test(l))))
  /** U-Bahn-Linien der Station, sortiert — für Farbe und Kennungen am Stationsschild. */
  const stationLines = $derived(
    [...new Set(board.rows.flatMap((r) => r.lines).filter((l) => /^U\d$/.test(l)))].sort(),
  )
  /** Linienkennung neben jeder Anzeige, damit „Gleis 2" von U1 und U4 unterscheidbar bleibt. */
  const showLineTag = $derived(board.kind === 'departures')
</script>

<div class="platform" class:auto={board.autoHeight} class:bare class:dark={board.dark} bind:clientHeight={stageHeight}>
  <div class="content">
    {#if board.message}
      <div class="unit">
        <div class="housing">
          <div class="screen" class:lcd={variant === 'segment'} style:height="{unitPx}px" bind:clientWidth={screenWidth}>
            <DotMatrixPanel
              variant={variant === 'segment' ? 'segment' : 'led'}
              rows={variant === 'segment'
                ? segmentMessage(board.message)
                : [{ cells: [{ text: fitText(upper(board.message), Math.max(0, cols - 2)), x: 1, w: Math.max(0, cols - 2) }] }]}
              bind:cols
              bind:dotPitch
              targetCols={150}
              minTextRows={1}
              valign="top"
              pitch={segPitch}
            />
          </div>
        </div>
      </div>
    {:else}
      <div class="units">
        {#each visible as row (row.key)}
          {@const label = labelFor(row)}
          <div class="unit">
            {#if showLineTag}
              <span class="line-tag" style:background-color={lineColor(row.lines[0] ?? '')} style:color={lineTextColor(row.lines[0] ?? '')}>{row.lines[0]}</span>
            {/if}
            <div class="housing">
              <div class="screen" class:lcd={variant === 'segment'} style:height="{unitPx}px" bind:clientWidth={screenWidth}>
                {#if variant === 'segment'}
                  <div class="print" class:right={board.side === 'right'} style:--unit="{unitPx}px">
                    <span class="caption">{label.caption}</span>
                    <span class="value">{label.value}</span>
                  </div>
                {/if}
                <div class="matrix-area">
                  <DotMatrixPanel
                    variant={variant === 'segment' ? 'segment' : 'led'}
                    rows={variant === 'segment' ? segmentRows(row) : ledRows(row)}
                    bind:cols
                    bind:dotPitch
                    targetCols={variant === 'segment' ? 132 : 150}
                    minTextRows={1}
                    valign="top"
                    pitch={segPitch}
                  />
                </div>
              </div>
            </div>
          </div>
        {:else}
          <div class="unit">
            <div class="housing">
              <div class="screen" class:lcd={variant === 'segment'} style:height="{unitPx}px" bind:clientWidth={screenWidth}>
                <div class="matrix-area">
                  <DotMatrixPanel
                    variant={variant === 'segment' ? 'segment' : 'led'}
                    rows={variant === 'segment'
                      ? segmentMessage(t(board.kind === 'departures' ? 'embed.noDepartures' : 'embed.noDisruptions'))
                      : balancedLines(upper(t(board.kind === 'departures' ? 'embed.noDepartures' : 'embed.noDisruptions')), cols).map((line): MatrixRow => ({ cells: [{ text: line, x: 0, w: cols, align: 'center' }] }))}
                    bind:cols
                    bind:dotPitch
                    targetCols={150}
                    minTextRows={1}
                    valign="center"
                    pitch={segPitch}
                  />
                </div>
              </div>
            </div>
          </div>
        {/each}
      </div>
    {/if}

    {#if !bare}
      <div class="foot" bind:offsetHeight={footHeight}>
        {#if hasUBahn}
          <UBahnStationSign name={board.title} lines={stationLines} dark={board.dark} />
        {:else}
          <StopPlate name={board.title} dark={board.dark} />
        {/if}
        <p class="credit">
          <a href={board.homeHref} target="_blank" rel="noopener">öffi.at</a>
        {#if board.updatedAt || board.refreshFailed}· <DataStatus updatedAt={board.updatedAt} failed={board.refreshFailed} dark={board.dark} />{/if}
        · <EmbedAttribution licenseHref={board.licenseHref} extra={board.extraAttribution} />
        </p>
      </div>
    {/if}
  </div>

  <div class="sr-only">
    <h1>{board.title}</h1>
    {#if board.message}
      <p>{board.message}</p>
    {:else}
      <ul>
        {#each board.rows.slice(0, board.maxRows ?? 12) as row (row.key)}
          <li>
            {row.lines.join(', ')}{#if row.platform}, Gleis {row.platform}{/if} — {row.text}{#if row.times.length > 0}: {row.times
                .slice(0, 2)
                .map((m) => (m <= 0 ? t('monitor.now') : t('monitor.minutes', { count: m })))
                .join(', ')}{/if}{#if row.airConditioneds[0]}, {t('monitor.airConditioned')}{/if}
          </li>
        {/each}
      </ul>
      {#each board.ticker as alert}<p>{t('embed.alertLabel')}: {alert.text}</p>{/each}
    {/if}
  </div>
</div>

<style>
  .platform.dark {
    background: linear-gradient(#1c2023, #121517);
  }
  .platform.auto {
    height: auto;
  }
  .platform.bare {
    height: auto;
    padding: 0;
    background: none;
  }
  .platform {
    height: 100vh;
    box-sizing: border-box;
    overflow: hidden;
    padding: 8px;
    background: linear-gradient(#e9ebec, #d3d7da);
  }
  .content,
  .units,
  .foot {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .foot {
    gap: 6px;
  }
  .unit {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  /* Feste Breite: alle Anzeigen müssen gleich breit sein (gemeinsames Punktraster). */
  .line-tag {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 30px;
    overflow: hidden;
    border-radius: 4px;
    color: #fff;
    font: 800 12px/1 'Inter Variable', Inter, system-ui, sans-serif;
    letter-spacing: -0.02em;
  }
  /* Schwarzes Gehäuse mit Edelstahlband unten, wie über den Bahnsteigen. */
  .housing {
    flex: 1;
    min-width: 0;
    padding: 5px 8px 0;
    border-radius: 10px 10px 4px 4px;
    background: #0d0d0e;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  }
  .housing::after {
    content: '';
    display: block;
    height: 8px;
    margin: 5px -8px 0;
    border-radius: 0 0 4px 4px;
    background: linear-gradient(#e2e5e7, #a7abae 60%, #8c9093);
  }
  .screen {
    display: flex;
    align-items: stretch;
    padding: 0 4px;
    border-radius: 4px;
    background: #0b0c0a;
    box-shadow: inset 0 0 0 1px #1d1f1c, inset 0 2px 6px rgba(0, 0, 0, 0.8);
  }
  /* LCD-Anzeiger: dunkle Stege zwischen den graugrünen Zeichenfeldern. */
  .screen.lcd {
    background: #2a282b;
  }
  .matrix-area {
    flex: 1;
    min-width: 0;
  }
  /* Aufgedrucktes „Gleis 2" der älteren Anzeiger, mit gelbem Trennstrich. */
  /*
   * Feste Breite (1 Anzeigenhöhe + 0,12 Abstand = PRINT_UNITS): Hinge die
   * Breite vom Inhalt ab, könnte sie den Punktabstand nicht mehr vorab
   * bestimmen (siehe segmentPitch in matrix.ts). Platz für „Gleis" und
   * dreistellige Linien („13A").
   */
  .print {
    flex-shrink: 0;
    box-sizing: border-box;
    width: var(--unit);
    white-space: nowrap;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0;
    padding: 0 calc(var(--unit) * 0.14) 0 calc(var(--unit) * 0.06);
    margin-right: calc(var(--unit) * 0.12);
    border-right: max(2px, calc(var(--unit) * 0.035)) solid #f5cd1a;
    color: #f5cd1a;
    font-family: 'Arial Narrow', 'Roboto Condensed', 'Helvetica Neue', Arial, sans-serif;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.03em;
  }
  /* Aufdruck rechts (Blick von der anderen Bahnsteigseite): Minuten stehen dann direkt davor. */
  .print.right {
    order: 2;
    padding: 0 calc(var(--unit) * 0.06) 0 calc(var(--unit) * 0.14);
    margin-right: 0;
    margin-left: calc(var(--unit) * 0.12);
    border-right: none;
    border-left: max(2px, calc(var(--unit) * 0.035)) solid #f5cd1a;
  }
  .caption {
    font-size: calc(var(--unit) * 0.26);
  }
  .value {
    font-size: calc(var(--unit) * 0.5);
    font-weight: 400;
  }
  .credit {
    margin: 0;
    font: 500 10px/1.2 system-ui, sans-serif;
    color: #4f5559;
    /* Umbrechen statt abschneiden: öffi-Link und Quellenvermerk sind Pflicht (siehe /lizenzen). */
  }
  .dark .credit {
    color: #9aa3a9;
  }
  .credit a {
    color: inherit;
    font-weight: 700;
    text-decoration: none;
  }
</style>
