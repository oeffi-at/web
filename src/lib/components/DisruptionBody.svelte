<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { formatDateTime } from '#lib/i18n/datetime.js'
  import { sanitizeHtml } from '#lib/sanitize.js'
  import { t, getLocale } from '#lib/i18n/index.js'
  import { buildDisruptionEntries } from '#lib/disruptionEntries.js'
  import { localizeDisruption, type LocalizedDisruption } from '#lib/disruptionLocalization.js'
  import ElevatorBody from './ElevatorBody.svelte'
  import * as Marker from '#lib/components/ui/marker/index.js'
  import Info from '@lucide/svelte/icons/info'
  import type { Disruption, DisruptionDetail } from '#lib/types/index.js'

  let { d, view: viewProp }: {
    d: Disruption & Partial<Pick<DisruptionDetail, 'updates'>>
    /** Sichtbare Sprache (disruptionLocalization.ts); die Detailseite reicht
        sie mit dem „Deutsches Original"-Umschalter herein. */
    view?: LocalizedDisruption
  } = $props()
  const view = $derived(viewProp ?? localizeDisruption(d, getLocale()))

  // Aufzugsmeldungen bekommen eine eigene Darstellung: Titel, Beschreibung
  // und Zeitfelder bedeuten dort etwas anderes als bei einer Störung (siehe
  // ElevatorBody.svelte).
  const isElevator = $derived(d.kind === 'elevator')

  // Kette + Zusammenfassung unveränderter Wiederholungen: siehe
  // disruptionEntries.ts (dort auch, warum `description` NICHT die
  // ursprüngliche, sondern die aktuelle Meldung ist). Der Verlauf selbst
  // (history) wird nicht mehr hier gerendert — das übernimmt
  // DisruptionHistory.svelte als eigenständige Sektion (Redesign V2) —,
  // `hasHist` bleibt aber nötig, um zu entscheiden, ob die "Aktuelle
  // Meldung"-Kopfzeile hier überhaupt einen Sinn ergibt (siehe
  // showCurrentHeader).
  const allEntries = $derived(buildDisruptionEntries(d, view))
  const latest  = $derived(allEntries[allEntries.length - 1])
  const hasHist = $derived(allEntries.length > 1 || d.status === 'deleted')

  // Ohne Verlauf gäbe es keine Kopfzeile — ein "gleichlautend bestätigt bis ..." stünde
  // dann ohne Bezugszeitpunkt da (z. B. eine Baustellenmeldung, deren Text
  // sich über 24 Wiederholungen nie geändert hat).
  const showCurrentHeader = $derived(hasHist || latest.repeatedUntil !== null)

  const isNews = $derived(d.is_news)

  // Titel und Text sind bei vielen Meldungen derselbe Satz, etwa bei den
  // Haltestellenhinweisen („Störung Kurz“, Titel = Text des Anzeigers). Die
  // Überschrift der Seite trägt ihn schon; ein zweites Mal darunter las sich
  // wie eine zweite Meldung. Zeitpunkt und Wiederholungs-Info bleiben, der
  // Verlauf bleibt in DisruptionHistory.svelte.
  const sameText = (a: string, b: string) => a.replace(/\s+/gu, ' ').trim() === b.replace(/\s+/gu, ' ').trim()
  const repeatsTitle = $derived(!isNews && sameText(latest.description, view.title))
</script>

<!-- ── Aktuelle / neueste Meldung ── -->
{#if isElevator}
  <ElevatorBody {d} {view} />
{:else if repeatsTitle}
<!-- Text = Titel: nur Zeitpunkt und „gleichlautend bestätigt bis …" bleiben, der Satz
     steht schon in der Überschrift. -->
{#if showCurrentHeader}
<div lang={view.lang === 'de' ? 'de' : 'en'}>
  <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
    {t('disruption.currentReport')}{latest.timestamp ? ` · ${formatDateTime(latest.timestamp)}` : ''}
  </p>
  {#if latest.repeatedUntil}
    <Marker.Root class="mt-2 text-xs">
      <Marker.Icon><Info class="size-3.5" /></Marker.Icon>
      <Marker.Content>{t('disruption.unchangedUntil', { time: formatDateTime(latest.repeatedUntil) })}</Marker.Content>
    </Marker.Root>
  {/if}
</div>
{/if}
{:else}
<div lang={view.lang === 'de' ? 'de' : 'en'}>
  {#if showCurrentHeader}
    <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
      {t('disruption.currentReport')}{latest.timestamp ? ` · ${formatDateTime(latest.timestamp)}` : ''}
    </p>
  {/if}

  {#if isNews && latest.description_html}
    <div class="prose prose-sm dark:prose-invert max-w-none [&_img]:w-full [&_img]:rounded-lg [&_img]:mt-3">
      {@html sanitizeHtml(latest.description_html)}
    </div>

  {:else if isNews}
    <div class="prose prose-sm dark:prose-invert max-w-none [&_img]:hidden">
      {@html sanitizeHtml(latest.description, { allowImages: false })}
    </div>

  {:else}
    <!-- whitespace-pre-line: der Feed trennt z. B. „Linie 1: …“/„Linie 2: …“ nur per Zeilenumbruch, ohne HTML. -->
    <p class="text-sm leading-relaxed whitespace-pre-line">{latest.description}</p>
  {/if}

  {#if latest.repeatedUntil}
    <Marker.Root class="mt-2 text-xs">
      <Marker.Icon><Info class="size-3.5" /></Marker.Icon>
      <Marker.Content>{t('disruption.unchangedUntil', { time: formatDateTime(latest.repeatedUntil) })}</Marker.Content>
    </Marker.Root>
  {/if}
</div>
{/if}
