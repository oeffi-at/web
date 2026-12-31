<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  TimetableList.svelte — geplante Abfahrten aus dem Soll-Fahrplan
  (oeffi-api ADR-0055), immer sichtbar als „laut Fahrplan“ gekennzeichnet.

  `trains`: eigener Block „Züge“ unter den Steigen der Wiener Linien, mit
  Zugnummer, „über“-Halten und Gleis.
  `fallback`: Ersatz, wenn die Echtzeit der Wiener Linien fehlt. Ohne
  Steigangabe, wie DepartureRow (die Steigbezeichnung ist für Fahrgäste
  nicht immer sinnvoll).

  Uhrzeit statt Countdown: ohne Echtzeit wäre „in 3 Min.“ eine
  Genauigkeit, die es nicht gibt.
-->
<script lang="ts">
  import LineBadge from '#lib/components/LineBadge.svelte'
  import TrainFront from '@lucide/svelte/icons/train-front'
  import CalendarClock from '@lucide/svelte/icons/calendar-clock'
  import { t } from '#lib/i18n/index.js'
  import { timetableClock, timetableKey, trainMetaParts } from '#lib/timetable.js'
  import type { TimetableDeparture } from '#lib/api/monitor.js'

  interface Props {
    departures: TimetableDeparture[]
    variant: 'trains' | 'fallback'
    /** Für mindestens einen Betreiber liegt für heute kein Fahrplan vor. */
    missingForDay?: boolean
  }
  let { departures, variant, missingForDay = false }: Props = $props()

  const headingId = $derived(`timetable-${variant}-heading`)
  // $derived, damit die Texte einem Sprachwechsel ohne Neuaufbau folgen.
  const metaLabels = $derived({
    track: (track: string) => t('monitor.trainsTrack', { track }),
    via: (stops: string) => t('monitor.trainsVia', { stops }),
  })
</script>

<section aria-labelledby={headingId} class="space-y-2" data-testid="timetable-{variant}">
  <div>
    <h4 id={headingId} class="section-label text-muted-foreground flex items-center gap-1.5">
      {#if variant === 'trains'}
        <TrainFront class="size-3.5" aria-hidden="true" />{t('monitor.trainsTitle')}
      {:else}
        <CalendarClock class="size-3.5" aria-hidden="true" />{t('monitor.timetableFallbackTitle')}
      {/if}
    </h4>
    <p class="text-xs text-muted-foreground mt-0.5">
      {variant === 'trains' ? t('monitor.trainsNote') : t('monitor.timetableFallbackNote')}
    </p>
  </div>

  {#if departures.length === 0}
    {#if missingForDay}<p class="text-sm text-muted-foreground py-2">{t('monitor.timetableMissing')}</p>{/if}
  {:else}
    <ul class="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border">
      {#each departures as dep (timetableKey(dep))}
        {@const clock = timetableClock(dep.time_planned)}
        <li class="px-3.5 py-3 flex items-center gap-3">
          <time
            datetime={dep.time_planned}
            class="w-12 shrink-0 text-base font-bold tabular-nums"
            aria-label={t('monitor.timetableTime', { time: clock })}
          >{clock}</time>
          <span class="min-w-12 shrink-0 flex"><LineBadge line={dep.line} size="md" /></span>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-semibold leading-snug break-words">
              {t('monitor.towards', { towards: dep.towards })}
            </p>
            {#if variant === 'trains'}
              {@const parts = trainMetaParts(dep, metaLabels)}
              {#if parts.length > 0}
                <p class="text-xs text-muted-foreground leading-snug mt-0.5">
                  {#each parts as part, k (k)}
                    {@const last = k === parts.length - 1}
                    <span class={{ 'sm:hidden': part.mobileOnly, 'font-medium text-foreground/80': part.strong }}>{part.text}{#if !last}{' · '}{/if}</span>
                  {/each}
                </p>
              {/if}
            {/if}
          </div>
          {#if variant === 'trains' && dep.platform}
            <span class="max-sm:hidden shrink-0 text-xs font-medium text-muted-foreground whitespace-nowrap">
              {t('monitor.trainsTrack', { track: dep.platform })}
            </span>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>
