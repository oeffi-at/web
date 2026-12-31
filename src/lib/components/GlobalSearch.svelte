<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Die eine Suche der Seite: Linien, Haltestellen und aktuelle Meldungen
  (früher gab es auf der Startseite ein zweites Feld, das nur die
  Meldungsliste filterte — zwei Felder mit unterschiedlichem Verhalten).
  Meldungs-Treffer kommen aus dem Store der aktiven Meldungen, den die
  Startseite ohnehin füllt; auf anderen Seiten wird er bei der ersten Suche
  einmal geladen. Keine neue Backend-Fläche: Linien-Treffer kommen
  aus dem ohnehin schon einmal pro Seitenaufruf geladenen `fetchLines()`
  (client-seitig gefiltert, die Namensliste ist klein und stabil), Stations-
  Treffer aus der bestehenden, bereits debounced genutzten `fetchMonitorStations`
  (exakt dasselbe 300ms/2-Zeichen-Muster wie /abfahrtsmonitor — siehe dort).

  Ein Stations-Treffer verlinkt auf die kanonische Haltestellenseite,
  statt hier selbst noch stationsbezogene Störungen nachzuladen: diese Seite
  ruft `fetchMonitorStationDisruptions` bereits real auf und zeigt sie an
  (oeffi-api ADR-0023, RBL-korrelierte Störungen) — die "auch mit
  zugehörigen Störungen"-Anforderung ist damit durch reine Verlinkung erfüllt,
  ohne einen weiteren Fetch oder eine zusätzliche Rate-Limit-Fläche.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import { goto } from '$app/navigation'
  import { fetchLines } from '#lib/api/disruptions.js'
  import { fetchMonitorStations, type MonitorStation } from '#lib/api/monitor.js'
  import type { Line } from '#lib/types/index.js'
  import { lineNameToSlug } from '#lib/lineSlug.js'
  import { hasLinePage } from '#lib/linePage.js'
  import { lineSearchLabel, searchLines } from '#lib/lineSearch.js'
  import { matchesDisruptionSearch } from '#lib/disruptionSearch.js'
  import { localizeDisruption } from '#lib/disruptionLocalization.js'
  import { disruptions, loading as disruptionsLoading, loadDisruptions } from '#lib/stores/disruptions.js'
  import type { Disruption } from '#lib/types/index.js'
  import { stationPath } from '#lib/stationPath.js'
  import LineBadge from './LineBadge.svelte'
  import { Input } from '#lib/components/ui/input/index.js'
  import SearchIcon from '@lucide/svelte/icons/search'
  import MapPin from '@lucide/svelte/icons/map-pin'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import { t, getLocale } from '#lib/i18n/index.js'

  interface Props {
    /** Sheet (Mobile): Ergebnisse im normalen Fluss, Sheet liefert bereits Overlay/Rahmen.
        Inline (Desktop): Ergebnisse als abgesetztes Dropdown unter dem Eingabefeld. */
    variant?: 'inline' | 'sheet'
    /** Nach Auswahl eines Treffers aufgerufen — schließt z. B. das umgebende Sheet. */
    onNavigate?: () => void
    autofocus?: boolean
  }
  let { variant = 'inline', onNavigate, autofocus = false }: Props = $props()

  const SEARCH_DEBOUNCE_MS = 300
  const MIN_QUERY_LENGTH = 2
  /** Linien schon ab einem Zeichen: einstellige Namen wie „D“ oder „2“. */
  const MIN_LINE_QUERY_LENGTH = 1
  const MAX_LINE_RESULTS = 5
  const MAX_STATION_RESULTS = 6
  const MAX_DISRUPTION_RESULTS = 5

  let query = $state('')
  let allLines = $state<Line[] | null>(null)
  let stationResults = $state<MonitorStation[]>([])
  let searching = $state(false)
  let searchTimer: ReturnType<typeof setTimeout> | null = null

  const lineResults = $derived.by(() => {
    const q = query.trim()
    if (q.length < MIN_LINE_QUERY_LENGTH || !allLines) return []
    return searchLines(allLines.filter(hasLinePage), q, MAX_LINE_RESULTS)
  })
  const visibleStationResults = $derived(stationResults.slice(0, MAX_STATION_RESULTS))

  const isActive = $derived(query.trim().length >= MIN_QUERY_LENGTH || lineResults.length > 0)
  // Aktuelle Meldungen: derselbe Abgleich wie früher im Feld der Startseite.
  const disruptionResults = $derived.by(() => {
    const q = query.trim()
    if (q.length < MIN_QUERY_LENGTH) return []
    const locale = getLocale()
    const hits: Array<{ d: Disruption; title: string; lang: string }> = []
    for (const d of $disruptions) {
      const view = localizeDisruption(d, locale)
      if (!matchesDisruptionSearch(d, q, view.title)) continue
      hits.push({ d, title: view.title, lang: view.lang === 'de' ? 'de' : 'en' })
      if (hits.length === MAX_DISRUPTION_RESULTS) break
    }
    return hits
  })

  const hasResults = $derived(lineResults.length > 0 || stationResults.length > 0 || disruptionResults.length > 0)
  const showEmpty = $derived(isActive && !searching && !$disruptionsLoading && !hasResults)

  // Pfeiltasten/Enter/Escape über eine einzige,
  // flache Liste in Anzeigereihenfolge (Linien zuerst, dann Haltestellen) —
  // dieselbe Reihenfolge, in der die zwei {#each}-Blöcke unten rendern.
  type ResultItem =
    | { type: 'line'; line: Line }
    | { type: 'station'; station: MonitorStation }
    | { type: 'disruption'; id: string }
  const combinedResults = $derived<ResultItem[]>([
    ...lineResults.map((line): ResultItem => ({ type: 'line', line })),
    ...visibleStationResults.map((station): ResultItem => ({ type: 'station', station })),
    ...disruptionResults.map(({ d }): ResultItem => ({ type: 'disruption', id: d.id })),
  ])
  let activeIndex = $state(-1)
  let disruptionsRequested = false

  async function ensureLinesLoaded() {
    if (allLines !== null) return
    try {
      allLines = await fetchLines()
    } catch {
      allLines = []
    }
  }

  $effect(() => {
    const q = query.trim()
    if (searchTimer) clearTimeout(searchTimer)
    activeIndex = -1

    // Vor dem Early-Return: Linien sind schon ab einem Zeichen suchbar.
    if (q.length >= MIN_LINE_QUERY_LENGTH) void ensureLinesLoaded()

    if (q.length < MIN_QUERY_LENGTH) {
      stationResults = []
      searching = false
      return
    }

    // Die Startseite hält den Store aktuell; anderswo einmal je Seitenaufruf laden.
    if (!disruptionsRequested && $disruptions.length === 0 && !$disruptionsLoading) {
      disruptionsRequested = true
      void loadDisruptions()
    }

    searchTimer = setTimeout(async () => {
      searching = true
      try {
        stationResults = await fetchMonitorStations(q)
      } catch {
        stationResults = []
      } finally {
        searching = false
      }
    }, SEARCH_DEBOUNCE_MS)
  })

  function reset() {
    query = ''
    stationResults = []
    activeIndex = -1
  }

  function goToLine(line: Line) {
    reset()
    onNavigate?.()
    void goto(cityHref(`/linie/${lineNameToSlug(line.name)}`))
  }

  function goToStation(station: MonitorStation) {
    reset()
    onNavigate?.()
    void goto(cityHref(stationPath(station)))
  }

  function goToDisruption(id: string) {
    reset()
    onNavigate?.()
    void goto(cityHref(`/stoerung/${id}`))
  }

  function selectResult(item: ResultItem) {
    if (item.type === 'line') goToLine(item.line)
    else if (item.type === 'station') goToStation(item.station)
    else goToDisruption(item.id)
  }

  function handleKeydown(e: KeyboardEvent) {
    if (combinedResults.length === 0) {
      if (e.key === 'Escape') reset()
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      activeIndex = activeIndex < combinedResults.length - 1 ? activeIndex + 1 : 0
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      activeIndex = activeIndex > 0 ? activeIndex - 1 : combinedResults.length - 1
    } else if (e.key === 'Enter') {
      e.preventDefault()
      // Doc §10: "Enter öffnet besten Treffer" — ohne explizite
      // Pfeiltasten-Auswahl zählt der erste Treffer als bester.
      const item = combinedResults[activeIndex >= 0 ? activeIndex : 0]
      if (item) selectResult(item)
    } else if (e.key === 'Escape') {
      // Kein preventDefault/stopPropagation — das umgebende mobile Sheet
      // (Dialog-Primitive) darf sein eigenes Escape-Verhalten unverändert
      // behalten, dies räumt hier nur das eigene Such-State auf.
      reset()
    }
  }
</script>

<div class="relative w-full">
  <div class="relative">
    <SearchIcon
      class="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none"
      aria-hidden="true"
    />
    <Input
      bind:value={query}
      {autofocus}
      type="search"
      placeholder={t('search.placeholder')}
      aria-label={t('search.placeholder')}
      role="combobox"
      aria-expanded={isActive}
      aria-controls="global-search-results"
      aria-activedescendant={activeIndex >= 0 ? `global-search-option-${activeIndex}` : undefined}
      onkeydown={handleKeydown}
      class="pl-9 rounded-lg"
    />
  </div>

  {#if isActive}
    <div
      id="global-search-results"
      role="listbox"
      class="{variant === 'inline'
        ? 'absolute left-0 right-0 top-full mt-1.5 z-50 rounded-lg border border-border bg-popover shadow-md max-h-96 overflow-y-auto'
        : 'mt-3'}"
    >
      {#if lineResults.length > 0}
        <p class="px-3 pt-2 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          {t('search.linesHeading')}
        </p>
        {#each lineResults as line, i (line.name)}
          {@const label = lineSearchLabel(line.name)}
          <button
            type="button"
            id="global-search-option-{i}"
            role="option"
            aria-selected={activeIndex === i}
            onclick={() => goToLine(line)}
            onmouseenter={() => (activeIndex = i)}
            class="w-full flex items-center gap-2 px-3 py-2 text-left rounded-lg
                   hover:bg-muted focus-visible:bg-muted focus-visible:outline-none
                   {activeIndex === i ? 'bg-muted' : ''}"
          >
            <LineBadge line={line.name} size="sm" />
            <span class="text-sm font-medium">{line.name}</span>
            {#if label}
              <span class="text-xs text-muted-foreground truncate">{label}</span>
            {/if}
          </button>
        {/each}
      {/if}

      {#if visibleStationResults.length > 0}
        <p class="px-3 pt-2 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          {t('search.stationsHeading')}
        </p>
        {#each visibleStationResults as station, i (station.id)}
          {@const optionIndex = lineResults.length + i}
          <button
            type="button"
            id="global-search-option-{optionIndex}"
            role="option"
            aria-selected={activeIndex === optionIndex}
            onclick={() => goToStation(station)}
            onmouseenter={() => (activeIndex = optionIndex)}
            class="w-full flex items-center gap-2 px-3 py-2 text-left rounded-lg
                   hover:bg-muted focus-visible:bg-muted focus-visible:outline-none
                   {activeIndex === optionIndex ? 'bg-muted' : ''}"
          >
            <MapPin class="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
            <span class="text-sm font-medium truncate">{station.name}</span>
            <span class="text-xs text-muted-foreground truncate">{station.municipality}</span>
          </button>
        {/each}
      {/if}

      {#if disruptionResults.length > 0}
        <p class="px-3 pt-2 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          {t('search.disruptionsHeading')}
        </p>
        {#each disruptionResults as hit, i (hit.d.id)}
          {@const optionIndex = lineResults.length + visibleStationResults.length + i}
          {@const hitLines = hit.d.impacts.map((impact) => impact.line).filter((line): line is string => line !== null)}
          <button
            type="button"
            id="global-search-option-{optionIndex}"
            role="option"
            aria-selected={activeIndex === optionIndex}
            onclick={() => goToDisruption(hit.d.id)}
            onmouseenter={() => (activeIndex = optionIndex)}
            class="w-full flex items-center gap-2 px-3 py-2 text-left rounded-lg
                   hover:bg-muted focus-visible:bg-muted focus-visible:outline-none
                   {activeIndex === optionIndex ? 'bg-muted' : ''}"
          >
            {#if hitLines.length > 0}
              <LineBadge line={hitLines[0]} size="sm" />
            {:else}
              <TriangleAlert class="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
            {/if}
            <span class="text-sm font-medium truncate" lang={hit.lang}>{hit.title}</span>
          </button>
        {/each}
      {/if}

      {#if showEmpty}
        <p class="px-3 py-3 text-sm text-muted-foreground">{t('search.noResults')}</p>
      {/if}
    </div>
  {/if}
</div>
