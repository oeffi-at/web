<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  ContextMapCard.svelte — einklappbare Kartenkarte "Karte bei Bedarf anzeigen"
  (Störungsdetail-Seitenspalte, Abfahrtsmonitor, Linienseite).

  Eingeklappt kostet die Karte nichts: der MapLibre-Chunk (RouteMap.svelte)
  wird erst beim ersten Aufklappen per dynamischem Import geladen, die
  Routendaten holt bei Bedarf die aufrufende Seite über `onOpen`
  (Abfahrtsmonitor: eine Route je Linie). Gleise und Fahrwege der gezeigten
  Linien (/strecken.json) lädt diese Komponente selbst; bis sie da sind oder
  wenn sie fehlen, sind die Haltestellen gerade verbunden.

  Vollbild ist ein CSS-Overlay (`fixed inset-0`) statt der nativen Fullscreen-API
  (iOS-Safari kennt sie nur für Video): dieselbe RouteMap-Instanz bleibt bestehen,
  ihr ResizeObserver zieht die Canvas-Größe nach. Esc schließt, der Fokus wird
  gefangen und beim Schließen an den Auslöser zurückgegeben.
-->
<script lang="ts">
  import { tick } from 'svelte'
  import MapIcon from '@lucide/svelte/icons/map'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import Maximize2 from '@lucide/svelte/icons/maximize-2'
  import X from '@lucide/svelte/icons/x'
  import { Spinner } from '#lib/components/ui/spinner/index.js'
  import type { MapSegment, MapStop } from '#lib/routeMapData.js'
  import { fetchLineTracks } from '#lib/api/line-parts.js'
  import type { LineTrack } from '#lib/linePath.js'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    /** Untertitel unter dem Titel, je Seite unterschiedlich. */
    subtitle: string
    segments: readonly MapSegment[]
    focusStationId?: number | null
    /** Routendaten werden gerade nachgeladen. */
    loading?: boolean
    /** i18n-Key eines Ladefehlers; zeigt eine Meldung mit "Erneut versuchen". */
    errorKey?: string | null
    /** Noch nicht dargestellte Linien (Monitor) — „+N weitere Linien anzeigen" lädt sie über `onShowMore`. */
    moreCount?: number
    onShowMore?: () => void
    /** Nächste Charge wird gerade geladen. */
    moreLoading?: boolean
    /** „Abfahrten anzeigen" im Stations-Popover; ohne Callback ein Link auf den Abfahrtsmonitor. */
    onStationSelect?: (stop: MapStop) => void
    /** Beim ersten Aufklappen (und bei jedem Retry) — Seite lädt hier ihre Daten. */
    onOpen?: () => void
  }

  let {
    subtitle,
    segments,
    focusStationId = null,
    loading = false,
    errorKey = null,
    moreCount = 0,
    onShowMore,
    moreLoading = false,
    onStationSelect,
    onOpen,
  }: Props = $props()

  let open = $state(false)
  let opened = false
  let MapComponent = $state<(typeof import('#lib/components/RouteMap.svelte'))['default'] | null>(null)
  let mapInitError = $state<'webgl' | 'init' | null>(null)
  let fullscreen = $state(false)
  let bodyEl = $state<HTMLElement | null>(null)
  let enterButton = $state<HTMLButtonElement | null>(null)
  let closeButton = $state<HTMLButtonElement | null>(null)
  const bodyId = `context-map-${Math.random().toString(36).slice(2, 8)}`

  let lineTracks = $state.raw<Record<string, LineTrack>>({})
  /** Linien, deren Fahrwege geladen sind oder gerade geladen werden. */
  const requestedLines = new Set<string>()
  const tracedSegments = $derived(segments.map((seg) => (lineTracks[seg.lineName] ? { ...seg, track: lineTracks[seg.lineName] } : seg)))

  $effect(() => {
    if (!open) return
    const missing = [...new Set(segments.map((seg) => seg.lineName))].filter((name) => name && !requestedLines.has(name))
    if (missing.length === 0) return
    for (const name of missing) requestedLines.add(name)
    void fetchLineTracks(missing).then((tracks) => {
      if (Object.keys(tracks).length > 0) lineTracks = { ...lineTracks, ...tracks }
      // Leer heißt meist: gerade nicht erreichbar. Beim nächsten Aufklappen neu versuchen.
      else for (const name of missing) requestedLines.delete(name)
    })
  })

  async function toggle() {
    open = !open
    if (!open || opened) return
    opened = true
    mapInitError = null
    onOpen?.()
    try {
      const mod = await import('#lib/components/RouteMap.svelte')
      MapComponent = mod.default
    } catch (e) {
      console.error('RouteMap chunk failed to load:', e)
      // Ein während eines Deployments kurzzeitig fehlender Hash-Chunk darf
      // die Karte nicht bis zum nächsten Seiten-Reload dauerhaft sperren.
      opened = false
      mapInitError = 'init'
    }
  }

  async function setFullscreen(next: boolean) {
    fullscreen = next
    await tick()
    ;(next ? closeButton : enterButton)?.focus()
  }

  function handleStationSelect(stop: MapStop) {
    fullscreen = false
    onStationSelect?.(stop)
  }

  // Hinter dem Overlay nicht scrollen.
  $effect(() => {
    if (!fullscreen) return
    const root = document.documentElement
    const previous = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = previous
    }
  })

  function onKeydown(e: KeyboardEvent) {
    if (!fullscreen) return
    if (e.key === 'Escape') {
      e.preventDefault()
      void setFullscreen(false)
      return
    }
    if (e.key !== 'Tab' || !bodyEl) return
    // Fokusfalle: Tab bleibt im Overlay.
    const focusable = [...bodyEl.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')].filter(
      (el) => el.offsetParent !== null,
    )
    if (focusable.length === 0) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }
</script>

<svelte:window onkeydown={onKeydown} />

<div class="panel-flush overflow-hidden">
  <button
    type="button"
    onclick={toggle}
    aria-expanded={open}
    aria-controls={bodyId}
    class="flex w-full items-center gap-3 p-5 text-left bg-transparent border-none cursor-pointer font-[inherit]
           hover:bg-muted/50 transition-colors
           focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
  >
    <MapIcon class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    <span class="min-w-0 flex-1">
      <span class="block font-semibold leading-tight">{t('map.cardTitle')}</span>
      <span class="block text-sm text-muted-foreground">{subtitle}</span>
    </span>
    <ChevronDown class="size-5 shrink-0 text-muted-foreground transition-transform {open ? 'rotate-180' : ''}" aria-hidden="true" />
  </button>

  {#if open}
    <div
      id={bodyId}
      bind:this={bodyEl}
      class={fullscreen ? 'fixed inset-0 z-50 flex flex-col gap-3 bg-background p-3 sm:p-5' : 'px-5 pb-5'}
      role={fullscreen ? 'dialog' : undefined}
      aria-modal={fullscreen ? 'true' : undefined}
      aria-label={fullscreen ? t('map.cardTitle') : undefined}
    >
      {#if fullscreen}
        <div class="flex items-center gap-3">
          <MapIcon class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span class="min-w-0 flex-1 truncate font-semibold">{subtitle}</span>
          <button
            type="button"
            bind:this={closeButton}
            onclick={() => setFullscreen(false)}
            class="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 h-9 text-sm font-medium cursor-pointer font-[inherit]
                   hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <X class="size-4" aria-hidden="true" />
            {t('map.exitFullscreen')}
          </button>
        </div>
      {/if}
      <div class="relative rounded-lg overflow-hidden border border-border {fullscreen ? 'flex-1 min-h-0' : 'h-72 sm:h-80'}">
        {#if errorKey || mapInitError}
          <div class="w-full h-full flex flex-col items-center justify-center gap-2 text-muted-foreground p-5 text-center">
            <TriangleAlert class="size-8 opacity-30" aria-hidden="true" />
            {#if mapInitError}
              <p class="text-sm font-medium text-foreground">{t('map.unavailableTitle')}</p>
              <p class="text-sm max-w-xs">{t(mapInitError === 'webgl' ? 'map.unavailableWebgl' : 'map.unavailableGeneric')}</p>
            {:else if errorKey}
              <p class="text-sm max-w-xs">{t(errorKey)}</p>
              {#if onOpen}
                <button
                  type="button"
                  onclick={() => onOpen?.()}
                  class="text-sm text-link hover:underline bg-transparent border-none cursor-pointer font-[inherit]
                         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded"
                >
                  {t('map.retry')}
                </button>
              {/if}
            {/if}
          </div>
        {:else if MapComponent && !loading && segments.length > 0}
          <MapComponent
            segments={tracedSegments}
            {focusStationId}
            onInitError={(reason) => (mapInitError = reason)}
            onStationSelect={onStationSelect ? handleStationSelect : undefined}
          />
          {#if !fullscreen}
            <button
              type="button"
              bind:this={enterButton}
              onclick={() => setFullscreen(true)}
              aria-label={t('map.fullscreen')}
              title={t('map.fullscreen')}
              class="absolute left-2 top-2 z-10 inline-flex size-8 items-center justify-center rounded-md border border-border bg-card/95 text-foreground cursor-pointer
                     hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Maximize2 class="size-4" aria-hidden="true" />
            </button>
          {/if}
        {:else}
          <div class="w-full h-full flex items-center justify-center gap-2 text-muted-foreground">
            <Spinner class="size-4" />
            <span class="text-sm">{t('buttons.loading')}</span>
          </div>
        {/if}
      </div>
      {#if moreCount > 0 && onShowMore}
        <button
          type="button"
          onclick={() => onShowMore?.()}
          disabled={moreLoading}
          class="{fullscreen ? '' : 'mt-2'} self-start text-xs text-link hover:underline bg-transparent border-none cursor-pointer font-[inherit]
                 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded"
        >
          {moreLoading ? t('buttons.loading') : t('map.showMoreLines', { count: moreCount })}
        </button>
      {/if}
    </div>
  {/if}
</div>
