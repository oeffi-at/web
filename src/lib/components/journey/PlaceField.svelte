<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { onDestroy, tick, untrack } from 'svelte'
  import { fetchMonitorStations } from '#lib/api/monitor.js'
  import { fetchPlaces, type Place } from '#lib/api/journeys.js'
  import { apiErrorKey } from '#lib/api/error-message.js'
  import { geolocationErrorState } from '#lib/nearbyStations.js'
  import { t } from '#lib/i18n/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import { Label } from '#lib/components/ui/label/index.js'
  import X from '@lucide/svelte/icons/x'
  import TrainFront from '@lucide/svelte/icons/train-front'
  import House from '@lucide/svelte/icons/house'
  import MapPin from '@lucide/svelte/icons/map-pin'
  import LocateFixed from '@lucide/svelte/icons/locate-fixed'
  import { placeChoice, roundCoordinate, type PlaceChoice } from '#lib/journeys.js'

  interface Props {
    id: string
    label: string
    placeholder: string
    value: PlaceChoice | null
    onchange: (value: PlaceChoice | null) => void
  }

  let { id, label, placeholder, value, onchange }: Props = $props()

  const SEARCH_DEBOUNCE_MS = 300
  /** Haltestellen ab 2 Zeichen, Straßen und Adressen (`/v1/places`) ab 3. */
  const MIN_QUERY_LENGTH = 2
  const MIN_PLACES_QUERY_LENGTH = 3
  const MAX_SUGGESTIONS = 6

  type Suggestion = { key: string; type: Place['type']; choice: PlaceChoice; detail: string | null }
  type LocateState = 'idle' | 'locating' | 'denied' | 'timeout' | 'unavailable' | 'unsupported'

  let query = $state('')
  let results = $state<Suggestion[]>([])
  let searching = $state(false)
  let errorKey = $state<string | null>(null)
  let locateState = $state<LocateState>('idle')
  let timer: ReturnType<typeof setTimeout> | null = null
  let input = $state<HTMLInputElement | null>(null)
  let clearButton = $state<HTMLButtonElement | null>(null)
  let fieldRoot = $state<HTMLDivElement | null>(null)
  /** Nur die Antwort auf den letzten Suchtext zählt. */
  let searchSeq = 0
  /** Nur die letzte Standortabfrage zählt; Tippen oder eine andere Wahl macht sie ungültig. */
  let locateSeq = 0

  function suggestionFromPlace(place: Place): Suggestion {
    const choice = placeChoice(place)
    const key = choice.kind === 'station' ? `s${choice.id}` : `c${roundCoordinate(place.lat)},${roundCoordinate(place.lon)},${place.name}`
    return { key, type: place.type, choice, detail: place.locality }
  }

  async function stationSuggestions(q: string): Promise<Suggestion[]> {
    return (await fetchMonitorStations(q)).map((station) => ({
      key: `s${station.id}`,
      type: 'station' as const,
      choice: { kind: 'station' as const, id: station.id, name: station.name, municipality: station.municipality },
      detail: station.municipality,
    }))
  }

  async function suggestions(q: string): Promise<Suggestion[]> {
    if (q.length < MIN_PLACES_QUERY_LENGTH) return stationSuggestions(q)
    try {
      const places = await fetchPlaces(q)
      // Ortssuche aus (oder ältere API): dann wenigstens Haltestellen.
      if (places !== null) return places.map(suggestionFromPlace)
    } catch (error) {
      console.error('place search failed, falling back to stations:', error)
    }
    return stationSuggestions(q)
  }

  $effect(() => {
    const q = query.trim()
    if (timer) clearTimeout(timer)
    // Jede Änderung macht laufende Suchen sofort ungültig, nicht erst nach der Wartezeit.
    const seq = ++searchSeq
    // Tippen oder ein Wert von außen (etwa durch Tauschen) bricht eine laufende
    // Standortabfrage ab (ohne `locateState` als Abhängigkeit).
    if (q.length > 0 || value !== null) untrack(cancelLocate)
    if (value !== null || q.length < MIN_QUERY_LENGTH) {
      results = []
      errorKey = null
      searching = false
      return
    }
    timer = setTimeout(async () => {
      searching = true
      errorKey = null
      try {
        const found = (await suggestions(q)).slice(0, MAX_SUGGESTIONS)
        if (seq === searchSeq) results = found
      } catch (error) {
        console.error('station search failed:', error)
        if (seq === searchSeq) errorKey = apiErrorKey(error, 'monitor.searchError')
      } finally {
        if (seq === searchSeq) searching = false
      }
    }, SEARCH_DEBOUNCE_MS)
  })

  function cancelLocate() {
    locateSeq++
    if (locateState === 'locating') locateState = 'idle'
  }

  async function choose(choice: PlaceChoice) {
    locateSeq++
    // Lag der Fokus im Feld (Vorschlag oder Standort-Knopf), wandert er auf die
    // gewählte Angabe statt ins Leere, wenn Eingabe und Vorschläge verschwinden.
    const hadFocus = typeof document !== 'undefined' && fieldRoot?.contains(document.activeElement)
    query = ''
    results = []
    locateState = 'idle'
    onchange(choice)
    if (hadFocus) {
      await tick()
      clearButton?.focus()
    }
  }

  /** Standort nur auf ausdrücklichen Klick; er wird gerundet und nirgends gespeichert. */
  function locate() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      locateState = 'unsupported'
      return
    }
    const seq = ++locateSeq
    locateState = 'locating'
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (seq !== locateSeq || value !== null) return
        choose({
          kind: 'coordinate',
          lat: roundCoordinate(position.coords.latitude),
          lon: roundCoordinate(position.coords.longitude),
          name: t('journey.myLocation'),
          locality: null,
          own: true,
        })
      },
      (error) => {
        if (seq !== locateSeq) return
        locateState = geolocationErrorState(error)
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    )
  }

  const LOCATE_MESSAGES: Record<Exclude<LocateState, 'idle'>, string> = {
    locating: 'journey.locating',
    denied: 'journey.locationDenied',
    timeout: 'journey.locationTimeout',
    unavailable: 'journey.locationUnavailable',
    unsupported: 'journey.locationUnsupported',
  }

  async function clear() {
    onchange(null)
    // Nach dem Leeren gleich weitertippen können.
    await Promise.resolve()
    input?.focus()
  }

  onDestroy(() => {
    if (timer) clearTimeout(timer)
  })
</script>

<div class="space-y-1.5" bind:this={fieldRoot}>
  {#if value}
    {@const detail = value.kind === 'station' ? (value.municipality !== 'Wien' ? value.municipality : null) : value.own ? null : value.locality}
    <p id="{id}-label" class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</p>
    <div class="flex items-center gap-2 min-h-12 rounded-lg border border-border bg-muted/40 pl-3.5 pr-1" role="group" aria-labelledby="{id}-label">
      {#if value.kind === 'coordinate' && value.own}
        <LocateFixed class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      {/if}
      <span class="flex-1 min-w-0">
        <span class="block text-sm font-medium truncate">{value.name}</span>
        {#if detail}
          <span class="block text-xs text-muted-foreground">{detail}</span>
        {/if}
      </span>
      <button
        bind:this={clearButton}
        type="button"
        onclick={clear}
        aria-label={t('journey.changeStation', { label, name: value.name })}
        class="shrink-0 size-11 rounded-lg bg-transparent border-none cursor-pointer flex items-center justify-center text-muted-foreground hover:bg-muted
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      ><X class="size-4" aria-hidden="true" /></button>
    </div>
  {:else}
    <Label for={id} class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</Label>
    <Input
      {id}
      bind:ref={input}
      bind:value={query}
      {placeholder}
      autocomplete="off"
      class="h-12 text-base"
    />
    {#if query.trim().length < MIN_QUERY_LENGTH}
      <button
        type="button"
        onclick={locate}
        disabled={locateState === 'locating'}
        class="inline-flex items-center gap-1.5 min-h-10 px-1 text-sm font-medium text-link bg-transparent border-none cursor-pointer font-[inherit]
               disabled:opacity-60 disabled:cursor-wait rounded-md
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      ><LocateFixed class="size-4" aria-hidden="true" />{t('journey.useLocation')}</button>
      {#if locateState !== 'idle'}
        <p class="text-xs {locateState === 'locating' ? 'text-muted-foreground' : 'text-destructive'}" role={locateState === 'locating' ? undefined : 'alert'} aria-live="polite">
          {t(LOCATE_MESSAGES[locateState])}
        </p>
      {/if}
    {/if}
    {#if errorKey}
      <p role="alert" class="text-sm text-destructive">{t(errorKey)}</p>
    {:else if searching}
      <p class="text-xs text-muted-foreground" aria-live="polite">{t('monitor.searching')}</p>
    {:else if query.trim().length >= MIN_QUERY_LENGTH && results.length === 0}
      <p class="text-xs text-muted-foreground" aria-live="polite">{t('monitor.noResults')}</p>
    {:else if results.length > 0}
      <ul class="space-y-1" aria-label={t('journey.suggestions', { label })}>
        {#each results as suggestion (suggestion.key)}
          {@const Icon = suggestion.type === 'station' ? TrainFront : suggestion.type === 'address' ? House : MapPin}
          <li>
            <button
              type="button"
              onclick={() => choose(suggestion.choice)}
              class="w-full text-left min-h-11 rounded-lg border border-border bg-background px-3.5 py-2 flex items-center gap-3
                     hover:bg-muted transition-colors cursor-pointer font-[inherit]
                     focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Icon class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span class="min-w-0">
                <span class="block text-sm font-medium">{suggestion.choice.name}</span>
                <span class="block text-xs text-muted-foreground">
                  {[t(`journey.placeType.${suggestion.type}`), suggestion.detail].filter(Boolean).join(' · ')}
                </span>
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
</div>
