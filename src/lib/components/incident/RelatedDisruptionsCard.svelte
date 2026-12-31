<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  RelatedDisruptionsCard.svelte — "Zugehörige Meldungen" auf der
  Detailseite (oeffi-api ADR-0040), als eingeklapptes Accordion.

  Eingeklappt steht nur die Zählung, etwa „1 aktiver Haltestellenhinweis,
  10 beendet“ — lange Ketten täglich neu ausgestellter Hinweise dominieren
  so nicht mehr die Seite. Aufgeklappt eine Zeile je Meldung; wortgleiche
  Wiederholungen fasst die API zu einem Eintrag mit `repeat_count` zusammen
  („11× gemeldet“). Reihenfolge wie von der API: aktive zuerst, dann die
  neuesten.

  Jede bleibt eine eigene Meldung mit eigenem Link und Verlauf — hier wird
  nichts zusammengeführt. Entfällt ganz, wenn es keine gibt (auch bei einer
  API ohne dieses Feld). Die Titel kommen unübersetzt aus der API
  (`lang="de"`): für verwandte Meldungen liefert sie nur die Verweisdaten.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import NoticeTypeIcon from '#lib/components/NoticeTypeIcon.svelte'
  import * as Accordion from '#lib/components/ui/accordion/index.js'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import { formatDate } from '#lib/i18n/datetime.js'
  import { t } from '#lib/i18n/index.js'
  import type { NoticeType } from '#lib/noticeTypes.js'
  import type { RelatedDisruption } from '#lib/types/index.js'
  import { isRelatedDefinitelyEnded, relatedSummary } from '#lib/relatedDisruptions.js'

  interface Props {
    related: RelatedDisruption[] | undefined
  }
  let { related }: Props = $props()

  const items = $derived(related ?? [])
  const summary = $derived(relatedSummary(items))
  const summaryText = $derived(
    [
      summary.activeStopNotices > 0 &&
        t(summary.activeStopNotices === 1 ? 'disruption.relatedActiveStopNoticeOne' : 'disruption.relatedActiveStopNotice', { count: summary.activeStopNotices }),
      summary.activeOthers > 0 &&
        t(summary.activeOthers === 1 ? 'disruption.relatedActiveOne' : 'disruption.relatedActive', { count: summary.activeOthers }),
      summary.ended > 0 && t('disruption.relatedEnded', { count: summary.ended }),
    ]
      .filter(Boolean)
      .join(', '),
  )

  /** Meldungsart aus den Verweisdaten (ohne die volle Meldung). */
  function typeOf(r: RelatedDisruption): NoticeType {
    if (r.kind === 'elevator') return 'elevator'
    if (r.kind === 'construction') return 'construction'
    if (r.is_news) return 'planned'
    if (r.is_stop_notice) return 'stop_change'
    return 'acute'
  }
</script>

{#if items.length > 0}
  <Accordion.Root type="single" class="rounded-xl border border-border bg-card" data-testid="related-accordion">
    <Accordion.Item value="related" class="border-b-0">
      <Accordion.Trigger class="px-4 py-3 hover:no-underline" level={2}>
        <span class="flex flex-col items-start gap-0.5 text-left">
          <span class="text-base font-semibold">{t('disruption.relatedHeading')} · {summary.total}</span>
          <span class="text-sm font-normal text-muted-foreground">{summaryText}</span>
        </span>
      </Accordion.Trigger>
      <Accordion.Content class="pb-0 [&_a]:no-underline">
        <p class="px-4 pb-2 text-xs text-muted-foreground">{t('disruption.relatedIntro')}</p>
        <ul class="list-none m-0 p-0 border-t border-border divide-y divide-border/60">
          {#each items as r (r.id)}
            {@const repeats = r.repeat_count ?? 1}
            <li>
              <a
                href={cityHref(`/stoerung/${r.id}`)}
                class="group flex items-start gap-2 px-4 py-2.5 no-underline text-inherit transition-colors hover:bg-muted/40
                       focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <span class="pt-0.5"><NoticeTypeIcon type={typeOf(r)} /></span>
                <span class="flex items-center gap-1 shrink-0 pt-0.5">
                  {#each r.shared_lines.slice(0, 3) as line (line)}
                    <LineBadge {line} size="sm" />
                  {/each}
                </span>
                <span class="flex-1 min-w-0">
                  <span class="block text-sm font-medium leading-snug" lang="de">{r.title}</span>
                  <span class="block text-xs text-muted-foreground">
                    {#if isRelatedDefinitelyEnded(r)}{t('status.ended')}{:else}{t('status.active')}{/if}{#if r.is_news}{' · '}{t('disruption.relatedAnnouncement')}{/if}{#if repeats > 1}{' · '}{t('disruption.relatedRepeated', { count: repeats })}{/if}{#if r.start_time}{' · '}{formatDate(r.start_time)}{/if}
                  </span>
                </span>
                <ChevronRight class="size-4 shrink-0 mt-0.5 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
              </a>
            </li>
          {/each}
        </ul>
      </Accordion.Content>
    </Accordion.Item>
  </Accordion.Root>
{/if}
