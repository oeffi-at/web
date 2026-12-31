<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  StopNoticeBundle.svelte — eine Zeile je Haltestelle im Abschnitt
  „Hinweise an Haltestellen“ (Startseite, Linienseite). Gezeigt werden nur
  der Haltestellenname, die Art der Meldungen als Symbol mit Namen (z. B.
  „Bauarbeiten · Haltestellenänderung“) und rechts die betroffenen Linien
  (`stop_notice.mentioned_lines`, oeffi-api ADR-0044) — nicht der Titel der
  Meldung. Die Zeile führt in den Störungsbereich
  der Haltestelle (`#stoerungen`), wo jede Meldung als eigene Karte steht.

  Die Zeilen stehen untereinander in einer gemeinsamen Karte; der Aufrufer
  gibt den Rahmen vor (`divide-y`).

  Ohne aufgelöste Haltestelle bleibt nur der Hinweistext als Überschrift,
  und die Zeile führt zur Meldung selbst.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import type { Disruption } from '#lib/types/index.js'
  import type { StopNoticeBundle } from '#lib/stopNotices.js'
  import { stopNoticeText } from '#lib/stopNotices.js'
  import { localizeDisruption } from '#lib/disruptionLocalization.js'
  import { noticeType } from '#lib/noticeTypes.js'
  import type { NoticeType } from '#lib/noticeTypes.js'
  import { stationPath } from '#lib/stationPath.js'
  import { getLocale } from '#lib/i18n/index.js'
  import LineBadge from './LineBadge.svelte'
  import NoticeTypeIcon from './NoticeTypeIcon.svelte'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import MapPin from '@lucide/svelte/icons/map-pin'

  interface Props {
    bundle: StopNoticeBundle<Disruption, Disruption>
  }
  let { bundle }: Props = $props()

  const MAX_BADGES = 4
  const TYPE_ORDER: NoticeType[] = ['acute', 'construction', 'stop_change', 'planned', 'elevator']

  const first = $derived(bundle.items[0]!)
  const station = $derived(first.affected_stations[0])
  const href = $derived(station ? `${cityHref(stationPath({ id: station.station_id, name: station.name }))}#stoerungen` : cityHref(`/stoerung/${first.id}`))
  const heading = $derived(
    bundle.stations.length > 0 ? bundle.stations.join(' · ') : stopNoticeText(localizeDisruption(first, getLocale()).title),
  )
  // Ein Hinweis selbst ist keine akute Störung, sondern eine Änderung an der
  // Haltestelle; die zugehörige Meldung bringt ihre eigene Art mit (Baustelle).
  const types = $derived.by(() => {
    const found = new Set<NoticeType>()
    for (const parent of bundle.parents) found.add(noticeType(parent))
    for (const item of bundle.items) {
      const type = noticeType(item)
      found.add(type === 'acute' ? 'stop_change' : type)
    }
    return TYPE_ORDER.filter((type) => found.has(type))
  })
</script>

<a
  {href}
  class="group flex items-center gap-3 px-3 py-2.5 min-h-14 no-underline text-inherit transition-colors hover:bg-muted/40
         focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
  data-testid="stop-notice-row"
>
  <MapPin class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
  <span class="flex-1 min-w-0 flex flex-col gap-0.5">
    <!-- Haltestellennamen sind immer deutsch. -->
    <span class="text-[15px] font-medium leading-snug" lang="de">{heading}</span>
    {#if types.length > 0}
      <span class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
        {#each types as type, i (type)}
          {#if i > 0}<span aria-hidden="true">·</span>{/if}
          <NoticeTypeIcon {type} showLabel mutedLabel />
        {/each}
      </span>
    {/if}
  </span>
  {#if bundle.mentionedLines.length > 0}
    <span class="flex flex-wrap justify-end items-center gap-1 shrink-0 max-w-[45%]">
      {#each bundle.mentionedLines.slice(0, MAX_BADGES) as line (line)}
        <LineBadge {line} size="sm" />
      {/each}
      {#if bundle.mentionedLines.length > MAX_BADGES}
        <span class="text-xs text-muted-foreground">+{bundle.mentionedLines.length - MAX_BADGES}</span>
      {/if}
    </span>
  {/if}
  <ChevronRight class="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
</a>
