<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  BoardBahnhof.svelte — Einbett-Stil „bahnhof“, nach dem Vorbild der
  Abfahrtstafeln an Bahnhöfen: blaue Fläche, abwechselnd hellere und
  dunklere Zeilen, „Abfahrt / Departure“ in Gelb, Uhr mit Sekunden,
  zweisprachige Spaltenköpfe, Punkte für baldige Abfahrten, Hinweise im
  gelben Balken unten. Nur Anmutung und Aufbau sind nachgebildet: keine
  Logos, Piktogramme oder Hausfarben eines Bahnunternehmens (siehe
  docs/EMBED_STYLES.md).

  Eine Zeile je Abfahrt mit genau einer Uhrzeit (BoardDeparture): der
  tatsächlichen, ohne Echtzeit der geplanten mit „*". Wie am Vorbild wird
  nicht geblättert; es stehen so viele Abfahrten da, wie Platz haben.
  Alle Maße hängen an `--row` (aus der Breite), damit die Tafel wie ein
  Bildschirm mitskaliert.
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import Accessibility from '@lucide/svelte/icons/accessibility'
  import Snowflake from '@lucide/svelte/icons/snowflake'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import TramFront from '@lucide/svelte/icons/tram-front'
  import { lineColor, lineTextColor } from '#lib/lineColor.js'
  import { t } from '#lib/i18n/index.js'
  import DataStatus from './DataStatus.svelte'
  import EmbedAttribution from './EmbedAttribution.svelte'
  import { pageBeat } from './beat.svelte'
  import { boardRowCount, type BoardProps } from './board'
  import { bahnhofDot, viennaClockSeconds } from './timetable'
  import { viaText } from '#lib/timetable.js'

  let board: BoardProps = $props()

  let width = $state(0)
  let listHeight = $state(0)

  const rowH = $derived(Math.round(Math.min(64, Math.max(26, width * 0.05))))
  const visible = $derived(board.departures.slice(0, boardRowCount(!!board.autoHeight, board.maxRows, listHeight, rowH)))
  const anyScheduled = $derived(visible.some((d) => d.scheduledOnly))
  // Linienspalte breiter, wenn ÖBB-Linien wie „REX62“ dabei sind (sonst reicht sie für „WLB“, „13A“).
  const lineCol = $derived(board.departures.some((d) => d.line.length > 4) ? 1.75 : 1.35)

  // Hinweise wechseln im gemeinsamen Seitentakt (beat.svelte.ts).
  const tickerIndex = $derived(board.ticker.length > 1 ? pageBeat() % board.ticker.length : 0)

  // Eigene Sekundenuhr wie am Vorbild; die übrigen Stile bleiben bei HH:MM.
  let clock = $state(viennaClockSeconds())
  onMount(() => {
    const timer = setInterval(() => (clock = viennaClockSeconds()), 1_000)
    return () => clearInterval(timer)
  })
</script>

<div class="bahnhof" class:auto={board.autoHeight} bind:clientWidth={width} style:--row="{rowH}px" style:--line-col={lineCol}>
  <header>
    <span class="pict" aria-hidden="true"><TramFront /></span>
    <span class="head-de" lang="de">Abfahrt</span>
    <span class="head-en" lang="en">Departure</span>
    <time class="clock">{clock}</time>
    <a class="station" href={board.homeHref} target="_blank" rel="noopener"><h1>{board.title}</h1></a>
  </header>

  <div class="cols" aria-hidden="true">
    <span></span>
    <span><span lang="de">Zeit</span><i lang="en">time</i></span>
    <span><span lang="de">Linie</span><i lang="en">line</i></span>
    <span><span lang="de">Nach</span><i lang="en">to</i></span>
    <span class="end"><span lang="de">Steig</span><i lang="en">platform</i></span>
  </div>

  <div class="list" bind:clientHeight={listHeight}>
    {#if board.message}
      <p class="message">{board.message}</p>
    {:else if visible.length === 0}
      <p class="message">{t('embed.noDepartures')}</p>
    {:else}
      <ol>
        {#each visible as dep (dep.key)}
          {@const dot = bahnhofDot(dep.countdown)}
          <li>
            <a class="row" href={board.homeHref} target="_blank" rel="noopener">
              <span class="dot {dot ?? ''}" aria-hidden="true"></span>
              <span class="time">
                {dep.time}{#if dep.scheduledOnly}<span class="star" aria-hidden="true">*</span>{/if}
                <span class="sr-only">
                  {dep.scheduledOnly ? `(${t('embed.scheduledOnly')})` : ''}
                  {dep.countdown <= 0 ? t('monitor.now') : t('embed.departsIn', { minutes: dep.countdown })}
                </span>
              </span>
              <span class="line"><span class="badge" style:background-color={lineColor(dep.line)} style:color={lineTextColor(dep.line)}>{dep.line}</span></span>
              <span class="dest" class:train={dep.trainNumber || dep.via?.length}>
                <span class="dest-line">
                  <span class="dest-text">{dep.destination}</span>
                  {#if dep.barrierFree}<Accessibility class="icon" aria-label={t('monitor.barrierFree')} />{/if}
                  {#if dep.airConditioned}<Snowflake class="icon" aria-label={t('monitor.airConditioned')} />{/if}
                  {#if dep.alert}<TriangleAlert class="icon alert" aria-label={t('embed.alertLabel')} />{/if}
                </span>
                {#if dep.trainNumber || dep.via?.length}
                  <!-- Nur Züge der ÖBB: Zugnummer und die nächsten Halte, klein unter dem Ziel wie am Vorbild. -->
                  <span class="via">
                    {#if dep.trainNumber}<span class="train-number">{dep.trainNumber}</span>{/if}
                    {#if dep.via?.length}<span class="via-text">{t('monitor.trainsVia', { stops: viaText(dep.via) })}</span>{/if}
                  </span>
                {/if}
              </span>
              <span class="platform">
                {#if dep.platform}<span class="sr-only">{t('embed.platformLabel', { platform: dep.platform })}</span><span aria-hidden="true">{dep.platform}</span>{/if}
              </span>
            </a>
          </li>
        {/each}
      </ol>
    {/if}
  </div>

  {#if board.ticker.length > 0 && !board.message}
    <div class="info" role="status">
      {#key tickerIndex}
        <span class="info-text">{board.ticker[tickerIndex].text}</span>
      {/key}
    </div>
  {/if}

  <footer>
    <span class="status">
      <a href={board.homeHref} target="_blank" rel="noopener">öffi.at</a>
      {#if anyScheduled}· * {t('embed.scheduledOnly')}{/if}
      {#if board.updatedAt || board.refreshFailed}· <DataStatus updatedAt={board.updatedAt} failed={board.refreshFailed} dark={true} />{/if}
    </span>
    <EmbedAttribution licenseHref={board.licenseHref} extra={board.extraAttribution} />
  </footer>
</div>

<style>
  /* Eigene Farbwerte nach Augenmaß, nicht aus einem Markenhandbuch. */
  .bahnhof {
    --frame: #0b1d63;
    --row-a: #1a3bb0;
    --row-b: #13309a;
    --fg: #ffffff;
    --muted: #b9c6f2;
    --yellow: #ffd83a;
    --green: #4fdc5c;
    height: 100vh;
    display: flex;
    flex-direction: column;
    background: var(--frame);
    color: var(--fg);
    font-family: 'Inter Variable', Inter, system-ui, sans-serif;
    font-variant-numeric: tabular-nums;
    overflow: hidden;
    box-sizing: border-box;
  }
  .bahnhof.auto {
    height: auto;
  }
  .bahnhof.auto .list {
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
    gap: calc(var(--row) * 0.3);
    padding: calc(var(--row) * 0.18) calc(var(--row) * 0.3) calc(var(--row) * 0.08);
  }
  .pict {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: calc(var(--row) * 0.72);
    height: calc(var(--row) * 0.72);
    border-radius: calc(var(--row) * 0.1);
    background: #fff;
    color: var(--frame);
    flex-shrink: 0;
  }
  .pict :global(svg) {
    width: 72%;
    height: 72%;
  }
  .head-de {
    color: var(--yellow);
    font-size: calc(var(--row) * 0.72);
    font-weight: 650;
    line-height: 1;
  }
  .head-en {
    color: var(--yellow);
    font-size: calc(var(--row) * 0.62);
    font-style: italic;
    font-weight: 400;
    line-height: 1;
    margin-left: calc(var(--row) * 0.25);
  }
  .clock {
    margin-left: auto;
    font-size: calc(var(--row) * 0.72);
    font-weight: 500;
    line-height: 1;
    letter-spacing: 0.01em;
  }
  .station {
    min-width: 0;
    max-width: 30%;
    text-align: right;
  }
  h1 {
    margin: 0;
    font-size: calc(var(--row) * 0.34);
    font-weight: 700;
    line-height: 1.15;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .cols,
  .row {
    display: grid;
    grid-template-columns:
      calc(var(--row) * 0.4) calc(var(--row) * 1.75) calc(var(--row) * var(--line-col, 1.35))
      minmax(0, 1fr) calc(var(--row) * 1.2);
    align-items: center;
    column-gap: calc(var(--row) * 0.18);
    padding: 0 calc(var(--row) * 0.3);
  }
  .cols {
    padding-bottom: calc(var(--row) * 0.06);
    font-size: max(9px, calc(var(--row) * 0.26));
    line-height: 1.1;
  }
  .cols > span {
    display: flex;
    flex-direction: column;
  }
  .cols i {
    font-style: italic;
    color: var(--muted);
  }
  .cols .end {
    align-items: flex-end;
  }

  /* Leere Plätze unter der letzten Abfahrt behalten die Zeilenstreifen wie eine echte Tafel. */
  .list {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    background: repeating-linear-gradient(var(--row-a) 0 var(--row), var(--row-b) var(--row) calc(var(--row) * 2));
  }
  /* Ungerade Zeilenzahl: Streifen unterhalb der Liste beginnen mit dem passenden Ton. */
  .list:has(li:last-child:nth-child(odd)) {
    background-position: 0 var(--row);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li:nth-child(odd) {
    background: var(--row-a);
  }
  li:nth-child(even) {
    background: var(--row-b);
  }
  .row {
    height: var(--row);
  }
  .row:hover,
  .row:focus-visible {
    background: rgba(255, 255, 255, 0.08);
    outline: none;
  }
  .dot {
    width: calc(var(--row) * 0.26);
    height: calc(var(--row) * 0.26);
    border-radius: 50%;
  }
  .dot.soon {
    background: var(--yellow);
  }
  .dot.near {
    background: var(--green);
  }
  .time {
    font-size: calc(var(--row) * 0.52);
    font-weight: 500;
    white-space: nowrap;
  }
  .star {
    font-size: 0.7em;
    vertical-align: super;
    margin-left: 0.05em;
    color: var(--muted);
  }
  .badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: calc(var(--row) * 0.9);
    height: calc(var(--row) * 0.68);
    padding: 0 calc(var(--row) * 0.1);
    border-radius: calc(var(--row) * 0.08);
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.55);
    color: #fff;
    font-weight: 800;
    font-size: calc(var(--row) * 0.38);
    line-height: 1;
  }
  .dest {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
  }
  .dest-line {
    display: flex;
    align-items: center;
    gap: calc(var(--row) * 0.12);
    min-width: 0;
  }
  /* Zeile mit „über“: Ziel etwas kleiner, damit beide Zeilen in die Zeilenhöhe passen. */
  .dest.train .dest-text {
    font-size: calc(var(--row) * 0.44);
    line-height: 1.1;
  }
  .via {
    display: flex;
    gap: calc(var(--row) * 0.18);
    min-width: 0;
    font-size: calc(var(--row) * 0.27);
    line-height: 1.2;
    color: var(--muted);
    white-space: nowrap;
  }
  .train-number {
    flex-shrink: 0;
    font-weight: 600;
    color: inherit;
  }
  .via-text {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dest-text {
    font-size: calc(var(--row) * 0.52);
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dest :global(.icon) {
    flex-shrink: 0;
    width: calc(var(--row) * 0.34);
    height: calc(var(--row) * 0.34);
    color: var(--muted);
  }
  .dest :global(.icon.alert) {
    color: var(--yellow);
  }
  .platform {
    text-align: right;
    /* Inter: großes I mit Serifen, damit Steig „I" nicht wie „1" aussieht. */
    font-feature-settings: 'cv08';
    font-size: calc(var(--row) * 0.56);
    font-weight: 600;
    white-space: nowrap;
  }
  .message {
    margin: 0;
    padding: calc(var(--row) * 0.3);
    background: var(--row-a);
    font-size: calc(var(--row) * 0.44);
  }

  /* Gelber Infobalken wie am Vorbild: zwei Zeilen, dunkle Schrift. */
  .info {
    display: flex;
    align-items: center;
    min-height: calc(var(--row) * 1.15);
    padding: calc(var(--row) * 0.08) calc(var(--row) * 0.3);
    background: var(--yellow);
    color: #1b1b1b;
  }
  .info-text {
    font-size: calc(var(--row) * 0.4);
    font-weight: 500;
    line-height: 1.25;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    animation: fade-in 0.4s ease-out;
  }
  @keyframes fade-in {
    from {
      opacity: 0;
    }
  }

  /* Umbrechen statt abschneiden: öffi-Link und Quellenvermerk sind Pflicht (siehe /lizenzen). */
  footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    column-gap: 1rem;
    padding: 4px calc(var(--row) * 0.3);
    font-size: 10px;
    letter-spacing: 0.04em;
    color: var(--muted);
    white-space: nowrap;
  }
  footer a {
    font-weight: 700;
  }

  @media (prefers-reduced-motion: reduce) {
    .info-text {
      animation: none;
    }
  }
</style>
