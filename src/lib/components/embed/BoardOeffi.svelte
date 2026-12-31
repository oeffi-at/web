<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  BoardOeffi.svelte — Einbett-Stil „öffi": dieselbe Optik wie öffi.at
  (Design-Tokens, LineBadge, Zeilenlayout aus DepartureRow.svelte), hell
  oder dunkel über die `.dark`-Klasse, die die Einbett-Route setzt.
-->
<script lang="ts">
  import Accessibility from '@lucide/svelte/icons/accessibility'
  import Snowflake from '@lucide/svelte/icons/snowflake'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import DataStatus from './DataStatus.svelte'
  import { logoFor } from '#lib/site/logos.js'
  import { currentCity } from '#lib/site/current.js'
  import { t } from '#lib/i18n/index.js'
  import EmbedAttribution from './EmbedAttribution.svelte'
  import { BADGES_PER_LINE, badgeLineCount, pageRows, type BoardProps } from './board'
  import type { BoardRow } from '#lib/embed/rows.js'
  import { pageBeat } from './beat.svelte'

  let board: BoardProps = $props()
  // Einbettungen zeigen Daten einer Stadt und tragen ihr Logo.
  const logo = $derived(logoFor(currentCity()))

  /** Feste Zeilenhöhe inkl. Abstand — daraus ergibt sich, wie viele Zeilen passen. */
  const ROW_SLOT = 62
  /** Zeilenhöhe samt Abstand: min-h-14, sonst Badge-Zeilen (md 28 px + 4 px) plus py-1.5. */
  const rowHeight = (row: BoardRow) => Math.max(56, badgeLineCount(row.lines) * 32 - 4 + 12) + 6
  let listHeight = $state(0)
  // Gemeinsamer Seitentakt (beat.svelte.ts): Seite und Hinweis wechseln mit allen Anzeigen der Seite.
  const page = $derived(pageBeat())
  const tickerIndex = $derived(board.ticker.length > 1 ? pageBeat() % board.ticker.length : 0)

  /** Natürliche Höhe (height=auto) ohne `rows`: so viele Zeilen. */
  const AUTO_ROWS = 6

  // Seiten nach Höhe statt Anzahl: Meldungen zu vielen Linien sind höher (pageRows in board.ts).
  const pages = $derived(
    board.autoHeight
      ? pageRows(board.rows, () => 1, Infinity, board.maxRows ?? AUTO_ROWS)
      : pageRows(board.rows, rowHeight, Math.max(listHeight + 6, ROW_SLOT), board.maxRows),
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

</script>

<div class="{board.autoHeight ? '' : 'h-screen'} flex flex-col bg-background text-foreground p-3 gap-2.5 overflow-hidden">
  <header class="flex items-start justify-between gap-3">
    <a href={board.homeHref} target="_blank" rel="noopener" class="min-w-0 no-underline text-foreground hover:underline">
      <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {board.kind === 'departures' ? t('monitor.liveEyebrow') : t('embed.disruptionsEyebrow')}
      </p>
      <h1 class="text-xl font-extrabold tracking-tight truncate">{board.title}</h1>
      {#if board.titleLines.length > 0}
        <span class="mt-1 flex flex-wrap gap-1">
          {#each board.titleLines as line (line)}<LineBadge {line} size="sm" />{/each}
        </span>
      {/if}
    </a>
    <time class="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground pt-1">{board.clock}</time>
  </header>

  {#if board.ticker.length > 0 && !board.message}
    <a
      href={board.homeHref}
      target="_blank"
      rel="noopener"
      class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm no-underline text-foreground"
    >
      <TriangleAlert class="size-4 shrink-0 mt-0.5 text-destructive" aria-hidden="true" />
      <span class="line-clamp-2">
        <span class="sr-only">{t('embed.alertLabel')}: </span>{board.ticker[tickerIndex % board.ticker.length].text}
      </span>
    </a>
  {/if}

  <div class="{board.autoHeight ? '' : 'flex-1 min-h-0'} overflow-hidden" bind:clientHeight={listHeight}>
    {#if board.message}
      <p class="text-sm text-muted-foreground py-2">{board.message}</p>
    {:else if visible.length === 0}
      <p class="text-sm text-muted-foreground py-2">
        {t(board.kind === 'departures' ? 'embed.noDepartures' : 'embed.noDisruptions')}
      </p>
    {:else}
      <!-- Neue Seite blendet kurz ein; reine Datenaktualisierung (gleiche Seite) nicht. -->
      {#key page % pageCount}
      <ol class="flex flex-col gap-1.5" class:page-fade={paged}>
        {#each visible as row (row.key)}
          <li>
            <a
              href={row.href ?? board.homeHref}
              target="_blank"
              rel="noopener"
              class="min-h-14 py-1.5 rounded-lg border border-border bg-muted/40 px-3 flex items-center gap-3 no-underline text-foreground
                     hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <!-- Alle Linien, höchstens drei je Badge-Zeile (BADGES_PER_LINE). -->
              <span class="grid gap-1 shrink-0" style:grid-template-columns="repeat({Math.min(row.lines.length, BADGES_PER_LINE)}, max-content)">
                {#each row.lines as line (line)}<LineBadge {line} size="md" />{/each}
              </span>
              <span class="flex-1 min-w-0">
                <span class="flex items-center gap-1.5">
                  <span class="text-sm font-semibold truncate">
                    {board.kind === 'departures' ? t('monitor.towards', { towards: row.text }) : row.text}
                  </span>
                  {#if row.barrierFree}
                    <Accessibility class="size-3.5 shrink-0 text-muted-foreground" aria-label={t('monitor.barrierFree')} />
                  {/if}
                  {#if row.alert}
                    <TriangleAlert class="size-3.5 shrink-0 text-destructive" aria-label={t('embed.alertLabel')} />
                  {/if}
                </span>
                {#if row.times.length > 1}
                  <span class="block text-xs text-muted-foreground truncate">
                    {#each row.times.slice(1, 5) as later, i (i)}{i > 0 ? ' · ' : ''}{later <= 0 ? t('monitor.now') : later}{/each}
                  </span>
                {/if}
              </span>
              {#if row.times.length > 0}
                <span class="text-xl font-bold shrink-0 tabular-nums inline-flex items-center gap-1.5">
                  {row.times[0] <= 0 ? t('monitor.now') : t('monitor.minutes', { count: row.times[0] })}
                  <!-- Wie DepartureRow.svelte: immer an der nächsten Abfahrt, wenn dieses Fahrzeug klimatisiert ist. -->
                  {#if row.airConditioneds[0]}
                    <Snowflake class="size-4 text-muted-foreground" aria-label={t('monitor.airConditioned')} />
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

  <footer class="flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
    <a href={board.homeHref} target="_blank" rel="noopener" aria-label="öffi.at" class="shrink-0">
      {#if board.dark}
        <img src={logo.dark} alt="" class="h-4 w-auto" />
      {:else}
        <img src={logo.light} alt="" class="h-4 w-auto" />
      {/if}
    </a>
    <span class="min-w-0 text-right">
      {#if board.updatedAt || board.refreshFailed}<span><DataStatus updatedAt={board.updatedAt} failed={board.refreshFailed} dark={board.dark} /> ·</span>{/if}
      <EmbedAttribution licenseHref={board.licenseHref} extra={board.extraAttribution} />
    </span>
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
</style>
