<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  BoardModern.svelte — Einbett-Stil „modern", angelehnt an die aktuellen
  TFT-Fahrgastinformationen der Wiener U-Bahn (Bahnsteiganzeiger, X-Wagen):
  dunkle Fläche, große weiße Grotesk, farbige Linienquadrate, Minuten rechts
  in Übergröße, Störungen in einer roten Infozeile darunter. `dark=false`
  ergibt die helle Innenraum-Variante.

  Alle Maße hängen an `--row` (aus der iframe-Breite abgeleitet), damit die
  Anzeige wie ein echter Bildschirm mitskaliert statt umzubrechen.
-->
<script lang="ts">
  import Accessibility from '@lucide/svelte/icons/accessibility'
  import Snowflake from '@lucide/svelte/icons/snowflake'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import { lineColor, lineTextColor } from '#lib/lineColor.js'
  import DataStatus from './DataStatus.svelte'
  import { t } from '#lib/i18n/index.js'
  import EmbedAttribution from './EmbedAttribution.svelte'
  import { BADGES_PER_LINE, badgeLineCount, pageRows, type BoardProps } from './board'
  import type { BoardRow } from '#lib/embed/rows.js'
  import { pageBeat } from './beat.svelte'

  let board: BoardProps = $props()

  let width = $state(0)
  let listHeight = $state(0)
  // Gemeinsamer Seitentakt (beat.svelte.ts): Seite und Hinweis wechseln mit allen Anzeigen der Seite.
  const page = $derived(pageBeat())
  const tickerIndex = $derived(board.ticker.length > 1 ? pageBeat() % board.ticker.length : 0)

  const rowH = $derived(Math.round(Math.min(88, Math.max(40, width * 0.078))))
  /** Natürliche Höhe (height=auto) ohne `rows`: so viele Zeilen. */
  const AUTO_ROWS = 6

  /** Jede weitere Badge-Zeile (Meldung zu mehr als drei Linien) macht die Zeile so viel höher. */
  const BADGE_LINE = 0.68
  const rowUnits = (row: BoardRow) => 1 + (badgeLineCount(row.lines) - 1) * BADGE_LINE

  // Seiten nach Höhe statt Anzahl: Meldungen zu vielen Linien sind höher (pageRows in board.ts).
  const pages = $derived(
    board.autoHeight
      ? pageRows(board.rows, () => 1, Infinity, board.maxRows ?? AUTO_ROWS)
      : pageRows(board.rows, (row) => rowUnits(row) * rowH, Math.max(listHeight, rowH), board.maxRows),
  )
  const pageCount = $derived(board.kind === 'disruptions' ? pages.length : 1)
  /** Erst ab dem ersten echten Seitenwechsel einblenden, nicht schon beim ersten Rendern. */
  let paged = $state(false)
  let lastPageKey: number | null = null
  $effect(() => {
    const key = page % pageCount
    if (lastPageKey !== null && key !== lastPageKey) paged = true
    lastPageKey = key
  })
  const visible = $derived(pages[page % pageCount] ?? [])

  /**
   * Breite der Linienspalte in Zeilenhöhen: so breit wie die breiteste
   * Badge-Gruppe aller Zeilen (Störungen haben oft mehrere Linien), damit
   * nichts abgeschnitten wird und die Spalte beim Blättern gleich bleibt.
   * Schätzung je Badge: Mindestbreite oder Zeichen × Ziffernbreite + Rand.
   */
  const badgeColumn = $derived.by(() => {
    let widest = 1.25
    for (const row of board.rows) {
      for (let i = 0; i < row.lines.length; i += BADGES_PER_LINE) {
        const lines = row.lines.slice(i, i + BADGES_PER_LINE)
        const width = lines.reduce((sum, line) => sum + Math.max(0.68, line.length * 0.22 + 0.16), 0) + (lines.length - 1) * 0.06
        widest = Math.max(widest, width)
      }
    }
    return widest
  })

  /**
   * Die Schätzung oben kann bei ungewöhnlich breiten Liniennamen zu knapp
   * sein: gemessen wird die tatsächliche Breite der
   * Badge-Gruppen (max-content, unabhängig von der Spalte), die Spalte wird
   * nie schmäler als gemessen.
   */
  let listEl: HTMLElement | undefined = $state()
  let measuredBadges = $state(0)
  $effect(() => {
    void visible
    void rowH
    if (!listEl) return
    let widest = 0
    for (const el of listEl.querySelectorAll<HTMLElement>('.badges')) widest = Math.max(widest, el.scrollWidth)
    measuredBadges = widest
  })

</script>

<div class="modern" class:light={!board.dark} class:auto={board.autoHeight} bind:clientWidth={width} style:--row="{rowH}px" style:--badge-col={Math.max(badgeColumn, rowH > 0 ? measuredBadges / rowH : 0)}>
  <header>
    <a class="title" href={board.homeHref} target="_blank" rel="noopener">
      <h1>{board.title}</h1>
      {#if board.titleLines.length > 0}
        <span class="title-lines">
          {#each board.titleLines as line (line)}<span class="mini" style:background-color={lineColor(line)} style:color={lineTextColor(line)}>{line}</span>{/each}
        </span>
      {/if}
    </a>
    <time class="clock">{board.clock}</time>
  </header>

  <div class="legend" aria-hidden="true">
    <span>{t('embed.legendLine')}</span>
    <span>{board.kind === 'departures' ? t('embed.legendDestination') : t('embed.legendMessage')}</span>
    {#if board.kind === 'departures'}<span class="end">{t('embed.legendMinutes')}</span>{/if}
  </div>

  <div class="list" bind:clientHeight={listHeight} bind:this={listEl}>
    {#if board.message}
      <p class="message">{board.message}</p>
    {:else if visible.length === 0}
      <p class="message">{t(board.kind === 'departures' ? 'embed.noDepartures' : 'embed.noDisruptions')}</p>
    {:else}
      <!-- Neue Seite blendet kurz ein; reine Datenaktualisierung (gleiche Seite) nicht. -->
      {#key page % pageCount}
      <ol class:page-fade={paged}>
        {#each visible as row (row.key)}
          <li>
            <a href={row.href ?? board.homeHref} target="_blank" rel="noopener" class="row" style:--units={rowUnits(row)}>
              <span class="badges" style:--cols={Math.min(row.lines.length, BADGES_PER_LINE)}>
                {#each row.lines as line (line)}
                  <span class="badge" style:background-color={lineColor(line)} style:color={lineTextColor(line)}>{line}</span>
                {/each}
              </span>
              <span class="text">
                <span class="dest">{row.text}</span>
                {#if row.barrierFree}<Accessibility class="icon" aria-label={t('monitor.barrierFree')} />{/if}
                {#if row.alert}<TriangleAlert class="icon alert" aria-label={t('embed.alertLabel')} />{/if}
              </span>
              {#if row.times.length > 0}
                <span class="later">
                  {#each row.times.slice(1, 3) as later, i (i)}<span>{later}</span>{/each}
                </span>
                <span class="countdown">
                  <!-- Wie DepartureRow.svelte: immer an der nächsten Abfahrt, wenn dieses Fahrzeug klimatisiert ist. -->
                  {#if row.airConditioneds[0]}<Snowflake class="icon" aria-label={t('monitor.airConditioned')} />{/if}
                  {#if row.times[0] <= 0}
                    <span class="now">{t('monitor.now')}</span>
                  {:else}
                    {row.times[0]}<small>{t('embed.minutesShort')}</small>
                  {/if}
                </span>
              {/if}
            </a>
          </li>
        {/each}
      </ol>
      {/key}
    {/if}
  </div>

  {#if board.ticker.length > 0 && !board.message}
    <div class="info" role="status">
      <span class="label"><TriangleAlert class="icon" aria-hidden="true" />{t('embed.alertLabel')}</span>
      {#key tickerIndex}
        <span class="info-text">{board.ticker[tickerIndex % board.ticker.length].text}</span>
      {/key}
    </div>
  {/if}

  <footer>
    <span class="status">
      <a href={board.homeHref} target="_blank" rel="noopener">öffi.at</a>
      {#if board.updatedAt || board.refreshFailed}· <DataStatus updatedAt={board.updatedAt} failed={board.refreshFailed} dark={board.dark} />{/if}
    </span>
    <EmbedAttribution licenseHref={board.licenseHref} extra={board.extraAttribution} />
  </footer>
</div>

<style>
  .page-fade {
    animation: page-fade 0.35s ease-out;
  }
  @keyframes page-fade {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .page-fade {
      animation: none;
    }
  }
  .modern {
    --bg: #07090c;
    --panel: #0f1318;
    --row-alt: rgba(255, 255, 255, 0.035);
    --fg: #ffffff;
    --muted: #8b95a1;
    --line: rgba(255, 255, 255, 0.08);
    --red: #e2001a;
    height: 100vh;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    color: var(--fg);
    font-family: 'Inter Variable', Inter, system-ui, sans-serif;
    font-variant-numeric: tabular-nums;
    overflow: hidden;
    border-top: calc(var(--row) * 0.08) solid var(--red);
    box-sizing: border-box;
  }
  .modern.auto {
    height: auto;
  }
  .modern.auto .list {
    flex: none;
  }
  .modern.light {
    --bg: #f3f4f5;
    --panel: #ffffff;
    --row-alt: rgba(0, 0, 0, 0.03);
    --fg: #121417;
    --muted: #5f6b75;
    --line: rgba(0, 0, 0, 0.08);
  }
  a {
    color: inherit;
    text-decoration: none;
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: calc(var(--row) * 0.18) calc(var(--row) * 0.3);
    background: var(--panel);
    border-bottom: 1px solid var(--line);
  }
  .title {
    min-width: 0;
  }
  h1 {
    margin: 0;
    font-size: calc(var(--row) * 0.46);
    font-weight: 750;
    letter-spacing: -0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .clock {
    font-size: calc(var(--row) * 0.46);
    font-weight: 650;
  }

  .legend {
    display: grid;
    grid-template-columns: calc(var(--row) * var(--badge-col)) 1fr auto;
    gap: calc(var(--row) * 0.25);
    padding: calc(var(--row) * 0.1) calc(var(--row) * 0.3);
    font-size: max(10px, calc(var(--row) * 0.19));
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .legend .end {
    text-align: right;
  }

  .list {
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li:nth-child(even) {
    background: var(--row-alt);
  }
  .row {
    height: calc(var(--row) * var(--units, 1));
    display: grid;
    grid-template-columns: calc(var(--row) * var(--badge-col)) minmax(0, 1fr) auto auto;
    align-items: center;
    gap: calc(var(--row) * 0.25);
    padding: 0 calc(var(--row) * 0.3);
    border-bottom: 1px solid var(--line);
  }
  .row:hover,
  .row:focus-visible {
    background: var(--line);
    outline: none;
  }
  /* Genau BADGES_PER_LINE je Badge-Zeile, damit die Zeilenhöhe zur Rechnung passt. */
  .badges {
    display: grid;
    grid-template-columns: repeat(var(--cols, 1), max-content);
    gap: calc(var(--row) * 0.06);
    /* Eigene Breite = Inhalt, damit die Messung nicht die Spaltenbreite zurückliest. */
    width: max-content;
  }
  .title-lines {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin-top: calc(var(--row) * 0.08);
  }
  .mini {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: calc(var(--row) * 0.4);
    height: calc(var(--row) * 0.32);
    padding: 0 calc(var(--row) * 0.06);
    border-radius: calc(var(--row) * 0.05);
    color: #fff;
    font-weight: 800;
    font-size: calc(var(--row) * 0.19);
    line-height: 1;
  }
  .badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: calc(var(--row) * 0.68);
    height: calc(var(--row) * 0.62);
    padding: 0 calc(var(--row) * 0.08);
    border-radius: calc(var(--row) * 0.08);
    color: #fff;
    font-weight: 800;
    font-size: calc(var(--row) * 0.32);
    line-height: 1;
  }
  .text {
    display: flex;
    align-items: center;
    gap: calc(var(--row) * 0.12);
    min-width: 0;
  }
  .dest {
    font-size: calc(var(--row) * 0.38);
    font-weight: 650;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .text :global(.icon) {
    flex-shrink: 0;
    width: calc(var(--row) * 0.3);
    height: calc(var(--row) * 0.3);
    color: var(--muted);
  }
  .text :global(.icon.alert) {
    color: #ffb000;
  }
  .light .text :global(.icon.alert) {
    color: #c75b00;
  }
  .later {
    display: flex;
    gap: calc(var(--row) * 0.18);
    font-size: calc(var(--row) * 0.28);
    color: var(--muted);
  }
  .countdown {
    min-width: calc(var(--row) * 1.1);
    text-align: right;
    white-space: nowrap;
    font-size: calc(var(--row) * 0.56);
    font-weight: 800;
    letter-spacing: -0.02em;
  }
  /* Schneeflocke nur der nächsten Abfahrt: klein vor der Minutenzahl. */
  .countdown :global(.icon) {
    /* Tailwinds Preflight setzt svg auf display:block. */
    display: inline-block;
    width: 0.42em;
    height: 0.42em;
    margin-right: 0.2em;
    vertical-align: middle;
    color: var(--muted);
  }
  .countdown small {
    margin-left: 0.15em;
    font-size: 0.42em;
    font-weight: 600;
    color: var(--muted);
    letter-spacing: 0;
  }
  .now {
    font-size: 0.6em;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    animation: pulse 1.2s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.35;
    }
  }
  .message {
    margin: 0;
    padding: calc(var(--row) * 0.3);
    font-size: calc(var(--row) * 0.34);
    color: var(--muted);
  }

  .info {
    display: flex;
    align-items: stretch;
    min-height: calc(var(--row) * 0.72);
    background: var(--panel);
    border-top: 1px solid var(--line);
  }
  .label {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    padding: 0 calc(var(--row) * 0.25);
    background: var(--red);
    color: #fff;
    font-weight: 750;
    font-size: calc(var(--row) * 0.26);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .label :global(.icon) {
    width: 1.1em;
    height: 1.1em;
  }
  .info-text {
    align-self: center;
    padding: 0 calc(var(--row) * 0.25);
    font-size: calc(var(--row) * 0.3);
    font-weight: 550;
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
    .now,
    .info-text {
      animation: none;
    }
  }
</style>
