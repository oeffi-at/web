<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { cityHref, cityPageTitle, cityTextMeta, currentCity } from '#lib/site/current.js'
  import { CITIES } from '#lib/site/cities.js'
  import { onMount } from 'svelte'
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import { fetchDisruptionStats, fetchLines, type DisruptionStatsResponse } from '#lib/api/disruptions.js'
  import { fetchMonitorStation, fetchMonitorStations, type MonitorStation } from '#lib/api/monitor.js'
  import { apiErrorKey } from '#lib/api/error-message.js'
  import type { Line } from '#lib/types/index.js'
  import PageIntro from '#lib/components/PageIntro.svelte'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import FilterPills from '#lib/components/FilterPills.svelte'
  import { Input } from '#lib/components/ui/input/index.js'
  import { Label } from '#lib/components/ui/label/index.js'
  import X from '@lucide/svelte/icons/x'
  import Search from '@lucide/svelte/icons/search'
  import MapPin from '@lucide/svelte/icons/map-pin'
  import { t, tMeta, getLocale } from '#lib/i18n/index.js'
  import { NOTICE_GROUP_META } from '#lib/noticeGroups.js'
  import type { NoticeType } from '#lib/noticeTypes.js'
  import type { FilterPillItem } from '#lib/filterPillItems.js'
  import { sortLinesByType } from '#lib/lineOrder.js'
  import { lineNameToSlug } from '#lib/lineSlug.js'
  import { helpPath } from '#lib/help.js'
  import { hasLinePage } from '#lib/linePage.js'
  import { isNightLine, lineModeMap } from '#lib/lineModes.js'
  import {
    STATS_RANGES, STATS_TYPES, bucketLabel, emptyStatsFilters, parseStatsParams, statsApiQuery, toStatsParams,
    type StatsFilters, type StatsRange,
  } from '#lib/statsQuery.js'

  /**
   * Störungsstatistik (oeffi-api ADR-0043, GET /v1/disruptions/stats):
   * Summe, Anzahl je Art, Verlauf und meistbetroffene Linien. Der gesamte
   * Filterstand liegt in der Adresse (statsQuery.ts), damit Links teilbar
   * sind; gezählt wird ausschließlich serverseitig.
   */

  let filters = $state<StatsFilters>(emptyStatsFilters())
  let lines = $state<Line[]>([])
  let stats = $state<DisruptionStatsResponse | null>(null)
  let loading = $state(true)
  /** i18n-Schlüssel, siehe lib/api/error-message.ts. */
  let error = $state<string | null>(null)
  let linesUnknown = $state(false)
  /** Linienliste (für Linien-IDs) noch offen, geladen oder fehlgeschlagen. */
  let linesState = $state<'loading' | 'loaded' | 'failed'>('loading')
  let ready = $state(false)

  const lineIdByName = $derived(new Map(lines.map((line) => [line.name, line.id])))
  const modeByName = $derived(lineModeMap(lines))
  /** Wiener Linien: offizielle Farben aus #lib/lineColor (keine Vorgabe). Andere Betreiber (ÖBB …): Farbe aus der API. */
  const badgeColor = (line: Pick<Line, 'operator' | 'color'> | undefined) =>
    line && line.operator.slug !== 'wiener-linien' ? line.color : null
  const lineByName = $derived(new Map(lines.map((line) => [line.name, line])))

  // ── Adresse ↔ Filter ──────────────────────────────────────────────────────
  onMount(async () => {
    filters = parseStatsParams(page.url.searchParams)
    ready = true
    try {
      lines = await fetchLines()
      linesState = 'loaded'
    } catch (e) {
      console.error('stats lines failed:', e)
      linesState = 'failed'
    }
    if (filters.station && filters.station.name === null) {
      const id = filters.station.id
      const details = await fetchMonitorStation(id).catch(() => null)
      if (filters.station?.id === id) {
        filters.station = details ? { id, name: details.station.name } : null
      }
    }
  })

  $effect(() => {
    if (!ready) return
    const next = toStatsParams(filters).toString()
    if (next === page.url.searchParams.toString()) return
    goto(next ? `?${next}` : page.url.pathname, { replace: true, reset: false })
  })

  // ── Laden ─────────────────────────────────────────────────────────────────
  let requestSeq = 0
  $effect(() => {
    if (!ready) return
    // Abhängigkeiten ausdrücklich lesen: Linien-IDs erst nach fetchLines().
    const query = statsApiQuery(filters, lineIdByName, new Date())
    if (filters.lines.length > 0) {
      // Ohne Linienliste keine Linien-IDs: warten, bzw. nach einem
      // Fehlschlag einen Fehler zeigen statt ewig im Lade-Skeleton zu
      // bleiben. Ohne Linienfilter lädt die Seite normal.
      if (linesState === 'loading') return
      if (linesState === 'failed') {
        ++requestSeq
        stats = null
        loading = false
        error = 'errors.statsLoadFailed'
        return
      }
    }
    const seq = ++requestSeq
    const timer = setTimeout(async () => {
      if (query === null) {
        linesUnknown = true
        stats = null
        loading = false
        return
      }
      linesUnknown = false
      loading = true
      error = null
      try {
        const result = await fetchDisruptionStats(query)
        if (seq === requestSeq) stats = result
      } catch (e) {
        console.error('stats load failed:', e)
        if (seq === requestSeq) error = apiErrorKey(e, 'errors.statsLoadFailed')
      } finally {
        if (seq === requestSeq) loading = false
      }
    }, 200)
    return () => clearTimeout(timer)
  })

  // ── Art ───────────────────────────────────────────────────────────────────
  const typeItems: FilterPillItem<NoticeType>[] = STATS_TYPES.map((type) => ({
    id: type,
    label: NOTICE_GROUP_META[type].label,
    Icon: NOTICE_GROUP_META[type].Icon,
  }))
  const selectedTypes = $derived(new Set(filters.types))
  function toggleType(type: NoticeType) {
    const next = new Set(filters.types)
    if (next.has(type)) next.delete(type)
    else next.add(type)
    filters.types = STATS_TYPES.filter((candidate) => next.has(candidate))
  }

  // ── Zeitraum ──────────────────────────────────────────────────────────────
  const RANGE_LABEL: Record<StatsRange, string> = {
    '30d': 'stats.range30d', '90d': 'stats.range90d', '365d': 'stats.range365d', '3y': 'stats.range3y',
  }

  // ── Linien ────────────────────────────────────────────────────────────────
  let lineSearch = $state('')
  const lineMatches = $derived.by(() => {
    const q = lineSearch.trim().toLowerCase()
    if (!q) return []
    const names = lines.map((line) => line.name).filter((name) => name.toLowerCase().includes(q) && !filters.lines.includes(name))
    return sortLinesByType(names, (name) => modeByName.get(name) ?? null, isNightLine).slice(0, 24)
  })
  function addLine(name: string) {
    filters.lines = [...new Set([...filters.lines, name])].sort()
    lineSearch = ''
  }
  function removeLine(name: string) {
    filters.lines = filters.lines.filter((candidate) => candidate !== name)
  }

  // ── Haltestelle ───────────────────────────────────────────────────────────
  let stationSearch = $state('')
  let stationMatches = $state<MonitorStation[]>([])
  $effect(() => {
    const q = stationSearch.trim()
    if (q.length < 2) {
      stationMatches = []
      return
    }
    const timer = setTimeout(async () => {
      try {
        const found = await fetchMonitorStations(q)
        if (stationSearch.trim() === q) stationMatches = found.slice(0, 8)
      } catch (e) {
        console.error('station search failed:', e)
        stationMatches = []
      }
    }, 250)
    return () => clearTimeout(timer)
  })
  function pickStation(station: MonitorStation) {
    filters.station = { id: station.id, name: station.name }
    stationSearch = ''
    stationMatches = []
  }

  function resetFilters() {
    filters = { ...emptyStatsFilters(), range: filters.range }
  }
  const hasFilters = $derived(filters.lines.length > 0 || filters.station !== null || filters.types.length > 0)

  // ── Darstellung ───────────────────────────────────────────────────────────
  const numberFormat = $derived(new Intl.NumberFormat(getLocale()))
  const timeline = $derived(stats?.data.timeline ?? [])
  const timelineMax = $derived(Math.max(1, ...timeline.map((bucket) => bucket.count)))
  const topLines = $derived(stats?.data.top_lines ?? [])
  const topLinesMax = $derived(Math.max(1, ...topLines.map((entry) => entry.count)))
  const intervalLabel = $derived(
    stats?.meta.interval === 'month' ? t('stats.perMonth') : stats?.meta.interval === 'week' ? t('stats.perWeek') : t('stats.perDay'),
  )
  function countLabel(count: number): string {
    return count === 1 ? t('stats.countOne', { count: numberFormat.format(count) }) : t('stats.count', { count: numberFormat.format(count) })
  }
  function label(bucketStart: string): string {
    return bucketLabel(bucketStart, stats?.meta.interval ?? 'day', getLocale())
  }
</script>

<MetaTags
  title={cityPageTitle(tMeta('stats.title'), 'section')}
  description={cityTextMeta('statsMetaDescription')}
  canonical={canonicalUrl(cityHref('/statistik'))}
/>

<PageIntro heading={t('stats.heading')}>
  {#snippet subline()}{t('stats.subheading')}{/snippet}
</PageIntro>

<!-- ── Filter: eine Zeile über den Diagrammen, wirken sofort ── -->
<section class="pt-2 pb-3 space-y-3" aria-label={t('filter.button')}>
  <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('stats.range')}>
    <span class="text-xs font-semibold text-muted-foreground uppercase tracking-wider mr-1">{t('stats.range')}</span>
    {#each STATS_RANGES as range (range)}
      <button
        type="button"
        onclick={() => (filters.range = range)}
        aria-pressed={filters.range === range}
        class="h-11 sm:h-8 px-2.5 rounded-full border text-xs font-medium cursor-pointer font-[inherit] transition-colors
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
               {filters.range === range ? 'bg-primary text-primary-foreground border-primary' : 'bg-control shadow-control text-foreground border-transparent'}"
      >{t(RANGE_LABEL[range])}</button>
    {/each}
  </div>

  <FilterPills
    items={typeItems}
    selected={selectedTypes}
    onToggle={toggleType}
    onClear={() => (filters.types = [])}
    ariaLabel={t('stats.types')}
  />

  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
    <!-- Linien -->
    <div class="space-y-1.5">
      <Label for="stats-line-search" class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('stats.lines')}</Label>
      {#if filters.lines.length > 0}
        <div class="flex flex-wrap gap-1.5">
          {#each filters.lines as name (name)}
            <span class="inline-flex items-center gap-0.5">
              <LineBadge line={name} color={badgeColor(lineByName.get(name))} size="md" />
              <button
                type="button"
                onclick={() => removeLine(name)}
                aria-label={t('stats.remove', { name })}
                class="size-7 rounded-md bg-transparent border-none cursor-pointer flex items-center justify-center text-muted-foreground hover:text-foreground
                       focus-visible:outline-2 focus-visible:outline-ring"
              ><X class="size-3.5" aria-hidden="true" /></button>
            </span>
          {/each}
        </div>
      {/if}
      <div class="relative">
        <Search class="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" aria-hidden="true" />
        <Input id="stats-line-search" bind:value={lineSearch} placeholder={t('stats.lineSearch')} autocomplete="off" class="pl-8 h-9 text-sm" />
      </div>
      {#if lineSearch.trim()}
        <div class="flex flex-wrap gap-1.5">
          {#each lineMatches as name (name)}
            <LineBadge line={name} color={badgeColor(lineByName.get(name))} size="lg" onclick={() => addLine(name)} />
          {:else}
            <p class="text-xs text-muted-foreground">{t('stats.noMatches')}</p>
          {/each}
        </div>
      {/if}
    </div>

    <!-- Haltestelle -->
    <div class="space-y-1.5">
      <Label for="stats-station-search" class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('stats.station')}</Label>
      {#if filters.station}
        <span class="inline-flex items-center gap-1 h-8 pl-2.5 pr-1 rounded-full bg-control shadow-control border border-transparent text-sm">
          <MapPin class="size-3.5 text-muted-foreground" aria-hidden="true" />
          {filters.station.name ?? '…'}
          <button
            type="button"
            onclick={() => (filters.station = null)}
            aria-label={t('stats.remove', { name: filters.station.name ?? '' })}
            class="size-6 rounded-full bg-transparent border-none cursor-pointer flex items-center justify-center text-muted-foreground hover:text-foreground
                   focus-visible:outline-2 focus-visible:outline-ring"
          ><X class="size-3.5" aria-hidden="true" /></button>
        </span>
      {:else}
        <div class="relative">
          <Search class="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" aria-hidden="true" />
          <Input id="stats-station-search" bind:value={stationSearch} placeholder={t('stats.stationSearch')} autocomplete="off" class="pl-8 h-9 text-sm" />
        </div>
        {#if stationMatches.length > 0}
          <ul class="rounded-lg border border-border divide-y divide-border bg-popover">
            {#each stationMatches as station (station.id)}
              <li>
                <button
                  type="button"
                  onclick={() => pickStation(station)}
                  class="w-full min-h-10 px-3 text-left text-sm bg-transparent border-none cursor-pointer hover:bg-muted
                         focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {station.name}
                  {#if station.municipality !== CITIES[currentCity()].name}<span class="text-muted-foreground"> · {station.municipality}</span>{/if}
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      {/if}
      <p class="text-xs text-muted-foreground">{t('stats.stationHint')}</p>
    </div>
  </div>

  {#if hasFilters}
    <button
      type="button"
      onclick={resetFilters}
      class="text-xs text-link bg-transparent border-none cursor-pointer font-[inherit] min-h-11 sm:min-h-8 px-0"
    >{t('stats.reset')}</button>
  {/if}
</section>

{#if error}
  <div class="rounded-md border border-destructive p-5 text-sm text-destructive">{t(error)}</div>
{:else if linesUnknown}
  <p class="text-muted-foreground text-sm py-8 text-center">{t('stats.linesUnknown')}</p>
{:else if loading && !stats}
  <div class="space-y-3" aria-busy="true">
    <div class="h-24 rounded-lg border bg-muted animate-pulse"></div>
    <div class="h-48 rounded-lg border bg-muted animate-pulse"></div>
  </div>
{:else if stats}
  <div class="space-y-5 transition-opacity {loading ? 'opacity-60' : ''}" aria-busy={loading}>
    <!-- ── Kennzahlen ── -->
    <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
      <div class="col-span-2 sm:col-span-3 lg:col-span-1 rounded-lg border border-border p-3">
        <p class="text-xs text-muted-foreground">{t('stats.total')}</p>
        <p class="text-3xl font-bold tabular-nums leading-tight">{numberFormat.format(stats.data.total)}</p>
      </div>
      {#each stats.data.by_type as entry (entry.type)}
        {@const meta = NOTICE_GROUP_META[entry.type]}
        <div class="rounded-lg border border-border p-3">
          <p class="flex items-center gap-1.5 text-xs text-muted-foreground">
            <meta.Icon
              class="size-3.5 shrink-0"
              style="color: var({meta.accentVar ?? '--destructive'})"
              aria-hidden="true"
            />
            {meta.label()}
          </p>
          <p class="text-xl font-semibold tabular-nums leading-tight">{numberFormat.format(entry.count)}</p>
        </div>
      {/each}
    </section>

    {#if stats.data.total === 0}
      <p class="text-muted-foreground text-sm py-5 text-center">{t('stats.empty')}</p>
    {:else}
      <!-- ── Verlauf: eine Reihe, Balken je Zeitabschnitt ── -->
      <section class="space-y-2">
        <h2 class="text-base font-semibold">
          {t('stats.timeline')} <span class="font-normal text-muted-foreground text-sm">{intervalLabel}</span>
        </h2>
        <div class="rounded-lg border border-border p-3">
          <div class="flex items-stretch gap-3">
            <div class="flex flex-col justify-between text-xs text-muted-foreground tabular-nums text-right" aria-hidden="true">
              <span>{numberFormat.format(timelineMax)}</span>
              <span>0</span>
            </div>
            <div
              class="relative flex-1 h-44 flex items-end border-b border-l border-border/70"
              style="gap: {timeline.length > 60 ? 1 : 2}px"
              role="img"
              aria-label="{t('stats.timeline')} {intervalLabel}"
            >
              {#each timeline as bucket (bucket.bucket_start)}
                <div class="group relative flex-1 h-full flex items-end min-w-0">
                  <div
                    class="w-full bg-primary rounded-t-[3px] group-hover:opacity-80"
                    style="height: {(bucket.count / timelineMax) * 100}%; min-height: {bucket.count > 0 ? 2 : 0}px"
                  ></div>
                  <span
                    class="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block z-10
                           whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-xs shadow-sm"
                  >{label(bucket.bucket_start)}: <strong class="tabular-nums">{numberFormat.format(bucket.count)}</strong></span>
                </div>
              {/each}
            </div>
          </div>
          {#if timeline.length > 0}
            <div class="flex justify-between pl-8 pt-1 text-xs text-muted-foreground" aria-hidden="true">
              <span>{label(timeline[0].bucket_start)}</span>
              <span>{label(timeline[timeline.length - 1].bucket_start)}</span>
            </div>
          {/if}
          <details class="pt-2">
            <summary class="text-xs text-link cursor-pointer">{t('stats.showTable')}</summary>
            <div class="max-h-64 overflow-y-auto mt-2">
              <table class="w-full text-sm">
                <thead>
                  <tr class="text-left text-xs text-muted-foreground">
                    <th class="font-medium py-1">{t('stats.tablePeriod')}</th>
                    <th class="font-medium py-1 text-right">{t('stats.tableCount')}</th>
                  </tr>
                </thead>
                <tbody>
                  {#each timeline as bucket (bucket.bucket_start)}
                    <tr class="border-t border-border/60">
                      <td class="py-1">{label(bucket.bucket_start)}</td>
                      <td class="py-1 text-right tabular-nums">{numberFormat.format(bucket.count)}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </section>

      <!-- ── Meistbetroffene Linien ── -->
      <section class="space-y-2">
        <h2 class="text-base font-semibold">{t('stats.topLines')}</h2>
        {#if topLines.length === 0}
          <p class="text-sm text-muted-foreground">{t('stats.noTopLines')}</p>
        {:else}
          <ol class="rounded-lg border border-border p-3 space-y-2">
            {#each topLines as entry (entry.line.id)}
              <li class="flex items-center gap-3">
                <span class="w-14 shrink-0 flex justify-end">
                  <LineBadge line={entry.line.name} color={badgeColor(entry.line)} size="md" href={hasLinePage(entry.line) ? cityHref(`/linie/${lineNameToSlug(entry.line.name)}/`) : undefined} />
                </span>
                <span class="flex-1 h-3 rounded-r-[3px] bg-muted overflow-hidden" aria-hidden="true">
                  <span class="block h-full bg-primary rounded-r-[3px]" style="width: {(entry.count / topLinesMax) * 100}%"></span>
                </span>
                <span class="shrink-0 min-w-24 text-sm tabular-nums text-right whitespace-nowrap">{countLabel(entry.count)}</span>
              </li>
            {/each}
          </ol>
        {/if}
      </section>
    {/if}

    <p class="text-xs text-muted-foreground">{t('stats.note')} <a href={helpPath('statistik-hinweise')} class="text-link underline">{t('stats.notesLink')}</a></p>
  </div>
{/if}
