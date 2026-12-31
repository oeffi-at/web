<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Aus StationDeparturesPopover.svelte herausgezogen (PR4, Linienverlauf-
  Abfahrten): der eigentliche Plattform-Liste-plus-"alle anzeigen"-Teil war
  dort bereits generisch (kein Karten-/Popover-spezifischer Code), nur die
  Kopfzeile und der "keine Haltestelle gematcht"-Zweig sind popover-eigen.
  Zweiter Verwendungsort: LineRouteStopDepartures.svelte.
-->
<script lang="ts">
  import type { MonitorDepartures } from '#lib/api/monitor.js'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import Accessibility from '@lucide/svelte/icons/accessibility'
  import Snowflake from '@lucide/svelte/icons/snowflake'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    departures: MonitorDepartures
    viewAllHref: string
    previewCount?: number
  }

  let { departures, viewAllHref, previewCount = 3 }: Props = $props()
</script>

{#if departures.platforms.length === 0}
  <p class="text-xs text-muted-foreground mb-2">{t('monitor.noDepartures')}</p>
{:else}
  <ul class="space-y-2 mb-2">
    {#each departures.platforms.slice(0, previewCount) as platform (platform.id)}
      {@const next = platform.departures[0]}
      <li class="flex items-center justify-between gap-2">
        <span class="flex items-center gap-1.5 min-w-0">
          <LineBadge line={platform.line_name} size="sm" />
          {#if next?.towards}
            <span class="text-xs truncate">{next.towards}</span>
          {/if}
        </span>
        {#if next}
          <span class="text-xs font-semibold text-foreground shrink-0 inline-flex items-center gap-1">
            {next.countdown <= 0 ? t('monitor.now') : t('monitor.minutes', { count: next.countdown })}
            {#if next.barrier_free}
              <Accessibility class="size-3.5 text-muted-foreground" aria-label={t('monitor.barrierFree')} />
            {/if}
            {#if next.air_conditioned === true}
              <Snowflake class="size-3.5 text-muted-foreground" aria-label={t('monitor.airConditioned')} />
            {/if}
          </span>
        {:else}
          <span class="text-xs text-muted-foreground shrink-0">{t('monitor.noDepartures')}</span>
        {/if}
      </li>
    {/each}
  </ul>
{/if}
<a href={viewAllHref} class="text-xs font-medium text-link hover:underline">{t('map.viewAllDepartures')}</a>
