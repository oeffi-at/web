<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import { replaceState } from '$app/navigation'
  import { canonicalUrl } from '#lib/site/paths.js'
  import { cityHref, cityPageTitle } from '#lib/site/current.js'
  import { t, tMeta } from '#lib/i18n/index.js'
  import { fetchMonitorStation } from '#lib/api/monitor.js'
  import { fetchJourneys, type JourneysFailure, type JourneysResponse } from '#lib/api/journeys.js'
  import {
    journeySearchQuery,
    parseJourneySearch,
    viennaWallClock,
    viennaWallClockToIso,
    journeyKey,
    mergeJourneys,
    endpointRef,
    samePlace,
    type EndpointRef,
    type PlaceChoice,
  } from '#lib/journeys.js'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import PlaceField from '#lib/components/journey/PlaceField.svelte'
  import JourneyCard from '#lib/components/journey/JourneyCard.svelte'
  import { Button } from '#lib/components/ui/button/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import { Label } from '#lib/components/ui/label/index.js'
  import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down'
  import Search from '@lucide/svelte/icons/search'

  type TimeMode = 'now' | 'depart' | 'arrive'

  let from = $state<PlaceChoice | null>(null)
  let to = $state<PlaceChoice | null>(null)
  /** Namen von Start und Ziel zur angezeigten Suche (die API nennt Koordinaten nicht). */
  let searchedNames = $state<{ from: string; to: string } | null>(null)
  let timeMode = $state<TimeMode>('now')
  let wallClock = $state('')

  let searching = $state(false)
  let requestSeq = 0
  let formError = $state<string | null>(null)
  let failure = $state<JourneysFailure | null>(null)
  let result = $state<JourneysResponse | null>(null)
  /** „Spätere Verbindungen“ lädt gerade. */
  let loadingLater = $state(false)

  const disruptionsById = $derived(new Map((result?.disruptions ?? []).map((d) => [d.id, d])))

  const FAILURE_KEYS: Record<JourneysFailure, string> = {
    disabled: 'journey.errorDisabled',
    unavailable: 'journey.errorUnavailable',
    not_found: 'journey.errorNotFound',
    rate_limited: 'errors.rateLimited',
    error: 'journey.errorGeneric',
  }

  function swap() {
    ;[from, to] = [to, from]
  }

  function chooseMode(mode: TimeMode) {
    timeMode = mode
    if (mode !== 'now' && wallClock === '') wallClock = viennaWallClock(Date.now())
  }

  function currentSearch() {
    return {
      from: endpointRef(from),
      to: endpointRef(to),
      time: timeMode === 'now' || wallClock === '' ? null : wallClock,
      arriveBy: timeMode === 'arrive',
    }
  }

  async function runSearch(timeIso?: string, append = false) {
    if (!from || !to) {
      formError = 'journey.needBoth'
      return
    }
    if (samePlace(from, to)) {
      formError = 'journey.sameStation'
      return
    }
    formError = null
    const search = currentSearch()
    replaceState(location.pathname + journeySearchQuery(search), {})

    // Jede Suche bekommt eine Nummer; eine Antwort, die nicht mehr zur
    // neuesten Anfrage gehört (etwa „Spätere“ nach einer neuen Suche), fällt weg.
    const seq = ++requestSeq
    if (append) loadingLater = true
    else {
      loadingLater = false
      searching = true
      failure = null
      result = null
    }
    const names = { from: from.name, to: to.name }
    const response = await fetchJourneys({
      from,
      to,
      time: timeIso ?? (search.time ? (viennaWallClockToIso(search.time) ?? undefined) : undefined),
      arriveBy: append ? false : search.arriveBy,
    })
    if (seq !== requestSeq) return
    if (!append) searchedNames = names
    searching = false
    loadingLater = false
    if (!response.ok) {
      if (!append) failure = response.reason
      return
    }
    if (append && result) {
      result = {
        ...response.data,
        journeys: mergeJourneys(result.journeys, response.data.journeys),
        disruptions: [
          ...result.disruptions,
          ...response.data.disruptions.filter((d) => !result!.disruptions.some((e) => e.id === d.id)),
        ],
      }
    } else {
      result = { ...response.data, journeys: mergeJourneys([], response.data.journeys) }
    }
  }

  function submit(event: SubmitEvent) {
    event.preventDefault()
    void runSearch()
  }

  function later() {
    const last = result?.journeys.at(-1)
    if (!last) return
    // Eine Minute nach der letzten Abfahrt weitersuchen.
    const next = new Date(Date.parse(last.departure.time_planned) + 60_000)
    void runSearch(viennaWallClockToIso(viennaWallClock(next.getTime())) ?? undefined, true)
  }

  async function choiceFromRef(ref: EndpointRef | null): Promise<PlaceChoice | null> {
    if (ref === null) return null
    if (ref.kind === 'coordinate') {
      return { kind: 'coordinate', lat: ref.lat, lon: ref.lon, name: ref.name ?? t('journey.pinnedPlace'), locality: null, own: false }
    }
    try {
      const details = await fetchMonitorStation(ref.id)
      return details
        ? { kind: 'station', id: details.station.id, name: details.station.name, municipality: details.station.municipality }
        : null
    } catch {
      return null
    }
  }

  onMount(async () => {
    // Die Suche steht erst im Browser fest (Adresse teilbar, kein Serverzustand).
    const search = parseJourneySearch(new URL(location.href).searchParams)
    if (search.time) {
      wallClock = search.time
      timeMode = search.arriveBy ? 'arrive' : 'depart'
    }
    const [fromChoice, toChoice] = await Promise.all([choiceFromRef(search.from), choiceFromRef(search.to)])
    from = fromChoice
    to = toChoice
    if (from && to) void runSearch()
  })
</script>

<MetaTags
  title={cityPageTitle(tMeta('journey.title'), 'section')}
  description={tMeta('journey.metaDescription')}
  canonical={canonicalUrl(cityHref('/verbindung'))}
/>

<div class="space-y-5">
  <div class="space-y-1 pb-1">
    <p class="eyebrow">{t('journey.eyebrow')}</p>
    <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('journey.heading')}</h1>
    <p class="text-sm text-muted-foreground max-w-xl">{t('journey.intro')}</p>
  </div>

  <form class="space-y-5 rounded-xl border border-border bg-card p-5" onsubmit={submit} novalidate>
    <div class="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-start">
      <PlaceField
        id="journey-from"
        label={t('journey.fromLabel')}
        placeholder={t('journey.fromPlaceholder')}
        value={from}
        onchange={(value) => (from = value)}
      />
      <button
        type="button"
        onclick={swap}
        aria-label={t('journey.swap')}
        title={t('journey.swap')}
        class="justify-self-end sm:justify-self-center sm:mt-8 size-11 rounded-lg border border-border bg-background cursor-pointer
               flex items-center justify-center text-muted-foreground hover:bg-muted sm:rotate-90
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      ><ArrowUpDown class="size-4" aria-hidden="true" /></button>
      <PlaceField
        id="journey-to"
        label={t('journey.toLabel')}
        placeholder={t('journey.toPlaceholder')}
        value={to}
        onchange={(value) => (to = value)}
      />
    </div>

    <fieldset class="space-y-2">
      <legend class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('journey.timeLegend')}</legend>
      <div class="flex flex-wrap items-center gap-2">
        {#each [['now', 'journey.timeNow'], ['depart', 'journey.timeDepart'], ['arrive', 'journey.timeArrive']] as [mode, key] (mode)}
          <label
            class="inline-flex items-center gap-2 min-h-11 px-3 rounded-lg border cursor-pointer text-sm
                   has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring"
          >
            <input
              type="radio"
              name="journey-time-mode"
              value={mode}
              checked={timeMode === mode}
              onchange={() => chooseMode(mode as TimeMode)}
              class="sr-only"
            />
            {t(key)}
          </label>
        {/each}
        {#if timeMode !== 'now'}
          <Label for="journey-time" class="sr-only">{t('journey.timeLabel')}</Label>
          <Input id="journey-time" type="datetime-local" bind:value={wallClock} class="h-11 w-auto" />
        {/if}
      </div>
    </fieldset>

    {#if formError}
      <p role="alert" class="text-sm text-destructive">{t(formError)}</p>
    {/if}

    <Button type="submit" class="h-12 w-full sm:w-auto px-5" disabled={searching}>
      <Search class="size-4" aria-hidden="true" />
      {t('journey.search')}
    </Button>
  </form>

  <section aria-live="polite" aria-busy={searching} class="space-y-3">
    {#if searching}
      <span class="sr-only">{t('journey.searching')}</span>
      {#each Array(3) as _}
        <div class="h-20 rounded-xl border bg-muted animate-pulse"></div>
      {/each}
    {:else if failure}
      <div role="alert" class="rounded-lg border border-border bg-muted/30 px-5 py-3 text-sm">{t(FAILURE_KEYS[failure])}</div>
    {:else if result}
      <h2 class="text-base font-semibold">
        {t('journey.resultsHeading', { from: result.from.name ?? searchedNames?.from ?? '', to: result.to.name ?? searchedNames?.to ?? '' })}
      </h2>
      {#if result.journeys.length === 0}
        <p class="text-sm text-muted-foreground py-5">{t('journey.noResults')}</p>
      {:else}
        <ul class="space-y-2">
          {#each result.journeys as journey (journeyKey(journey))}
            <li><JourneyCard {journey} disruptions={disruptionsById} fromName={searchedNames?.from ?? null} toName={searchedNames?.to ?? null} /></li>
          {/each}
        </ul>
        <Button variant="outline" class="h-11" onclick={later} disabled={loadingLater}>{t('journey.later')}</Button>
      {/if}
    {/if}
  </section>

  <div class="space-y-1 text-xs text-muted-foreground max-w-xl">
    <p>{t('journey.missingTrains')}</p>
    <p>{t('journey.source')}</p>
  </div>
</div>
