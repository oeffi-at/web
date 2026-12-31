<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Datenstand in der Fußzeile der Einbettungen: „Stand 18:04" (Zeitpunkt des
  letzten erfolgreichen Abrufs — die API liefert keinen eigenen Zeitstempel)
  oder, wenn die letzte Aktualisierung fehlschlug, eine deutliche Warnung,
  damit niemand veraltete Abfahrten für aktuell hält.
-->
<script lang="ts">
  import { viennaClock } from '#lib/embed/runtime.svelte.js'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    updatedAt: Date | null
    failed: boolean
    dark: boolean
  }
  let { updatedAt, failed, dark }: Props = $props()

  const time = $derived(updatedAt ? viennaClock(updatedAt) : null)
</script>

{#if failed}
  <span class="failed" class:dark role="status">
    ⚠ {t('embed.statusFailed')}{#if time}&nbsp;· {t('embed.statusUpdated', { time })}{/if}
  </span>
{:else if time}
  <span>{t('embed.statusUpdated', { time })}</span>
{/if}

<style>
  .failed {
    color: #b45309;
    font-weight: 700;
  }
  .failed.dark {
    color: #fbbf24;
  }
</style>
