<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { formatDateTime } from '#lib/i18n/datetime.js'
  import { t, getLocale } from '#lib/i18n/index.js'
  import { localizeDisruption, type LocalizedDisruption } from '#lib/disruptionLocalization.js'
  import type { Disruption, DisruptionDetail } from '#lib/types/index.js'
  import ElevatorNoticePill from '#lib/components/ElevatorNoticePill.svelte'

  /**
   * Eigene Darstellung für Aufzugsmeldungen — das generische
   * Störungslayout passt hier schlicht nicht:
   *
   * - `title` ist bei Aufzügen nur der Stationsname ("Rathaus"), keine
   *   Beschreibung des Problems.
   * - `description` ist die Ortsangabe im Bahnhof ("U2 Bahnsteig Richtung
   *   Seestadt - Ausgang Rathaus") und landete bisher als Pseudo-Fließtext
   *   im Prosa-Block.
   * - `start_time`/`end_time` sind NICHT der Ausfallzeitraum, sondern der
   *   nächste geplante Wartungs-/Reparaturtermin der Wiener Linien (so
   *   liefert es der Feed, und so hat es schon das Legacy-System
   *   gespeichert). Als
   *   "Von/Bis" beschriftet war das schlicht falsch.
   * - Der eigentliche Inhalt ("Aufzugsanlage ist wegen Bauarbeiten bis 2030
   *   außer Betrieb!") steckt ausschließlich in `kind_meta.reason` und
   *   wurde bisher gar nicht angezeigt.
   */

  let { d, view: viewProp }: {
    d: Disruption & Partial<Pick<DisruptionDetail, 'updates'>>
    /** Sichtbare Sprache (disruptionLocalization.ts). Übersetzt ist bei
        Aufzügen nur der Body — hier der Ort-Fallback ohne `kind_meta.location`
        (elevatorBodyShown); `kind_meta` selbst bleibt deutsche Providerangabe. */
    view?: LocalizedDisruption
  } = $props()
  const view = $derived(viewProp ?? localizeDisruption(d, getLocale()))

  const meta = $derived(d.kind_meta)
  const hasWindow = $derived(Boolean(d.start_time ?? d.end_time))
</script>

<div class="space-y-3">
  <!-- Wartung oder Störung (oeffi-api ADR-0046) vor allem anderen. -->
  {#if d.elevator_notice}
    <ElevatorNoticePill {d} />
  {/if}
  <!-- Status + Grund: die eigentliche Nutzerinformation, deshalb zuerst. -->
  {#if meta?.status || meta?.reason}
    <div class="rounded-lg border border-border bg-surface-inset p-3 space-y-1">
      {#if meta.status}
        <p class="text-sm font-semibold" lang="de">{meta.status}</p>
      {/if}
      {#if meta.reason}
        <p class="text-sm leading-relaxed text-muted-foreground" lang="de">{meta.reason}</p>
      {/if}
    </div>
  {/if}

  <!-- Ort und Richtung als beschriftete Metadaten statt als Fließtext. -->
  {#if meta?.location || meta?.towards || view.description}
    <dl class="space-y-1.5 text-xs">
      {#if meta?.location ?? view.description}
        <div>
          <dt class="font-semibold text-muted-foreground uppercase tracking-wider">
            {t('disruption.elevatorLocation')}
          </dt>
          <dd class="mt-0.5" lang={meta?.location != null || view.lang === 'de' ? 'de' : 'en'}>{meta?.location ?? view.description}</dd>
        </div>
      {/if}
      {#if meta?.towards}
        <div>
          <dt class="font-semibold text-muted-foreground uppercase tracking-wider">
            {t('disruption.elevatorTowards')}
          </dt>
          <dd class="mt-0.5" lang="de">{meta.towards}</dd>
        </div>
      {/if}
    </dl>
  {/if}

  <!-- Bewusst eigener Block mit eigener Beschriftung: das ist der geplante
       Wartungstermin, nicht der Zeitraum der Störung. -->
  <div class="rounded-lg bg-surface-inset border border-border p-3">
    <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">
      {t('disruption.elevatorServiceWindow')}
    </p>
    <p class="text-xs font-medium">
      {#if hasWindow}
        {formatDateTime(d.start_time)}{d.end_time ? ` – ${formatDateTime(d.end_time)}` : ''}
      {:else}
        {t('disruption.elevatorNoWindow')}
      {/if}
    </p>
  </div>
</div>
