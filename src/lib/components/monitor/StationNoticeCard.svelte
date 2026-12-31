<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Eine Zeile im Bereich „Störungen“ der Haltestellenseite: Symbol der
  Meldungsart, Linien, Titel, Kurztext und Zeitraum, die ganze Zeile ist der
  Link zur Meldung.
-->
<script lang="ts">
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import NoticeTypeIcon from '#lib/components/NoticeTypeIcon.svelte'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import type { NoticeType } from '#lib/noticeTypes.js'
  import type { Disruption } from '#lib/types/index.js'
  import { effectiveEnd } from '#lib/disruptionLifecycle.js'
  import { formatDateTime } from '#lib/i18n/datetime.js'
  import { t } from '#lib/i18n/index.js'
  import TranslationBadge from '#lib/components/TranslationBadge.svelte'
  import type { TranslationProvenance } from '#lib/types/index.js'

  interface Props {
    href: string
    type: NoticeType
    lines: readonly string[]
    title: string
    description: string | null
    d: Disruption
    /** Gesetzt, wenn übersetzter Text sichtbar ist (KI-Badge). */
    provenance?: TranslationProvenance | null
  }
  let { href, type, lines, title, description, d, provenance = null }: Props = $props()

  const timeLabel = $derived.by(() => {
    if (type === 'planned' && d.start_time) return t('monitor.fromTime', { time: formatDateTime(d.start_time) })
    const end = effectiveEnd(d)
    if (end) return t('monitor.untilTime', { time: formatDateTime(end) })
    if (d.start_time) return t('monitor.sinceTime', { time: formatDateTime(d.start_time) })
    return t('datetime.durationUnknown')
  })
  const status = $derived(d.kind === 'elevator' ? d.kind_meta?.status ?? null : null)
</script>

<a
  {href}
  class="flex items-start gap-2.5 px-3.5 py-3 no-underline text-inherit hover:bg-muted/40 transition-colors
         focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
>
  <span class="mt-0.5"><NoticeTypeIcon {type} /></span>
  <span class="flex-1 min-w-0">
    {#if lines.length > 0}
      <span class="flex flex-wrap gap-1 mb-1">
        {#each lines as line (line)}<LineBadge {line} size="sm" />{/each}
      </span>
    {/if}
    <span class="block text-sm font-semibold leading-snug">{title}</span>
    {#if description}<span class="block text-sm text-muted-foreground mt-0.5 line-clamp-2">{description}</span>{/if}
    <span class="block text-xs text-muted-foreground mt-1">{status ? `${status} · ` : ''}{timeLabel}</span>
    {#if provenance}<span class="block mt-1"><TranslationBadge {provenance} /></span>{/if}
  </span>
  <ChevronRight class="size-4 mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
</a>
