<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  DisruptionHistory.svelte — der "Verlauf"-Teil, aus DisruptionBody.svelte
  ausgegliedert (Redesign V2: Verlauf soll auf der Störungsdetailseite eine
  eigenständige Sektion unterhalb der Hauptkarte/Aktionen sein, nicht im
  selben Fluss wie der aktuelle Meldungstext). Berechnet dieselben
  `buildDisruptionEntries(d)`-Einträge unabhängig von DisruptionBody.svelte
  (reine, günstige Funktion) statt sie per Prop durchzureichen — hält beide
  Komponenten unabhängig einsetzbar. Rendert nichts, wenn es keinen Verlauf
  gibt (kein eigenes Gating durch den Aufrufer nötig).
-->
<script lang="ts">
  import { formatDateTime } from '#lib/i18n/datetime.js'
  import { sanitizeHtml } from '#lib/sanitize.js'
  import { t, getLocale } from '#lib/i18n/index.js'
  import { localizeDisruption, type LocalizedDisruption } from '#lib/disruptionLocalization.js'
  import TranslationBadge from './TranslationBadge.svelte'
  import { buildDisruptionEntries, truncateHistory } from '#lib/disruptionEntries.js'
  import type { Disruption, DisruptionDetail } from '#lib/types/index.js'
  import * as Marker from '#lib/components/ui/marker/index.js'
  import type { DisruptionEntry } from '#lib/disruptionEntries.js'

  let { d, view: viewProp }: {
    d: Disruption & Partial<Pick<DisruptionDetail, 'updates'>>
    /** Sichtbare Sprache der aktuellen Meldung (disruptionLocalization.ts).
        Einzelne ältere Einträge können trotzdem nur deutsch vorliegen
        (oeffi-api ADR-0034 „nur neue Daten") — sie werden dann als deutsches
        Original markiert statt clientseitig übersetzt. */
    view?: LocalizedDisruption
  } = $props()
  const view = $derived(viewProp ?? localizeDisruption(d, getLocale()))

  const TRUNCATE_AT = 200
  // Harte Obergrenze, unabhängig davon, wie viele Einträge die Störung
  // tatsächlich angesammelt hat — eine Detailseite darf nie wieder
  // versuchen, tausende Verlaufseinträge zu rendern (live beobachtet:
  // 6555 Updates auf einer einzigen Störung, ADR-0028). Zeigt die neuesten
  // Einträge, nicht die ältesten — die sind für Leser:innen relevanter.
  const HISTORY_PREVIEW = 20

  const allEntries = $derived(buildDisruptionEntries(d, view))
  const fullHistory = $derived(allEntries.slice(0, -1))
  const { shown: history, hiddenCount: hiddenHistoryCount } = $derived(
    truncateHistory(fullHistory, HISTORY_PREVIEW),
  )
  const isDeleted = $derived(d.status === 'deleted')
  const hasOriginalOnly = $derived(history.some((entry) => entry.originalOnly))
  const isNews = $derived(d.is_news)
  const hasHist = $derived(fullHistory.length > 0 || isDeleted)
  // Für die Kurzfassung im eingeklappten Zustand: die "beendet"-Zeile zählt
  // als eigener sichtbarer Eintrag, sonst würde eine gelöschte Meldung ohne
  // sonstigen Verlauf fälschlich "0 Änderungen" anzeigen.
  const historyEntryCount = $derived(fullHistory.length + (isDeleted ? 1 : 0))

  let expandedHistory = $state(new Set<number>())
  function toggleHist(i: number) {
    const s = new Set(expandedHistory)
    s.has(i) ? s.delete(i) : s.add(i)
    expandedHistory = s
  }

  // Vertikale Timeline, neueste zuerst: oben die aktuelle Fassung (bzw. das
  // Ende), darunter die früheren. Zunächst nur PREVIEW Einträge — eine
  // Störung mit tausenden Updates (ADR-0028) darf die Seite nicht dominieren
  // („Alle N anzeigen“ klappt den Rest auf, weiterhin höchstens
  // HISTORY_PREVIEW). Monatswechsel stehen als Marker-Trenner dazwischen.
  const PREVIEW = 3
  let showAll = $state(false)

  type TimelineItem =
    | { kind: 'ended'; key: string; timestamp: string | null }
    | { kind: 'entry'; key: string; entry: DisruptionEntry; index: number; current: boolean }

  const latest = $derived(allEntries[allEntries.length - 1])
  const timeline = $derived.by<TimelineItem[]>(() => {
    const items: TimelineItem[] = []
    if (isDeleted) items.push({ kind: 'ended', key: 'ended', timestamp: d.last_changed_at })
    if (latest) items.push({ kind: 'entry', key: 'current', entry: latest, index: -1, current: !isDeleted })
    for (let i = history.length - 1; i >= 0; i--) {
      items.push({ kind: 'entry', key: `h${i}`, entry: history[i]!, index: i, current: false })
    }
    return items
  })
  const visible = $derived(showAll ? timeline : timeline.slice(0, PREVIEW))

  const monthFormatter = $derived(new Intl.DateTimeFormat(getLocale(), { month: 'long', year: 'numeric' }))
  function monthOf(item: TimelineItem): string | null {
    const ts = item.kind === 'ended' ? item.timestamp : item.entry.timestamp
    return ts ? monthFormatter.format(new Date(ts)) : null
  }
</script>

{#if hasHist}
  <section class="space-y-3" aria-labelledby="history-heading">
    <h2 id="history-heading" class="flex items-baseline gap-1.5 text-base font-semibold m-0">
      {t('disruption.history')}
      <span class="text-xs font-normal text-muted-foreground">· {t('disruption.historyCount', { count: historyEntryCount })}</span>
    </h2>

    {#if hiddenHistoryCount > 0 && showAll}
      <p class="text-xs text-muted-foreground italic">
        {t('disruption.historyTruncated', { count: hiddenHistoryCount })}
      </p>
    {/if}
    {#if hasOriginalOnly}
      <p class="text-xs text-muted-foreground italic">{t('translation.historyPartial')}</p>
    {/if}

    <ol class="list-none m-0 p-0" data-testid="history-timeline">
      {#each visible as item, n (item.key)}
        {@const month = monthOf(item)}
        {#if month && (n === 0 || monthOf(visible[n - 1]!) !== month)}
          <li class="py-2">
            <Marker.Root variant="separator" class="text-xs"><Marker.Content>{month}</Marker.Content></Marker.Root>
          </li>
        {/if}
        <li class="relative pl-6 pb-4 last:pb-0">
          <!-- Linie und Punkt der Timeline -->
          {#if n < visible.length - 1}
            <span class="absolute left-[4px] top-3 bottom-0 w-px bg-border" aria-hidden="true"></span>
          {/if}
          <span
            class="absolute left-0 top-1.5 size-2.5 rounded-full
                   {item.kind === 'ended' ? 'bg-muted-foreground' : item.current ? 'bg-green-600 dark:bg-green-500' : 'bg-muted-foreground/50'}"
            aria-hidden="true"
          ></span>

          {#if item.kind === 'ended'}
            <!-- Kein eigenes deleted_at im öffentlichen Vertrag (ADR-0005) – last_changed_at
                 wird beim Löschen exakt mitgesetzt (disruptions-repository.ts), daher hier
                 als Zeitpunkt "beendet" verwendet. -->
            <p class="m-0 text-xs font-semibold text-green-700 dark:text-green-400">
              {t('disruption.ended', { time: formatDateTime(d.last_changed_at) })}
            </p>
          {:else}
            {@const entry = item.entry}
            {@const i = item.index}
            {@const long = entry.description.length > TRUNCATE_AT}
            {@const open = expandedHistory.has(i)}
            <div lang={entry.lang === 'de' ? 'de' : 'en'}>
              <p class="m-0 mb-0.5 text-xs font-semibold text-muted-foreground">
                {entry.timestamp ? formatDateTime(entry.timestamp) : t('disruption.update')}{#if item.current}{' · '}{t('disruption.historyCurrent')}{/if}
                {#if entry.originalOnly}
                  <span class="font-medium" lang="en"> · {t('translation.germanOriginal')}</span>
                {/if}
              </p>
              <!-- Eigene Herkunft je übersetztem Eintrag: der Hinweis oben gilt nur
                   für die aktuelle Fassung (z. B. „geprüft"), ältere Einträge
                   können rein maschinell übersetzt oder gemeldet sein. -->
              {#if entry.lang === 'en' && entry.provenance}
                <p class="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-1" lang="en">
                  <TranslationBadge provenance={entry.provenance} />
                  {#if entry.provenance.quality_status === 'flagged'}
                    <span class="text-xs text-muted-foreground">{t('translation.flagged')}</span>
                  {/if}
                </p>
              {/if}

              {#if isNews}
                <!-- cat 13296: HTML ohne Bilder, mit Truncation -->
                {@const html = entry.description_html ?? entry.description}
                <div class="prose prose-sm dark:prose-invert max-w-none [&_img]:hidden {open ? '' : 'line-clamp-3'}">
                  {@html sanitizeHtml(html, { allowImages: false })}
                </div>
                <button
                  onclick={() => toggleHist(i)}
                  class="text-xs mt-0.5 bg-transparent border-none cursor-pointer py-1 -my-1 font-[inherit] {open ? 'text-muted-foreground' : 'text-link'}"
                >{t(open ? 'disruption.less' : 'disruption.more')}</button>
              {:else}
                <p class="m-0 text-sm whitespace-pre-line {long && !open ? 'line-clamp-3' : ''}">{entry.description}</p>
                {#if long}
                  <button
                    onclick={() => toggleHist(i)}
                    class="text-xs mt-0.5 bg-transparent border-none cursor-pointer py-1 -my-1 font-[inherit] {open ? 'text-muted-foreground' : 'text-link'}"
                  >{t(open ? 'disruption.less' : 'disruption.more')}</button>
                {/if}
              {/if}

              {#if entry.repeatedUntil}
                <p class="m-0 text-xs text-muted-foreground mt-1">
                  {t('disruption.unchangedUntil', { time: formatDateTime(entry.repeatedUntil) })}
                </p>
              {/if}
            </div>
          {/if}
        </li>
      {/each}
    </ol>

    {#if timeline.length > PREVIEW}
      <button
        type="button"
        onclick={() => (showAll = !showAll)}
        aria-expanded={showAll}
        class="ml-6 min-h-11 text-sm font-medium text-link bg-transparent border-none cursor-pointer p-0 font-[inherit]
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >{showAll ? t('disruption.historyShowLess') : t('disruption.historyShowAll', { count: timeline.length })}</button>
    {/if}
  </section>
{/if}
