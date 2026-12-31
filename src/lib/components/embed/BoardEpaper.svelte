<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  BoardEpaper.svelte — Einbett-Stil „epaper" für E-Ink-Displays: nur Schwarz
  auf Weiß (keine Grautöne, keine Linienfarben, kein Hell/Dunkel), keine
  Bewegung und kein Blättern — jeder Bildwechsel lässt ein E-Ink-Display
  aufblitzen. Was nicht passt, wird als „+ n weitere" gezählt statt
  durchgeblättert. Die Einbett-Routen laden für diesen Stil nur jede Minute
  neu (EPAPER_REFRESH_MS).
-->
<script lang="ts">
  import Accessibility from '@lucide/svelte/icons/accessibility'
  import Snowflake from '@lucide/svelte/icons/snowflake'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import DataStatus from './DataStatus.svelte'
  import EmbedAttribution from './EmbedAttribution.svelte'
  import { t } from '#lib/i18n/index.js'
  import {
    BADGES_PER_LINE,
    EPAPER_BADGE_LINE,
    EPAPER_MORE_SLOT as MORE_SLOT,
    EPAPER_ROW_SLOT as ROW_SLOT,
    badgeLineCount,
    epaperFit,
    type BoardProps,
  } from './board'

  let board: BoardProps = $props()

  /** Natürliche Höhe (height=auto) ohne `rows`: so viele Zeilen. */
  const AUTO_ROWS = 6
  let listHeight = $state(0)

  /** Zeilenhöhen fürs CSS (--row-h, --more-h) und die Rechnung kommen aus denselben Konstanten (board.ts). */
  /** Meldungen zu mehr als drei Linien sind je weiterer Badge-Zeile höher. */
  const extraLines = (lines: readonly string[]) => badgeLineCount(lines) - 1
  const shown = $derived(
    board.autoHeight
      ? Math.min(board.rows.length, board.maxRows ?? AUTO_ROWS)
      : epaperFit(board.rows.map((row) => ROW_SLOT + extraLines(row.lines) * EPAPER_BADGE_LINE), listHeight, board.maxRows),
  )
  const visible = $derived(board.rows.slice(0, shown))
  const hidden = $derived(board.rows.length - visible.length)
</script>

<div class="epaper" class:fill={!board.autoHeight} style:--row-h="{ROW_SLOT - 1}px" style:--more-h="{MORE_SLOT - 1}px" style:--badge-line="{EPAPER_BADGE_LINE}px">
  <header>
    <a class="title" href={board.homeHref} target="_blank" rel="noopener">
      <h1>{board.title}</h1>
      {#if board.titleLines.length > 0}
        <span class="title-lines">{#each board.titleLines as line (line)}<span class="line mini">{line}</span>{/each}</span>
      {/if}
    </a>
    <time>{board.clock}</time>
  </header>

  {#if board.ticker.length > 0 && !board.message}
    <a class="notice" href={board.homeHref} target="_blank" rel="noopener">
      <TriangleAlert class="icon" aria-hidden="true" />
      <span>
        <span class="sr-only">{t('embed.alertLabel')}: </span>{board.ticker[0].text}
        {#if board.ticker.length > 1}<strong> {t('embed.moreRows', { count: board.ticker.length - 1 })}</strong>{/if}
      </span>
    </a>
  {/if}

  <div class="list" bind:clientHeight={listHeight}>
    {#if board.message}
      <p class="message">{board.message}</p>
    {:else if board.rows.length === 0}
      <p class="message">{t(board.kind === 'departures' ? 'embed.noDepartures' : 'embed.noDisruptions')}</p>
    {:else}
      {#if visible.length > 0}
      <ol>
        {#each visible as row (row.key)}
          <li>
            <a href={row.href ?? board.homeHref} target="_blank" rel="noopener" style:--extra={extraLines(row.lines)}>
              <span class="lines" style:--cols={Math.min(row.lines.length, BADGES_PER_LINE)}>
                {#each row.lines as line (line)}<span class="line">{line}</span>{/each}
              </span>
              <span class="text">
                <span class="dest">
                  {board.kind === 'departures' ? t('monitor.towards', { towards: row.text }) : row.text}
                  {#if row.barrierFree}<Accessibility class="icon" aria-label={t('monitor.barrierFree')} />{/if}
                  {#if row.alert}<TriangleAlert class="icon" aria-label={t('embed.alertLabel')} />{/if}
                </span>
                {#if row.times.length > 1}
                  <span class="later">
                    {#each row.times.slice(1, 4) as later, i (i)}{i > 0 ? ' · ' : ''}{later <= 0 ? t('monitor.now') : later}{/each}
                  </span>
                {/if}
              </span>
              {#if row.times.length > 0}
                <span class="countdown">
                  {row.times[0] <= 0 ? t('monitor.now') : t('monitor.minutes', { count: row.times[0] })}
                  {#if row.airConditioneds[0]}<Snowflake class="icon" aria-label={t('monitor.airConditioned')} />{/if}
                </span>
              {/if}
            </a>
          </li>
        {/each}
      </ol>
      {/if}
      {#if hidden > 0}<p class="more">{t('embed.moreRows', { count: hidden })}</p>{/if}
    {/if}
  </div>

  <footer>
    <a href={board.homeHref} target="_blank" rel="noopener"><strong>öffi.at</strong></a>
    {#if board.updatedAt || board.refreshFailed} · <DataStatus updatedAt={board.updatedAt} failed={board.refreshFailed} dark={false} />{/if}
    · <EmbedAttribution licenseHref={board.licenseHref} extra={board.extraAttribution} />
  </footer>
</div>

<style>
  /* Nur #000 und #fff: E-Ink-Displays stellen Zwischentöne oft nur gerastert dar. */
  .epaper {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px;
    background: #fff;
    color: #000;
    color-scheme: light;
    overflow: hidden;
  }
  .epaper.fill {
    height: 100vh;
  }
  a {
    color: inherit;
    text-decoration: none;
  }
  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    border-bottom: 3px solid #000;
    padding-bottom: 6px;
  }
  h1 {
    margin: 0;
    font-size: 24px;
    font-weight: 800;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }
  time {
    flex-shrink: 0;
    font-size: 18px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .notice {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    padding: 6px 8px;
    border: 2px solid #000;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.3;
  }
  .notice > span {
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .list {
    min-height: 0;
  }
  .fill .list {
    flex: 1;
  }
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li + li {
    border-top: 1px solid #000;
  }
  li a {
    display: flex;
    align-items: center;
    gap: 10px;
    height: calc(var(--row-h) + var(--extra, 0) * var(--badge-line));
  }
  /* Höchstens BADGES_PER_LINE je Badge-Zeile, wie die Höhenrechnung in board.ts. */
  .lines {
    display: grid;
    grid-template-columns: repeat(var(--cols, 1), max-content);
    gap: 4px;
    flex-shrink: 0;
  }
  .title-lines {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin-top: 4px;
  }
  .line.mini {
    min-width: 0;
    padding: 1px 4px;
    font-size: 12px;
  }
  /* Linie invertiert statt in Linienfarbe. */
  .line {
    min-width: 2.2em;
    padding: 2px 6px;
    background: #000;
    color: #fff;
    font-size: 18px;
    font-weight: 800;
    text-align: center;
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  .dest {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 17px;
    font-weight: 700;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .later {
    display: block;
    font-size: 14px;
  }
  .countdown {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
    font-size: 24px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .epaper :global(.icon) {
    display: inline-block;
    flex-shrink: 0;
    width: 16px;
    height: 16px;
  }
  .message,
  .more {
    margin: 0;
    padding: 8px 0;
    font-size: 16px;
    font-weight: 600;
  }
  .more {
    display: flex;
    align-items: center;
    height: var(--more-h);
    padding: 0;
    border-top: 1px solid #000;
  }
  /* Ohne Zeile darüber (nur „+ n weitere") keine Trennlinie. */
  .list > .more:first-child {
    border-top: 0;
  }
  /* Warnung „Aktualisierung fehlgeschlagen" ohne Farbe, dafür fett. */
  .epaper :global(.failed) {
    color: #000;
  }
  /* Umbrechen statt abschneiden: öffi-Link und Quellenvermerk sind Pflicht (siehe /lizenzen). */
  footer {
    border-top: 1px solid #000;
    padding-top: 4px;
    font-size: 11px;
    line-height: 1.4;
  }
</style>
