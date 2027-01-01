<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  ElevatorNoticePill.svelte — „Wartung“ oder „Außer Betrieb“ bei
  Aufzugsmeldungen. Die Unterscheidung liefert die API (`elevator_notice`,
  oeffi-api ADR-0046, abgeleitet aus der Quellkategorie); ohne Wert
  (`null`) erscheint nichts — geraten wird hier nicht.

  Farben bewusst mit vollem Vordergrund statt `muted-foreground`, damit die
  kleine Schrift den Kontrast hält.
-->
<script lang="ts">
  import type { Disruption } from '#lib/types/index.js'
  import { t } from '#lib/i18n/index.js'

  let { d }: { d: Pick<Disruption, 'kind'> & Partial<Pick<Disruption, 'elevator_notice'>> } = $props()

  const notice = $derived(d.kind === 'elevator' ? (d.elevator_notice ?? null) : null)
</script>

{#if notice}
  <span
    class="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold leading-none whitespace-nowrap
           {notice === 'outage' ? 'border-acute-border bg-acute-surface text-destructive' : 'border-border bg-surface-inset text-foreground'}"
    data-elevator-notice={notice}
  >{t(notice === 'outage' ? 'disruption.elevatorOutage' : 'disruption.elevatorMaintenance')}</span>
{/if}
