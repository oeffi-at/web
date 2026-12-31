<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  BoardTram.svelte — Einbett-Stil „tram": der Wiener Bim-Haltestellen-
  anzeiger („Fahrgastinfoanzeige") mit dem Aufdruck „Linie" und „Abfahrt
  in Minuten", großer Liniennummer, Niederflur-Piktogramm, zweizeiligem
  Fahrtziel und großen Minuten. Drei Generationen:

  - rotes Kastl (ab etwa 2020) und dunkles am stahlblauen Mast (ab 2018): gelbe
    LED-Punktmatrix, Piktogramm eine Zeile hoch;
  - graues Kastl (älter): gelbe LCD-Segmente auf dunklem Grund,
    Piktogramm zwei Zeilen hoch.

  Darunter jeweils das weiße Haltestellenschild mit dem H-Zeichen.

  `bare`: nur der Anzeiger, ohne Schild/Hintergrund — für den kombinierten
  Stil (BoardMix.svelte), der Schild und Fußzeile selbst setzt.
-->
<script lang="ts">
  import DotMatrixPanel from './DotMatrixPanel.svelte'
  import StopPlate from './StopPlate.svelte'
  import DataStatus from './DataStatus.svelte'
  import { lineLabelCells } from './lineLabel'
  import EmbedAttribution from './EmbedAttribution.svelte'
  import type { BoardProps } from './board'
  import { pageBeat } from './beat.svelte'
  import type { MatrixRow, MatrixCell } from './matrix'
  import { fitText, balancedLines, textWidth, wrapText, transferGlyphs, GLYPH_WHEELCHAIR, GLYPH_ARRIVING, GLYPH_WARNING, GLYPH_SNOWFLAKE } from '#lib/embed/dotFont.js'
  import { t } from '#lib/i18n/index.js'

  let { bare = false, ...board }: BoardProps & { bare?: boolean } = $props()

  const LINE_W = 30
  const WHEEL_W = 14
  /** Rot/Blau (LED): Piktogramm in einfacher Größe, eine Zeile hoch. */
  const WHEEL_W_LED = WHEEL_W / 2
  const DEST_X = LINE_W + 3 + WHEEL_W + 3
  /** LED-Anzeiger: Piktogramm nur halb so breit, das Ziel rückt nach. */
  const DEST_X_LED = LINE_W + 3 + WHEEL_W_LED + 2
  const TIME_W = 24
  /** Schneeflocke (5 Punkte) plus Abstand zum Ziel. */
  const SNOW_W = 5 + 3
  /** Störungen blättern — höchstens so viele Blöcke auf einmal. */
  const MAX_DISRUPTION_GROUPS = 3
  /** Natürliche Höhe (height=auto) ohne `rows`: so viele Linien. */
  const AUTO_GROUPS = 3
  /** Innenabstand des Bildschirms in px (muss zu `.screen` passen). */
  const SCREEN_PAD = 6
  /** Außenabstand von `.stop` in px. */
  const STOP_PAD = 8

  /** Graues Kastl: LCD, großes Piktogramm. */
  const lcd = $derived(board.housing === 'grey')

  let cols = $state(0)
  let textRows = $state(0)
  let dotPitch = $state(0)
  /** Gemeinsamer Seitentakt (beat.svelte.ts), siehe board.ts pageBeatAt. */
  const page = $derived(pageBeat())

  /**
   * Wie die echten Anzeiger hat das Display nur so viele Module wie nötig:
   * eine einzige Linie ergibt ein kleines Display, nicht eine halbleere Tafel.
   */
  const wanted = $derived.by(() => {
    if (board.message) return { groups: 0, ticker: false, textRows: 1 }
    const cap = board.maxRows ?? (board.kind === 'disruptions' ? MAX_DISRUPTION_GROUPS : board.autoHeight || bare ? AUTO_GROUPS : Infinity)
    const groups = Math.max(1, Math.min(board.rows.length, cap))
    const ticker = board.ticker.length > 0
    return { groups, ticker, textRows: groups * 2 + (ticker ? 1 : 0) }
  })

  /**
   * Höhe des iframes und der Teile, deren Größe nicht vom Display abhängt
   * (Aufdruck oben, Schild + Fußzeile). Bewusst nicht Inhalt minus Display:
   * beim Schrumpfen meldet bind:offsetHeight die neue Höhe nicht verlässlich.
   */
  let stageHeight = $state(0)
  let printHeight = $state(0)
  let footHeight = $state(0)
  /** Unterer Gehäuserand (Schrauben) und Abstand zum Schild, px — siehe `.box`/`.content`. */
  const BOX_BOTTOM = 20
  const GAP = 6

  /**
   * Zeilen, die höchstens Platz hätten — aus der Bühnenhöhe, nicht aus der
   * aktuellen Displayhöhe, sonst schaukelt sich ein kurz zu kleiner Messwert
   * nach unten fest.
   */
  const fitRows = $derived.by(() => {
    // Natürliche Höhe: der iframe wächst mit, es gibt keine Grenze von außen.
    if (board.autoHeight || bare) return wanted.textRows
    if (dotPitch <= 0 || stageHeight <= 0 || footHeight <= 0) return textRows
    const chrome = printHeight + BOX_BOTTOM + GAP + footHeight
    return Math.max(1, Math.floor((stageHeight - STOP_PAD * 2 - chrome - SCREEN_PAD * 2) / (11 * dotPitch)))
  })

  const layout = $derived.by(() => {
    const ticker = wanted.ticker && fitRows >= 3
    const groupsFit = Math.max(1, Math.floor((fitRows - (ticker ? 1 : 0)) / 2))
    const limit = Math.min(groupsFit, wanted.groups)
    const pageCount = board.kind === 'disruptions' ? Math.max(1, Math.ceil(board.rows.length / limit)) : 1
    return { ticker, limit, pageCount }
  })

  /** Bildschirmhöhe passend zum Inhalt; schrumpft, wenn der iframe weniger Platz hat. */
  // Erst messen (Display füllt den Platz, das Panel ermittelt die Punktgröße
  // aus der Breite), dann auf die benötigte Höhe schrumpfen.
  // Passt nicht alles, endet das Display nach dem letzten ganzen Block statt mit einer Leerzeile.
  const shownRows = $derived(
    board.message ? 1 : Math.min(wanted.textRows, layout.limit * 2 + (layout.ticker ? 1 : 0)),
  )
  const screenHeightCss = $derived(dotPitch > 0 ? `${shownRows * 11 * dotPitch + SCREEN_PAD * 2}px` : '50vh')


  const rows = $derived.by((): MatrixRow[] => {
    if (cols === 0) return []
    if (board.message) return [{ cells: [{ text: fitText(board.message, cols - 2), x: 1, w: cols - 2 }] }]

    const out: MatrixRow[] = []
    const start = (page % layout.pageCount) * layout.limit
    const visible = board.rows.slice(start, start + layout.limit)
    const departures = board.kind === 'departures'
    const destX = departures ? (lcd ? DEST_X : DEST_X_LED) : LINE_W + 4
    const destW = cols - destX - (departures ? TIME_W + 3 : 1)

    visible.forEach((row, i) => {
      const line = row.lines[0] ?? ''
      // Klimatisiert: der Anzeiger zeigt nur die nächste Abfahrt, also zählt nur diese.
      const cool = departures && (row.airConditioneds[0] ?? false)
      const textW = cool ? destW - SNOW_W : destW
      const [first, second] = wrapText(transferGlyphs(row.text), textW)
      // Alles linksbündig, nur die Minuten rechts — das Piktogramm folgt direkt auf die Nummer.
      const label = lineLabelCells(line, 1, LINE_W, 3, 'left')
      const labelEnd = Math.max(...label.map((c) => c.x + Math.min(c.w, textWidth(c.text) * (c.scale ?? 1))))
      const cells: MatrixCell[] = [...label, { text: first, x: destX, w: textW }]
      if (cool) cells.push({ text: GLYPH_SNOWFLAKE, x: destX + Math.min(textWidth(first), textW) + 3, w: 5 })
      if (departures) {
        // Grau: Piktogramm doppelt groß über beide Zeilen; Rot/Blau:
        // eine Zeile hoch, unten bündig mit der Nummer (große Ziffer endet bei dy 3 + 14).
        if (row.barrierFree) {
          cells.push(
            lcd
              ? { text: GLYPH_WHEELCHAIR, x: Math.min(labelEnd + 2, destX - WHEEL_W - 2), w: WHEEL_W, scale: 2, dy: 2 }
              : { text: GLYPH_WHEELCHAIR, x: Math.min(labelEnd + 2, destX - WHEEL_W_LED - 2), w: WHEEL_W_LED, dy: 9 },
          )
        }
        const minutes = row.times[0] ?? 0
        cells.push(
          minutes <= 0
            ? { text: GLYPH_ARRIVING, x: cols - TIME_W - 1, w: TIME_W, align: 'right', dy: 6 }
            : { text: String(minutes), x: cols - TIME_W - 1, w: TIME_W, align: 'right', scale: 2, dy: 3 },
        )
      }
      out.push({ cells, divider: i > 0 })
      out.push({ cells: second ? [{ text: second, x: destX, w: textW }] : [] })
    })

    if (visible.length === 0) {
      const empty = t(departures ? 'embed.noDepartures' : 'embed.noDisruptions')
      for (const line of balancedLines(empty, cols - 2)) out.push({ cells: [{ text: line, x: 1, w: cols - 2, align: 'center' }] })
    }
    if (layout.ticker) {
      while (out.length < textRows - 1) out.push({ cells: [] })
      out.push({ cells: [], divider: true, ticker: board.ticker.map((alert) => `${GLYPH_WARNING} ${alert.text}`).join('   +++   ') })
    }
    return out
  })
</script>

<div class="stop {board.housing}" class:auto={board.autoHeight} class:bare class:dark={board.dark} bind:clientHeight={stageHeight}>
  <div class="content">
    <div class="box">
      <div class="print" aria-hidden="true" bind:offsetHeight={printHeight}>
        <span>{t('embed.legendLine')}</span>
        <span>{board.kind === 'departures' ? t('embed.housingMinutes') : t('embed.alertLabel')}</span>
      </div>
      <div class="screen" class:lcd style:height={screenHeightCss}>
        <DotMatrixPanel variant={lcd ? 'lcd' : 'tram'} {rows} bind:cols bind:textRows bind:dotPitch targetCols={150} minTextRows={1} valign={board.rows.length === 0 && !board.message ? 'center' : 'top'} />
      </div>
      <i class="screw left"></i><i class="screw right"></i>
    </div>

    {#if !bare}
      <div class="foot" bind:offsetHeight={footHeight}>
        <StopPlate name={board.title} sign="h" dark={board.dark} />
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
            {row.lines.join(', ')} — {row.text}{#if row.times.length > 0}: {row.times[0] <= 0 ? t('monitor.now') : t('monitor.minutes', { count: row.times[0] })}{/if}{#if row.barrierFree}, {t('monitor.barrierFree')}{/if}{#if row.airConditioneds[0]}, {t('monitor.airConditioned')}{/if}
          </li>
        {/each}
      </ul>
      {#each board.ticker as alert}<p>{t('embed.alertLabel')}: {alert.text}</p>{/each}
    {/if}
  </div>
</div>

<style>
  .stop {
    --housing: #e2001a;
    --housing-edge: #b50014;
    --print: #fff;
    height: 100vh;
    box-sizing: border-box;
    overflow: hidden;
    padding: 8px;
    background: linear-gradient(#cfd5da, #e4e8eb);
  }
  /* Umgebung dunkel (theme), die Anzeige selbst bleibt unverändert. */
  .stop.dark {
    background: linear-gradient(#1c2023, #121517);
  }
  .stop.auto {
    height: auto;
  }
  .stop.bare {
    height: auto;
    padding: 0;
    background: none;
  }
  /* `blue` (ID bleibt für bestehende Einbettungen): die Generation am stahlblauen
     Mast — der Rahmen des Anzeigers selbst ist dunkel, nicht blau. */
  .stop.blue {
    --housing: #2c3038;
    --housing-edge: #1c1f25;
  }
  .stop.grey {
    --housing: #c9cccd;
    --housing-edge: #aeb1b3;
    --print: #1d1d1b;
  }
  /* Graues Kastl: „Linie"/„Abfahrt in Minuten" als aufgeklebte Etiketten. */
  .stop.grey .print span {
    padding: 1px 4px;
    background: #dcdedf;
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.12);
  }
  .content,
  .foot {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .box {
    position: relative;
    min-height: 0;
    display: flex;
    flex-direction: column;
    padding: 0 clamp(8px, 2.6vw, 18px) 20px;
    border-radius: 6px;
    background: linear-gradient(var(--housing), var(--housing-edge));
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.25);
  }
  .print {
    flex-shrink: 0;
    display: flex;
    justify-content: space-between;
    padding: clamp(4px, 1.2vw, 8px) 4px;
    color: var(--print);
    font: 500 clamp(10px, 2.4vw, 15px) / 1.1 'Inter Variable', Inter, system-ui, sans-serif;
  }
  .screen {
    min-height: 0;
    padding: 6px;
    border-radius: 2px;
    background: linear-gradient(90deg, #1a1e19, #121511 12%, #121511 88%, #1a1e19);
    box-shadow: inset 0 0 0 2px #2b2f2a, inset 0 3px 10px rgba(0, 0, 0, 0.8);
  }
  .screen.lcd {
    background: #0c0d0b;
    box-shadow: inset 0 0 0 2px #2a2c2a, inset 0 3px 10px rgba(0, 0, 0, 0.8);
  }
  .screw {
    position: absolute;
    bottom: 6px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 35%, #f4f4f4, #9b9b9b 70%);
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
  }
  .screw.left {
    left: 26%;
  }
  .screw.right {
    right: 26%;
  }
  .credit {
    flex-shrink: 0;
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
