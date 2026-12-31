<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  StopNoticeParentDetails.svelte — auf der Seite eines Haltestellenhinweises
  („Störung Kurz“, #lib/stopNotices.ts) die Details der Meldung, zu der er
  gehört (`stop_notice.group`, oeffi-api ADR-0044). Oben steht die Kurzinfo
  des Anzeigers („Linie 26E hält Donaufelder Straße 148“), direkt darunter
  hier die ausführliche Meldung dazu („25, 26, 27, N20: Gleisbauarbeiten ab
  14.09.2026“) — statt nur als Link weiter unten unter „Zugehörige Meldungen“.

  Die Zuordnung ist abgeleitet (die Quelle verknüpft nicht), darum bleibt die
  Meldung als eigene, verlinkte Einheit erkennbar und wird nicht mit dem
  Hinweis vermischt.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import type { Disruption } from '#lib/types/index.js'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import { localizeDisruption } from '#lib/disruptionLocalization.js'
  import { effectiveEnd } from '#lib/disruptionLifecycle.js'
  import { formatDateTime } from '#lib/i18n/datetime.js'
  import { t, getLocale } from '#lib/i18n/index.js'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'

  let { parent }: { parent: Disruption } = $props()

  const view = $derived(localizeDisruption(parent, getLocale()))
  const lang = $derived(view.lang === 'de' ? 'de' : 'en')
  const lines = $derived([...new Set(parent.impacts.map((i) => i.line).filter((l): l is string => l !== null))])
  const end = $derived(effectiveEnd(parent))
  const MAX_BADGES = 6
</script>

<section class="rounded-lg border border-border p-3 space-y-2" aria-labelledby="stop-notice-parent-heading">
  <p id="stop-notice-parent-heading" class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
    {t('disruption.stopNoticeParentHeading')}
  </p>
  <div class="space-y-1">
    {#if lines.length > 0}
      <div class="flex flex-wrap items-center gap-1">
        {#each lines.slice(0, MAX_BADGES) as line (line)}
          <LineBadge {line} size="sm" />
        {/each}
        {#if lines.length > MAX_BADGES}<span class="text-xs text-muted-foreground">+{lines.length - MAX_BADGES}</span>{/if}
      </div>
    {/if}
    <h2 class="text-base font-semibold leading-snug" {lang}>{view.title}</h2>
    {#if parent.start_time || end}
      <p class="text-xs text-muted-foreground">
        {parent.start_time ? formatDateTime(parent.start_time) : ''} – {end ? formatDateTime(end) : t('datetime.durationUnknown')}
      </p>
    {/if}
  </div>
  {#if !parent.is_news && view.description.trim() !== '' && view.description.trim() !== view.title.trim()}
    <!-- News tragen HTML und bleiben beim Link; whitespace-pre-line: der Feed
         trennt Absätze nur per Zeilenumbruch. -->
    <p class="text-sm leading-relaxed whitespace-pre-line" {lang}>{view.description}</p>
  {/if}
  <a
    href={cityHref(`/stoerung/${parent.id}`)}
    class="inline-flex items-center gap-0.5 min-h-11 sm:min-h-0 text-sm text-link hover:underline
           focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
  >{t('disruption.stopNoticeParentLink')}<ChevronRight class="size-4" aria-hidden="true" /></a>
</section>
