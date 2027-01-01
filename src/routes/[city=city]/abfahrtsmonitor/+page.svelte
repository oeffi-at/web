<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { cityHref, cityName, cityPageTitle } from '#lib/site/current.js'
  import HelpLink from '#lib/components/HelpLink.svelte'
  import { onDestroy, onMount } from 'svelte'
  import { page } from '$app/state'
  import { goto } from '$app/navigation'
  import {
    fetchMonitorDepartures,
    fetchMonitorStationDirectory,
    fetchMonitorStations,
    resolveStoredStation,
    type MonitorDepartures,
    type MonitorStation,
  } from '#lib/api/monitor.js'
  import { apiErrorKey } from '#lib/api/error-message.js'
  import { t, tMeta } from '#lib/i18n/index.js'
  import { formatRelative } from '#lib/i18n/datetime.js'
  import {
    getFavorites,
    getRecentSearches,
    migrateStoredStationIds,
    removeFavorite,
    type MonitorStationRef,
    type RecentSearch,
  } from '#lib/monitorHistory.js'
  import {
    nearestStations, formatStationDistance, geolocationErrorState,
    type NearbyStation, type NearbyState,
  } from '#lib/nearbyStations.js'
  import { stationPath } from '#lib/stationPath.js'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import { Input } from '#lib/components/ui/input/index.js'
  import { Label } from '#lib/components/ui/label/index.js'
  import { Button } from '#lib/components/ui/button/index.js'
  import Search from '@lucide/svelte/icons/search'
  import LocateFixed from '@lucide/svelte/icons/locate-fixed'
  import X from '@lucide/svelte/icons/x'

  const EXAMPLE_CANDIDATE_NAMES = ['Praterstern', 'Karlsplatz', 'Meidling Bahnhof', 'Simmering Hauptstraße']
  const SEARCH_DEBOUNCE_MS = 300
  const MIN_QUERY_LENGTH = 2
  const MAX_NEARBY_DISTANCE_M = 5_000
  const MAX_NEARBY_STATIONS = 5

  let search = $state('')
  let results = $state<MonitorStation[]>([])
  let searching = $state(false)
  let searchError = $state<string | null>(null)
  let searchTimer: ReturnType<typeof setTimeout> | null = null

  let recentSearches = $state<RecentSearch[]>([])
  let favorites = $state<MonitorStationRef[]>([])
  let validatedExamples = $state<MonitorStationRef[]>([])
  let managingFavorites = $state(false)
  let favoriteCountdowns = $state<Map<number, number | null>>(new Map())

  let nearbyState = $state<NearbyState>('idle')
  let nearbyStations = $state<NearbyStation[]>([])

  $effect(() => {
    const query = search.trim()
    if (searchTimer) clearTimeout(searchTimer)

    if (query.length < MIN_QUERY_LENGTH) {
      results = []
      searchError = null
      searching = false
      return
    }

    searchTimer = setTimeout(async () => {
      searching = true
      searchError = null
      try {
        results = await fetchMonitorStations(query)
      } catch (error) {
        console.error('station search failed:', error)
        searchError = apiErrorKey(error, 'monitor.searchError')
      } finally {
        searching = false
      }
    }, SEARCH_DEBOUNCE_MS)
  })

  function soonestCountdown(data: MonitorDepartures): number | null {
    const departures = data.platforms.flatMap((platform) => platform.departures)
    return departures.length > 0 ? Math.min(...departures.map((departure) => departure.countdown)) : null
  }

  async function loadFavoriteCountdowns() {
    const entries = await Promise.all(favorites.map(async (favorite) => {
      try {
        const data = await fetchMonitorDepartures(favorite.id)
        return [favorite.id, data ? soonestCountdown(data) : null] as const
      } catch {
        return [favorite.id, null] as const
      }
    }))
    favoriteCountdowns = new Map(entries)
  }

  // Den Verlauf schreibt die Haltestellenseite selbst (StationMonitor).
  function openStation(station: MonitorStationRef) {
    void goto(cityHref(stationPath(station)))
  }

  function removeFavoriteEntry(id: number) {
    favorites = removeFavorite(id, favorites)
    favoriteCountdowns.delete(id)
    favoriteCountdowns = new Map(favoriteCountdowns)
  }

  async function loadValidatedExamples() {
    const found = await Promise.all(
      EXAMPLE_CANDIDATE_NAMES.map(async (name) => {
        try {
          return (await fetchMonitorStations(name))[0] ?? null
        } catch {
          return null
        }
      }),
    )
    const seen = new Set<number>()
    validatedExamples = found.filter((station): station is MonitorStation => {
      if (!station || seen.has(station.id)) return false
      seen.add(station.id)
      return true
    })
  }

  function handleGeolocationError(error: GeolocationPositionError) {
    nearbyStations = []
    nearbyState = geolocationErrorState(error)
  }

  function locateNearby() {
    search = ''
    results = []
    searchError = null
    nearbyStations = []

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      nearbyState = 'unsupported'
      return
    }

    nearbyState = 'locating'
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        nearbyState = 'loading'
        try {
          const directory = await fetchMonitorStationDirectory()
          nearbyStations = nearestStations(
            { lat: position.coords.latitude, lon: position.coords.longitude },
            directory,
            MAX_NEARBY_DISTANCE_M,
            MAX_NEARBY_STATIONS,
          )
          nearbyState = nearbyStations.length > 0 ? 'ready' : 'empty'
        } catch (error) {
          console.error('station directory failed:', error)
          nearbyStations = []
          nearbyState = 'error'
        }
      },
      handleGeolocationError,
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    )
  }

  function nearbyMessageKey(state: NearbyState): string | null {
    if (state === 'locating') return 'monitor.nearbyLocating'
    if (state === 'loading') return 'monitor.nearbyLoading'
    if (state === 'empty') return 'monitor.nearbyEmpty'
    if (state === 'unsupported') return 'monitor.nearbyUnsupported'
    if (state === 'denied') return 'monitor.nearbyDenied'
    if (state === 'timeout') return 'monitor.nearbyTimeout'
    if (state === 'unavailable') return 'monitor.nearbyUnavailable'
    if (state === 'error') return 'monitor.nearbyError'
    return null
  }

  onMount(async () => {
    await migrateStoredStationIds(resolveStoredStation)
    recentSearches = getRecentSearches()
    favorites = getFavorites()
    if (favorites.length > 0) void loadFavoriteCountdowns()
    void loadValidatedExamples()

    const searchParam = page.url.searchParams.get('search')
    if (searchParam) search = searchParam
  })

  onDestroy(() => {
    if (searchTimer) clearTimeout(searchTimer)
  })
</script>

<MetaTags
  title={cityPageTitle(tMeta('monitor.title'), 'section')}
  description={tMeta('monitor.metaDescription')}
  canonical={canonicalUrl(cityHref('/abfahrtsmonitor'))}
/>

<h1 class="sr-only">{t('monitor.title')}</h1>

<div class="space-y-5">
  <div class="space-y-1 pb-1">
    <p class="eyebrow">{t('nav.monitor')}</p>
    <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('monitor.welcomeTitle')}</h2>
    <p class="text-sm text-muted-foreground max-w-md">{t('monitor.subtitle', { city: cityName() })}</p>
    <p class="text-xs text-muted-foreground">{t('support.embedHelp')} <a href="/einbetten" class="text-link hover:underline">{t('support.embedAction')}</a></p>
  </div>

  <div class="flex flex-col sm:flex-row gap-2">
    <div class="relative flex-1">
      <Label for="monitor-search" class="sr-only">{t('monitor.searchLabel')}</Label>
      <Search class="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-muted-foreground pointer-events-none" aria-hidden="true" />
      <Input
        id="monitor-search"
        bind:value={search}
        placeholder={t('monitor.searchPlaceholder')}
        class="pl-11 h-14 text-base"
      />
    </div>
    <Button
      variant="outline"
      class="h-14 px-5 shrink-0"
      onclick={locateNearby}
      disabled={nearbyState === 'locating' || nearbyState === 'loading'}
    >
      <LocateFixed class="size-4" aria-hidden="true" />
      {t('buttons.locateMe')}
    </Button>
  </div>

  <HelpLink section="in-der-naehe" />

  {#if search.trim().length > 0 && search.trim().length < MIN_QUERY_LENGTH}
    <p class="text-xs text-muted-foreground">{t('monitor.searchHint')}</p>
  {/if}

  {#if search.trim().length >= MIN_QUERY_LENGTH || searchError}
    {#if searchError}
      <div role="alert" class="rounded-md border border-destructive p-5 text-sm text-destructive">{t(searchError)}</div>
    {:else if searching}
      <div class="space-y-2" aria-live="polite">
        <span class="sr-only">{t('monitor.searching')}</span>
        {#each Array(3) as _}
          <div class="h-14 rounded-lg border bg-muted animate-pulse"></div>
        {/each}
      </div>
    {:else if results.length === 0}
      <p aria-live="polite" class="text-muted-foreground text-sm py-5 text-center">{t('monitor.noResults')}</p>
    {:else}
      <ul class="space-y-2">
        {#each results as station (station.id)}
          <li>
            <button
              type="button"
              onclick={() => openStation(station)}
              class="w-full text-left min-h-11 rounded-lg border border-border bg-card px-3.5 py-2.5
                     hover:bg-muted transition-colors cursor-pointer font-[inherit]
                     focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span class="block text-sm font-medium">{station.name}</span>
              <span class="block text-xs text-muted-foreground">{station.municipality}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  {:else if nearbyState !== 'idle'}
    {@const messageKey = nearbyMessageKey(nearbyState)}
    <section class="space-y-2" aria-live="polite" aria-busy={nearbyState === 'locating' || nearbyState === 'loading'}>
      <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('monitor.nearbyHeading')}</p>
      {#if nearbyState === 'ready'}
        <ul class="space-y-2">
          {#each nearbyStations as station (station.id)}
            <li>
              <button
                type="button"
                onclick={() => openStation(station)}
                class="w-full min-h-14 rounded-lg border border-border bg-card px-3.5 py-2.5
                       hover:bg-muted transition-colors cursor-pointer font-[inherit] text-left
                       focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span class="flex items-center justify-between gap-3">
                  <span class="font-medium text-sm">{station.name}</span>
                  <span class="text-xs text-muted-foreground shrink-0">{formatStationDistance(station.distance_m)}</span>
                </span>
                {#if station.lines.length > 0}
                  <span class="flex flex-wrap gap-1 mt-1.5">
                    {#each station.lines.slice(0, 8) as line (line)}
                      <LineBadge {line} size="sm" />
                    {/each}
                    {#if station.lines.length > 8}
                      <span class="text-xs text-muted-foreground self-center">+{station.lines.length - 8}</span>
                    {/if}
                  </span>
                {/if}
              </button>
            </li>
          {/each}
        </ul>
      {:else if messageKey}
        <div class="rounded-lg border border-border bg-card px-5 py-3 text-sm text-muted-foreground">
          <p>{t(messageKey)}</p>
          {#if !['locating', 'loading'].includes(nearbyState)}
            <button
              type="button"
              onclick={locateNearby}
              class="mt-2 text-link bg-transparent border-none p-0 cursor-pointer font-[inherit] text-sm"
            >{t('monitor.nearbyRetry')}</button>
          {/if}
        </div>
      {/if}
    </section>
  {:else}
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-5">
      <div class="space-y-2">
        <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('monitor.recentHeading')}</p>
        {#if recentSearches.length === 0}
          <p class="text-xs text-muted-foreground py-2">{t('monitor.recentEmpty')}</p>
        {:else}
          <ul class="space-y-1.5">
            {#each recentSearches.slice(0, 5) as station (station.id)}
              <li>
                <button
                  type="button"
                  onclick={() => openStation(station)}
                  class="w-full flex items-center justify-between gap-2 min-h-11 px-2.5 rounded-lg
                         hover:bg-muted transition-colors cursor-pointer font-[inherit] bg-transparent border-none text-left
                         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span class="text-sm font-medium truncate">{station.name}</span>
                  <span class="text-xs text-muted-foreground shrink-0">{formatRelative(station.viewedAt)}</span>
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </div>

      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('monitor.favoritesHeading')}</p>
          {#if favorites.length > 0}
            <button
              type="button"
              onclick={() => (managingFavorites = !managingFavorites)}
              class="min-h-11 px-2 text-xs text-link bg-transparent border-none cursor-pointer font-[inherit]"
            >{managingFavorites ? t('filter.close') : t('monitor.manageFavorites')}</button>
          {/if}
        </div>
        {#if favorites.length === 0}
          <p class="text-xs text-muted-foreground py-2">{t('monitor.favoritesEmpty')}</p>
        {:else}
          <ul class="space-y-1.5">
            {#each favorites as favorite (favorite.id)}
              {@const countdown = favoriteCountdowns.get(favorite.id)}
              <li class="flex items-center gap-1">
                <button
                  type="button"
                  onclick={() => openStation(favorite)}
                  class="flex-1 min-w-0 flex items-center justify-between gap-2 min-h-11 px-2.5 rounded-lg
                         hover:bg-muted transition-colors cursor-pointer font-[inherit] bg-transparent border-none text-left
                         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span class="text-sm font-medium truncate">{favorite.name}</span>
                  {#if countdown !== undefined}
                    <span class="text-xs text-muted-foreground shrink-0">
                      {countdown === null ? '–' : countdown <= 0 ? t('monitor.now') : t('monitor.minutes', { count: countdown })}
                    </span>
                  {/if}
                </button>
                {#if managingFavorites}
                  <button
                    type="button"
                    onclick={() => removeFavoriteEntry(favorite.id)}
                    aria-label={t('monitor.removeFavorite', { name: favorite.name })}
                    class="shrink-0 size-11 rounded-full bg-control shadow-control border-none cursor-pointer flex items-center justify-center text-muted-foreground
                           focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  ><X class="size-4" aria-hidden="true" /></button>
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
      </div>

      {#if validatedExamples.length > 0}
        <div class="space-y-2">
          <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('monitor.examplesHeading')}</p>
          <ul class="space-y-1.5">
            {#each validatedExamples as station (station.id)}
              <li>
                <button
                  type="button"
                  onclick={() => openStation(station)}
                  class="w-full flex items-center gap-2 min-h-11 px-2.5 rounded-lg
                         hover:bg-muted transition-colors cursor-pointer font-[inherit] bg-transparent border-none text-left
                         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Search class="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
                  <span class="text-sm truncate">{station.name}</span>
                </button>
              </li>
            {/each}
          </ul>
        </div>
      {/if}
    </div>
  {/if}
</div>
