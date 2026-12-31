<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  BoardFlughafen.svelte — Einbett-Stil „flughafen“, nach dem Vorbild der
  früheren Fallblattanzeiger an Flughäfen (Vorlage: Fotos vom Flughafen
  Wien): schwarze Tafel, Zeichen in festen Klappfeldern, schräg gestellte
  gelbe zweisprachige Spaltenköpfe, zwei Lampen je Zeile, Uhrzeiten
  vierstellig ohne Doppelpunkt, Uhr als eigenes Klappmodul. Nur Anmutung
  und Aufbau sind nachgebildet: keine Logos, kein Flugzeugsymbol, keine
  Hausfarben (siehe docs/EMBED_STYLES.md).

  Spalten wie an der Wiener Abflugtafel: Linie · Zeit · Hinweis · Steig ·
  Nach. Die Feldzahl hängt an der Breite (flapLayout), die Felder wachsen
  mit. Hinweise stehen als „STÖRUNG“ in der Hinweisspalte und im Wortlaut
  in der Hinweiszeile unten (öffi-Ergänzung), Zeile für Zeile im Seitentakt.

  ÖBB-Züge (Zugnummer, „über“-Halte) wechseln im Seitentakt zwischen zwei
  Ansichten, wie Tafeln mit Zwischenhalten: erst Ziel und Hinweis, dann
  „ÜBER …“ (so viele Halte, wie ganz passen) und die Zugnummer in der
  Hinweisspalte. Schmal fehlt die Hinweisspalte, dort nur „ÜBER …“.
  Die übrigen Zeilen bleiben stehen.
-->
<script lang="ts">
  import { t } from '#lib/i18n/index.js'
  import { flapLayout, flapLines, flapTime } from '#lib/embed/flap.js'
  import type { BoardDeparture } from '#lib/embed/rows.js'
  import { viaText } from '#lib/timetable.js'
  import DataStatus from './DataStatus.svelte'
  import EmbedAttribution from './EmbedAttribution.svelte'
  import FlapText from './FlapText.svelte'
  import { pageBeat } from './beat.svelte'
  import { boardRowCount, type BoardProps } from './board'

  let board: BoardProps = $props()

  let width = $state(0)
  let listHeight = $state(0)

  // Aus allen Abfahrten statt den sichtbaren, sonst hinge die Spaltenbreite an der Zeilenzahl.
  const longestLine = $derived(board.departures.reduce((max, d) => Math.max(max, d.line.length), 0))
  const layout = $derived(flapLayout(width, longestLine))
  const pad = $derived(Math.max(8, width * 0.02))
  const lampsW = $derived(Math.max(16, width * 0.03))
  /** Ein Feld samt Abstand zum nächsten; Spalten (und die Lampen) trennt ein leeres Feld. */
  const step = $derived(width > 0 ? (width - 2 * pad - lampsW) / (layout.total + 1) : 10)
  // Gerade ganze Pixel: Die beiden Hälften eines Zeichens werden getrennt auf Pixel gesetzt;
  // bei halben Pixeln verrutschen sie gegeneinander und der Mittelspalt wirkt wie ein Strich.
  // Zellverhältnis 5:7 (Spezifikation 3.1).
  const cellH = $derived(Math.max(2, Math.round((step * 0.9 * 1.4) / 2) * 2))
  const rowH = $derived(Math.round(cellH * 1.22))

  const visible = $derived(board.departures.slice(0, boardRowCount(!!board.autoHeight, board.maxRows, listHeight, rowH)))

  /** Erste Spalte je Tafelspalte (ein leeres Feld trennt die Spalten), für den Startversatz der Klappen. */
  const columns = $derived.by(() => {
    const time = layout.line + 1
    const remarkCol = time + layout.time + 1
    const gate = remarkCol + (layout.remark > 0 ? layout.remark + 1 : 0)
    return { line: 0, time, remark: remarkCol, gate, destination: gate + layout.gate + 1 }
  })

  function remark(dep: BoardDeparture): string {
    if (dep.alert) return t('embed.flapAlert')
    if (dep.countdown <= 0) return t('embed.flapNow')
    if (dep.scheduledOnly) return t('embed.flapScheduled')
    return ''
  }

  const hasTrainInfo = (dep: BoardDeparture): boolean => !!dep.trainNumber || !!dep.via?.length
  /** Zweite Ansicht der Zugzeilen (ungerader Seitentakt). */
  const trainPage = $derived(visible.some(hasTrainInfo) ? pageBeat() % 2 === 1 : false)

  /** Zugnummer passend für die Hinweisspalte: Leerzeichen fallen weg, wenn es sonst nicht passt. */
  function trainNumberText(dep: BoardDeparture, cells: number): string {
    const nr = dep.trainNumber ?? ''
    return nr.length > cells ? nr.replace(/\s+/g, '') : nr
  }

  /** „über …“ mit bis zu drei Halten (Klartext für Bildschirmleser). */
  function viaLine(dep: BoardDeparture): string {
    return dep.via?.length ? t('monitor.trainsVia', { stops: viaText(dep.via) }) : ''
  }

  /** „über …“ nur mit den Halten, die ganz ins Feld passen (mindestens einer, der dann abgeschnitten wird). */
  function viaFitting(via: readonly string[], cells: number): string {
    for (let n = Math.min(3, via.length); n > 1; n--) {
      const text = t('monitor.trainsVia', { stops: viaText(via, n) })
      if (text.length <= cells) return text
    }
    return t('monitor.trainsVia', { stops: viaText(via, 1) })
  }

  function destinationText(dep: BoardDeparture): string {
    if (!trainPage || !hasTrainInfo(dep)) return dep.destination
    if (dep.via?.length) return viaFitting(dep.via, layout.destination)
    // Ohne Halte: schmal (ohne Hinweisspalte) steht die Zugnummer im Ziel, sonst bleibt das Ziel.
    return layout.remark > 0 ? dep.destination : (dep.trainNumber ?? dep.destination)
  }

  function remarkText(dep: BoardDeparture): string {
    if (trainPage && dep.trainNumber) return trainNumberText(dep, layout.remark)
    return remark(dep)
  }

  /** Hinweiszeile: alle Hinweise wortweise umbrochen, zwei Zeilen je Seitentakt. */
  const noticeLines = $derived(board.ticker.flatMap((a) => flapLines(a.text, layout.total)))
  const noticePages = $derived(Math.max(1, Math.ceil(noticeLines.length / 2)))
  const noticePage = $derived(noticeLines.length > 2 ? pageBeat() % noticePages : 0)
  const noticeShown = $derived(noticeLines.slice(noticePage * 2, noticePage * 2 + 2))

  const messageLines = $derived(board.message ? flapLines(board.message, layout.total).slice(0, 3) : [])
  const emptyLines = $derived(flapLines(t('embed.noDepartures'), layout.total))

  const heads = $derived(
    [
      { de: 'Linie', en: 'Line', cells: layout.line },
      { de: 'Zeit', en: 'Time', cells: layout.time },
      ...(layout.remark > 0 ? [{ de: 'Hinweis', en: 'Remarks', cells: layout.remark }] : []),
      { de: 'Steig', en: 'Gate', cells: layout.gate },
      { de: 'Nach', en: 'To', cells: layout.destination },
    ],
  )
</script>

<div
  class="flughafen"
  class:auto={board.autoHeight}
  bind:clientWidth={width}
  style:--pad="{pad}px"
  style:--lamps="{lampsW}px"
  style:--step="{step}px"
  style:--cell-w="{step * 0.9}px"
  style:--cell-gap="{step * 0.1}px"
  style:--cell-h="{cellH}px"
  style:--row-h="{rowH}px"
>
  <header>
    <a class="station" href={board.homeHref} target="_blank" rel="noopener">
      <h1 class="sr-only">{board.title}</h1>
      <FlapText text={board.title} cells={Math.max(4, layout.total - 7)} />
    </a>
    <span class="clock" role="timer" aria-label={board.clock}>
      <FlapText text={flapTime(board.clock)} cells={4} column={layout.total - 4} />
    </span>
  </header>

  <div class="heads" aria-hidden="true">
    {#each heads as head (head.de)}
      <span class="head" style:--cells={head.cells}><span lang="de">{head.de}</span><i lang="en">{head.en}</i></span>
    {/each}
  </div>

  <div class="list" bind:clientHeight={listHeight}>
    {#if board.message || visible.length === 0}
      <div class="notice-lines">
        {#each board.message ? messageLines : emptyLines as line, i (i)}
          <div class="row text-row"><FlapText text={line} cells={layout.total} /></div>
        {/each}
      </div>
      <p class="sr-only">{board.message ?? t('embed.noDepartures')}</p>
    {:else}
      <ol>
        <!-- Nach Position statt nach Abfahrt: Eine Tafel verschiebt keine Zeilen, die Felder klappen auf ihrem Platz um. -->
        {#each visible as dep, i (i)}
          <li>
            <a class="row" href={board.homeHref} target="_blank" rel="noopener">
              <span class="lamps" class:on={dep.countdown <= 2} class:blink={dep.countdown <= 0} aria-hidden="true"><span></span><span></span></span>
              <FlapText text={dep.line} cells={layout.line} column={columns.line} />
              <FlapText text={flapTime(dep.time)} cells={layout.time} column={columns.time} class="accent" />
              {#if layout.remark > 0}<FlapText text={remarkText(dep)} cells={layout.remark} column={columns.remark} />{/if}
              <FlapText text={dep.platform ?? ''} cells={layout.gate} column={columns.gate} />
              <FlapText text={destinationText(dep)} cells={layout.destination} column={columns.destination} />
              <span class="sr-only">
                {dep.line}, {dep.time}{dep.scheduledOnly ? ` (${t('embed.scheduledOnly')})` : ''}, {dep.destination}{dep.trainNumber ? `, ${dep.trainNumber}` : ''}{dep.via?.length ? `, ${viaLine(dep)}` : ''}{dep.platform ? `, ${t('embed.platformLabel', { platform: dep.platform })}` : ''}{dep.alert ? `, ${t('embed.alertLabel')}` : ''}
              </span>
            </a>
          </li>
        {/each}
      </ol>
    {/if}
  </div>

  {#if noticeLines.length > 0 && !board.message}
    <div class="notice" role="status">
      <span class="plate" aria-hidden="true"><span lang="de">Hinweis</span> / <i lang="en">Notice</i></span>
      {#each [0, 1] as i (i)}
        <div class="row text-row"><FlapText text={noticeShown[i] ?? ''} cells={layout.total} /></div>
      {/each}
      <span class="sr-only">{board.ticker.map((a) => a.text).join(' · ')}</span>
    </div>
  {/if}

  <footer>
    <span class="status">
      <a href={board.homeHref} target="_blank" rel="noopener">öffi.at</a>
      {#if board.updatedAt || board.refreshFailed}· <DataStatus updatedAt={board.updatedAt} failed={board.refreshFailed} dark={true} />{/if}
    </span>
    <EmbedAttribution licenseHref={board.licenseHref} extra={board.extraAttribution} />
  </footer>
</div>

<style>
  /* Farben nach docs/split-flap-referenz.md 3.3: Karten mattschwarz, Fugen schwarz, Zeichen creme, Zeit amber. */
  .flughafen {
    --board: #000;
    --flap-bg: #0b0b0b;
    --flap-fg: #f2ead8;
    --yellow: #f3c623;
    --lamp: #78e0cf;
    --muted: #8d8d8d;
    height: 100vh;
    display: flex;
    flex-direction: column;
    padding: 0 var(--pad);
    background: var(--board);
    color: #f1ead0;
    font-family: 'Inter Variable', Inter, system-ui, sans-serif;
    overflow: hidden;
    box-sizing: border-box;
  }
  .flughafen :global(.flap.accent) {
    --flap-fg: #ffc53d;
  }
  .flughafen.auto {
    height: auto;
  }
  .flughafen.auto .list {
    flex: none;
  }
  a {
    color: inherit;
    text-decoration: none;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--step);
    padding: calc(var(--row-h) * 0.4) 0 calc(var(--row-h) * 0.1) calc(var(--lamps) + var(--step));
  }
  .clock {
    padding: calc(var(--step) * 0.2);
    border: 1px solid #333;
    border-radius: 3px;
  }

  /* Schräg gestellte zweisprachige Spaltenköpfe wie an der Wiener Tafel. */
  .heads {
    display: flex;
    align-items: flex-end;
    height: calc(var(--row-h) * 1.5);
    padding-left: calc(var(--lamps) + var(--step));
    overflow: hidden;
  }
  .head {
    flex: none;
    width: calc(var(--step) * (var(--cells) + 1));
    display: flex;
    flex-direction: column;
    color: var(--yellow);
    font-size: max(9px, calc(var(--cell-h) * 0.42));
    font-weight: 650;
    line-height: 1.05;
    transform: skewX(-25deg) rotate(-28deg);
    transform-origin: 0 100%;
    border-bottom: 2px solid var(--yellow);
    padding-bottom: 2px;
    white-space: nowrap;
  }
  .head:last-child {
    width: auto;
    transform: none;
    border-bottom: 0;
  }
  .head i {
    font-weight: 500;
  }

  .list {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    padding-top: calc(var(--row-h) * 0.15);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--step);
    height: var(--row-h);
  }
  .text-row {
    padding-left: calc(var(--lamps) + var(--step));
  }
  .row:hover,
  .row:focus-visible {
    background: rgba(255, 255, 255, 0.06);
    outline: none;
  }
  /* Zwei Lampen je Zeile, an bei Abfahrt in höchstens 2 Minuten, blinkend bei 0. */
  .lamps {
    flex: none;
    width: var(--lamps);
    display: flex;
    gap: 2px;
  }
  .lamps span {
    width: calc(var(--cell-h) * 0.24);
    height: calc(var(--cell-h) * 0.24);
    border-radius: 50%;
    background: #1e2a28;
  }
  .lamps.on span {
    background: var(--lamp);
    box-shadow: 0 0 4px var(--lamp);
  }
  .lamps.blink span {
    animation: blink 1s steps(2, start) infinite;
  }
  @keyframes blink {
    to {
      visibility: hidden;
    }
  }

  .notice {
    padding: calc(var(--row-h) * 0.2) 0 calc(var(--row-h) * 0.1);
    border-top: 1px solid #262626;
  }
  .plate {
    display: inline-block;
    margin: 0 0 calc(var(--row-h) * 0.1) calc(var(--lamps) + var(--step));
    padding: 1px calc(var(--step) * 0.4);
    background: var(--yellow);
    color: #111;
    font-size: max(9px, calc(var(--cell-h) * 0.4));
    font-weight: 700;
  }
  .plate i {
    font-weight: 500;
  }

  /* Umbrechen statt abschneiden: öffi-Link und Quellenvermerk sind Pflicht (siehe /lizenzen). */
  footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    column-gap: 1rem;
    padding: 4px 0;
    font-size: 10px;
    letter-spacing: 0.04em;
    color: var(--muted);
    white-space: nowrap;
  }
  footer a {
    font-weight: 700;
  }

  @media (prefers-reduced-motion: reduce) {
    .lamps.blink span {
      animation: none;
    }
  }
</style>
