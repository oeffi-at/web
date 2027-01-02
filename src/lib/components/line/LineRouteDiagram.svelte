<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import type { MonitorLineRouteVariant, MonitorLineRouteStop } from '#lib/types/index.js'
  import LineRouteStop from './LineRouteStop.svelte'
  import LineRouteDesktopTrack from './LineRouteDesktopTrack.svelte'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    variant: Pick<MonitorLineRouteVariant, 'id' | 'label' | 'ambiguous' | 'stops'>
    lineColor: string
    /** station_id set, already narrowed to this exact direction (oeffi-api ADR-0027) — a stop's dot/axis segment renders destructive when its id is in here. */
    affectedStationIds: Set<number>
    mode: 'mobile' | 'desktop'
    selectedStopId?: number | null
    onSelectStop?: (stop: MonitorLineRouteStop) => void
    /** When set (non-empty), render only a contiguous window of stops around these station_ids instead of the full route — see comment above. */
    focusStationIds?: Set<number>
    /** Context stops to include before the first / after the last match in `focusStationIds`. Ignored when `focusStationIds` is absent/empty. */
    contextStops?: number
    /** forwarded to LineRouteStop/LineRouteDesktopTrack
        — false on the disruption detail page (transfer badges are noise
        there), true (default) on /linie/[slug]. */
    showTransfers?: boolean
    /** forwarded to LineRouteDesktopTrack only (mobile
        has no fixed slot grid) — narrower default for the incident diagram. */
    slotWidth?: number
    /** Nur `mode="mobile"`: ab `lg` zwei Spalten, wenn die Linie mehr als 14 Haltestellen hat. */
    columns?: boolean
  }

  let {
    variant,
    lineColor,
    affectedStationIds,
    mode,
    selectedStopId = null,
    onSelectStop = () => {},
    focusStationIds,
    contextStops = 3,
    showTransfers = true,
    slotWidth,
    columns = false,
  }: Props = $props()


  function focusedStops(stops: MonitorLineRouteStop[]): MonitorLineRouteStop[] {
    if (!focusStationIds || focusStationIds.size === 0) return stops
    const matchedIndices = stops
      .map((s, idx) => (focusStationIds.has(s.station_id) ? idx : -1))
      .filter((idx) => idx !== -1)
    if (matchedIndices.length === 0) return stops
    const from = Math.max(0, Math.min(...matchedIndices) - contextStops)
    const to = Math.min(stops.length - 1, Math.max(...matchedIndices) + contextStops)
    return stops.slice(from, to + 1)
  }

  // True termini from the FULL (unwindowed) stop list — a focus-windowed
  // slice's array edges are not real line ends, and must never be styled as
  // if they were (LineRouteDesktopTrack.svelte's own positional fallback
  // would otherwise wrongly bold/enlarge whichever stop happens to land at
  // the edge of the visible window).
  function terminusIdsFor(stops: MonitorLineRouteStop[]): Set<number> {
    if (stops.length === 0) return new Set()
    return new Set([stops[0].station_id, stops[stops.length - 1].station_id])
  }
</script>

  {#if variant.ambiguous}
    <p class="text-sm text-muted-foreground italic py-2">{t('line.ambiguousVariant')}</p>
  {:else if variant.stops.length > 0}
    {@const visibleStops = focusedStops(variant.stops)}
    {#if mode === 'mobile'}
      <!-- Raster statt CSS-Spalten: aufgeklappte Abfahrten verschieben keine Haltestelle in die andere Spalte. -->
      <ol
        class="relative flex flex-col pl-5 ml-1.5 {columns && visibleStops.length > 14
          ? 'lg:grid lg:grid-flow-col lg:grid-cols-2 lg:gap-x-8 lg:[grid-template-rows:repeat(var(--zeilen),auto)]'
          : ''}"
        style:--zeilen={Math.ceil(visibleStops.length / 2)}
      >
        {#each visibleStops as stop (stop.station_id + '-' + stop.order)}
          <LineRouteStop {stop} {lineColor} affected={affectedStationIds.has(stop.station_id)} {showTransfers} />
        {/each}
      </ol>
    {:else}
      <LineRouteDesktopTrack
        stops={visibleStops}
        {lineColor}
        {affectedStationIds}
        {selectedStopId}
        {onSelectStop}
        terminusStationIds={terminusIdsFor(variant.stops)}
        {showTransfers}
        {slotWidth}
      />
    {/if}
  {:else}
    <p class="text-sm text-muted-foreground py-2">{t('support.emptyRoute')}</p>
  {/if}
