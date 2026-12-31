<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import ThermometerSun from '@lucide/svelte/icons/thermometer-sun'
  import ThermometerSnowflake from '@lucide/svelte/icons/thermometer-snowflake'
  import { t } from '#lib/i18n/index.js'
  import type { ContextWeather } from '#lib/types/index.js'

  let { weather }: { weather: ContextWeather | null | undefined } = $props()

  /** Backend berechnet Frische selbst (`status`) – keine eigene Alters-Heuristik mehr nötig. */
  const isCold = $derived(
    !!weather &&
      weather.status === 'ok' &&
      Number.isFinite(weather.temperature_c) &&
      weather.temperature_c <= 0,
  )
  const isHot = $derived(!!weather && weather.status === 'ok' && weather.is_hot === true)
</script>

{#if isCold || isHot}
  <!-- Reine Infozeile statt umrandeter Warnbox: eine echte Störung soll
       optisch mindestens so präsent sein wie dieser Hinweis ("zieht mehr Aufmerksamkeit als die Verkehrsstörungen").
       Klimatisierte Fahrzeuge markiert der Abfahrtsmonitor direkt an der
       Abfahrt (`air_conditioned`, DepartureRow.svelte). -->
  <p class="py-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
    {#if isCold}
      <ThermometerSnowflake class="size-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
      {t('weather.coldNotice')}
    {:else}
      <ThermometerSun class="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
      {t('weather.hotNotice')}
    {/if}
  </p>
{/if}
