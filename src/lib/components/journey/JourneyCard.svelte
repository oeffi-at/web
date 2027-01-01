<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import type { Journey, JourneyDisruption, JourneyLeg } from '#lib/api/journeys.js'
  import { t } from '#lib/i18n/index.js'
  import { cityHref } from '#lib/site/current.js'
  import { stationPath } from '#lib/stationPath.js'
  import {
    formatJourneyDuration,
    journeyChips,
    journeyClock,
    journeyDisrupted,
  } from '#lib/journeys.js'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import Footprints from '@lucide/svelte/icons/footprints'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'

  interface Props {
    journey: Journey
    disruptions: Map<string, JourneyDisruption>
    /** Name des gewählten Starts/Ziels, wenn es eine Koordinate ist (die Wiener Linien benennen sie unzuverlässig). */
    fromName?: string | null
    toName?: string | null
  }

  let { journey, disruptions, fromName = null, toName = null }: Props = $props()

  const units = $derived({ minutes: t('journey.minutesUnit'), hours: t('journey.hoursUnit') })
  const duration = $derived(formatJourneyDuration(journey.duration_minutes, units))
  const transfers = $derived(
    journey.transfers === 0
      ? t('journey.transfersNone')
      : journey.transfers === 1
        ? t('journey.transfersOne')
        : t('journey.transfersMany', { count: journey.transfers }),
  )
  const chips = $derived(journeyChips(journey.legs))
  const disrupted = $derived(journeyDisrupted(journey.legs))

  function samePoint(a: JourneyLeg['from'], b: JourneyLeg['from'] | undefined): boolean {
    return b !== undefined && a.name === b.name && a.lat === b.lat && a.lon === b.lon
  }

  function placeName(place: JourneyLeg['from']): string {
    if (place.station_id === null) {
      if (fromName && samePoint(place, journey.legs[0]?.from)) return fromName
      if (toName && samePoint(place, journey.legs.at(-1)?.to)) return toName
    }
    return place.name.replace(/^Wien\s+/, '')
  }

  function stationHref(place: JourneyLeg['from']): string | null {
    return place.station_id === null
      ? null
      : cityHref(stationPath({ id: place.station_id, name: placeName(place) }))
  }

  function legDisruptions(leg: JourneyLeg): JourneyDisruption[] {
    return leg.disruption_ids.flatMap((id) => {
      const found = disruptions.get(id)
      return found ? [found] : []
    })
  }
</script>

<details class="group rounded-xl border border-border bg-card">
  <summary
    class="list-none cursor-pointer rounded-xl px-5 py-3 hover:bg-muted/40 [&::-webkit-details-marker]:hidden
           focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    aria-label={t('journey.journeyLabel', {
      departure: journeyClock(journey.departure.time_planned),
      arrival: journeyClock(journey.arrival.time_planned),
      duration,
      transfers,
    }) + (disrupted ? `, ${t('journey.disrupted')}` : '')}
  >
    <div class="flex items-baseline justify-between gap-3">
      <p class="text-lg font-bold tabular-nums">
        {journeyClock(journey.departure.time_planned)}
        <span class="text-muted-foreground font-normal" aria-hidden="true">–</span>
        {journeyClock(journey.arrival.time_planned)}
      </p>
      <p class="text-sm text-muted-foreground shrink-0">{duration} · {transfers}</p>
    </div>
    <div class="mt-2 flex flex-wrap items-center gap-1.5" aria-hidden="true">
      {#each chips as chip, index (index)}
        {#if chip.kind === 'line'}
          <span class="inline-flex items-center gap-1">
            <LineBadge line={chip.line} size="sm" />
            {#if chip.disrupted}
              <TriangleAlert class="size-3.5 text-destructive" aria-hidden="true" />
            {/if}
          </span>
        {:else}
          <span class="inline-flex items-center gap-0.5 text-xs text-muted-foreground">
            <Footprints class="size-3.5" aria-hidden="true" />{chip.minutes}
          </span>
        {/if}
      {/each}
      {#if disrupted}
        <span class="ml-auto inline-flex items-center gap-1 text-xs font-medium text-destructive">
          <TriangleAlert class="size-3.5 text-destructive" aria-hidden="true" />{t('journey.disrupted')}
        </span>
      {/if}
      <ChevronDown class="size-4 text-muted-foreground transition-transform group-open:rotate-180 {disrupted ? '' : 'ml-auto'}" aria-hidden="true" />
    </div>
  </summary>

  <ol class="border-t border-border px-5 py-3 space-y-3">
    {#each journey.legs as leg, index (index)}
      <li>
        {#if leg.type === 'walk'}
          <p class="flex items-center gap-2 text-sm text-muted-foreground">
            <Footprints class="size-4 shrink-0" aria-hidden="true" />
            {#if leg.to.station_id === null && index === journey.legs.length - 1 && !toName}
              {t('journey.walk', { minutes: leg.duration_minutes })}
            {:else}
              {t('journey.walkTo', { minutes: leg.duration_minutes, place: placeName(leg.to) })}
            {/if}
          </p>
        {:else}
          {@const href = { from: stationHref(leg.from), to: stationHref(leg.to) }}
          {@const notices = legDisruptions(leg)}
          <div class="space-y-1.5">
            <p class="flex items-center gap-2 text-sm">
              {#if leg.line}<LineBadge line={leg.line} size="sm" />{/if}
              {#if leg.towards}<span class="text-muted-foreground">{t('journey.towards', { towards: leg.towards })}</span>{/if}
            </p>
            <p class="text-sm">
              <span class="font-semibold tabular-nums">{journeyClock(leg.departure.time_planned)}</span>
              {#if href.from}<a href={href.from} class="text-link underline underline-offset-2 decoration-from-font">{placeName(leg.from)}</a>{:else}{placeName(leg.from)}{/if}
              {#if leg.from.platform}<span class="text-xs text-muted-foreground">· {t('journey.platform', { platform: leg.from.platform })}</span>{/if}
            </p>
            {#if leg.intermediate_stops.length > 0}
              <details class="ml-12 text-xs text-muted-foreground">
                <summary class="cursor-pointer w-fit">
                  {leg.intermediate_stops.length === 1
                    ? t('journey.stopsOne')
                    : t('journey.stopsMany', { count: leg.intermediate_stops.length })}
                </summary>
                <ul class="mt-1 space-y-0.5">
                  {#each leg.intermediate_stops as stop, stopIndex (stopIndex)}
                    <li class="tabular-nums">
                      {journeyClock((stop.departure ?? stop.arrival)?.time_planned ?? '')}
                      {placeName(stop.place)}
                    </li>
                  {/each}
                </ul>
              </details>
            {/if}
            <p class="text-sm">
              <span class="font-semibold tabular-nums">{journeyClock(leg.arrival.time_planned)}</span>
              {#if href.to}<a href={href.to} class="text-link underline underline-offset-2 decoration-from-font">{placeName(leg.to)}</a>{:else}{placeName(leg.to)}{/if}
              {#if leg.to.platform}<span class="text-xs text-muted-foreground">· {t('journey.platform', { platform: leg.to.platform })}</span>{/if}
            </p>
            {#if notices.length > 0}
              <div class="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2">
                <p class="flex items-center gap-1.5 text-xs font-semibold">
                  <TriangleAlert class="size-3.5 text-destructive" aria-hidden="true" />{t('journey.disruptionsOnLeg')}
                </p>
                <ul class="mt-1 space-y-1">
                  {#each notices as notice (notice.id)}
                    <li class="text-sm">
                      <a href={cityHref(`/stoerung/${notice.id}`)} class="text-link hover:underline">{notice.title}</a>
                    </li>
                  {/each}
                </ul>
              </div>
            {/if}
          </div>
        {/if}
      </li>
    {/each}
  </ol>
</details>
