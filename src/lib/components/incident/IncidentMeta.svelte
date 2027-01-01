<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  IncidentMeta.svelte.

  Kompakte "Informationen"-Liste in der Aktionsspalte: betroffene Linien,
  Störungsart, Beginn, erwartete Dauer, Meldungs-ID + Kopierfunktion.
  Ergänzt die ausführlichere Zeitraum-Box im Hauptinhalt (formatDateTime als
  große Von/Bis-Karte) um eine scanbare Kurzfassung, ohne neue Berechnungen —
  Beginn aus start_time, Ende aus disruptionLifecycle.ts#effectiveEnd
  (dieselbe Quelle wie Status-Chip und Zeitraum-Box), keine erfundene
  relative Dauer (siehe der entfernte daysRemaining-Kommentar in
  stoerung/[id]/+page.svelte).

  "Erwartete Dauer" entfällt bei Aufzugsmeldungen: dort sind start_time/
  end_time der nächste Wartungstermin, nicht der Ausfallzeitraum (siehe
  ElevatorBody.svelte) — dieselbe Ausnahme wie die Zeitraum-Box.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import NoticeTypeIcon from '#lib/components/NoticeTypeIcon.svelte'
  import { noticeType } from '#lib/noticeTypes.js'
  import { isAttachedStopNotice } from '#lib/stopNotices.js'
  import { categoryLabel } from '#lib/categoryLabel.js'
  import { effectiveEnd } from '#lib/disruptionLifecycle.js'
  import Copy from '@lucide/svelte/icons/copy'
  import Check from '@lucide/svelte/icons/check'
  import { lineHref } from '#lib/linePage.js'
  import { formatDate, formatDateTime } from '#lib/i18n/datetime.js'
  import { t, getLocale } from '#lib/i18n/index.js'
  import type { Disruption } from '#lib/types/index.js'

  interface Props {
    /** Linien ohne Linienseite (S-Bahn u. a.) — ihr Badge bleibt ohne Link. */
    linesWithoutPage?: ReadonlySet<string>
    d: Disruption
    lines: string[]
    /** Vorfall (oeffi-api ADR-0047): Beginn und Ende des Vorfalls statt der Meldung. */
    incidentTimes?: { start: string; end: string | null } | null
  }
  let { d, lines, linesWithoutPage = new Set(), incidentTimes = null }: Props = $props()

  const endTime = $derived(incidentTimes ? incidentTimes.end : effectiveEnd(d))
  const category = $derived(categoryLabel(d.category, getLocale()))

  let idCopied = $state(false)
  async function copyId() {
    try {
      await navigator.clipboard.writeText(d.id)
      idCopied = true
      setTimeout(() => (idCopied = false), 2000)
    } catch {
      // Clipboard-API kann in restriktiven Kontexten (Privacy Mode) fehlen/verweigert werden — ID bleibt sichtbar zum manuellen Kopieren.
    }
  }

</script>

<div class="panel space-y-3">
  <p class="section-label text-muted-foreground">{t('disruption.infoHeading')}</p>

  <dl class="space-y-2 text-sm">
    {#if lines.length > 0}
      <div class="flex items-start justify-between gap-2">
        <dt class="text-muted-foreground shrink-0 pt-0.5">{t('disruption.infoLines')}</dt>
        <dd class="flex flex-wrap gap-1 justify-end">
          {#each lines as line}
            <LineBadge {line} size="sm" href={cityHref(lineHref(line, linesWithoutPage))} />
          {/each}
        </dd>
      </div>
    {/if}
    <div class="flex items-center justify-between gap-2">
      <dt class="text-muted-foreground">{t('disruption.infoType')}</dt>
      <dd class="font-medium text-right"><NoticeTypeIcon type={noticeType(d)} stopNotice={isAttachedStopNotice(d)} showLabel /></dd>
    </div>
    <!-- Operator category (source data, English only where curated — ADR-0039), not the notice type. -->
    <div class="flex items-center justify-between gap-2">
      <dt class="text-muted-foreground">{t('disruption.infoCategory')}</dt>
      <dd class="font-medium text-right" lang={category.lang}>{category.text}</dd>
    </div>
    <div class="flex items-center justify-between gap-2">
      <dt class="text-muted-foreground">{t('disruption.infoStart')}</dt>
      <dd class="font-medium text-right">{formatDate(incidentTimes?.start ?? d.start_time ?? d.first_seen_at)}</dd>
    </div>
    {#if d.kind !== 'elevator'}
      <div class="flex items-center justify-between gap-2">
        <dt class="text-muted-foreground">{t('disruption.infoDuration')}</dt>
        <dd class="font-medium text-right">{endTime ? formatDateTime(endTime) : t('datetime.durationUnknown')}</dd>
      </div>
    {/if}
  </dl>

  <div class="pt-2 border-t border-border">
    <button
      type="button"
      onclick={copyId}
      class="w-full inline-flex items-center justify-between gap-1.5 rounded-lg bg-surface-inset border border-border
             px-3 py-2 text-xs text-muted-foreground hover:text-foreground
             cursor-pointer font-[inherit] min-h-11
             focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span class="truncate">{t('disruption.idLabel', { id: d.id })}</span>
      {#if idCopied}<Check class="size-3.5 shrink-0 text-green-600 dark:text-green-500" aria-hidden="true" />
      {:else}<Copy class="size-3.5 shrink-0" aria-hidden="true" />{/if}
    </button>
  </div>
</div>
