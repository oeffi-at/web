<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Live-Abfahrten für eine einzelne Haltestelle im Linienverlauf (PR4).

  Fetch-on-demand statt Fetch-on-load: wird nur gemountet, wenn die Haltestelle
  im Elternteil (LineRouteStop.svelte) aufgeklappt ist, und lädt dann genau
  einmal pro Aufklappen (kein Polling) — bei 10-40 Haltestellen pro Linie wäre
  Fetch-on-load für alle ein N+1 gegen Wiener Linien' Live-API, die außerdem
  rate-limitiert ist (oeffi-api ADR-0013).
  Erneutes Auf-/Zuklappen lädt bewusst neu (Abfahrten veralten schnell), das
  bleibt trotzdem weit unter dem Limit, weil es an echte Nutzerklicks gebunden
  ist, nicht an einen Timer.

  Der Endpoint liefert alle Linien dieser Haltestelle zurück; gefiltert wird
  hier auf `stop.rbls` (die exakten Steige dieser Linie/Richtung/Variante,
  bereits vom PR1-Endpoint geliefert, oeffi-api ADR-0025) statt auf den
  Anzeigenamen — dieselbe "echte ID statt Raten"-Regel wie im Backend.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import { fetchMonitorDepartures, type MonitorDepartures } from '#lib/api/monitor.js'
  import { apiErrorKey } from '#lib/api/error-message.js'
  import type { MonitorLineRouteStop } from '#lib/types/index.js'
  import DeparturePreviewList from '#lib/components/DeparturePreviewList.svelte'
  import { Spinner } from '#lib/components/ui/spinner/index.js'
  import { t } from '#lib/i18n/index.js'
  import { stationPath } from '#lib/stationPath.js'

  interface Props {
    stop: MonitorLineRouteStop
  }

  let { stop }: Props = $props()

  let loading = $state(true)
  let errorKey = $state<string | null>(null)
  let filtered = $state<MonitorDepartures | null>(null)

  $effect(() => {
    const stationId = stop.station_id
    const rbls = stop.rbls
    loading = true
    errorKey = null
    filtered = null
    fetchMonitorDepartures(stationId)
      .then((data) => {
        if (!data) {
          errorKey = 'line.departuresError'
          return
        }
        filtered = { ...data, platforms: data.platforms.filter((p) => rbls.includes(p.rbl)) }
      })
      .catch((e: unknown) => {
        errorKey = apiErrorKey(e, 'line.departuresError')
      })
      .finally(() => {
        loading = false
      })
  })
</script>

<div class="text-sm">
  {#if loading}
    <div class="flex items-center gap-2 text-muted-foreground py-1">
      <Spinner class="size-4" />
      <span class="text-xs">{t('buttons.loading')}</span>
    </div>
  {:else if errorKey}
    <div class="rounded-md border border-destructive p-2 text-xs text-destructive">{t(errorKey)}</div>
  {:else if filtered}
    <DeparturePreviewList departures={filtered} viewAllHref={cityHref(stationPath({ id: stop.station_id, name: stop.name }))} />
  {/if}
</div>
