<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Betreiberseite: alles zu einem Betreiber auf einer
  Seite, serverseitig gerendert. Meldungen gegliedert wie auf der
  Linienseite (akute Störungen im roten Block, Haltestellenhinweise je
  Haltestelle, Übriges je Meldungsart eingeklappt), darunter die Linien
  und die Statistik der letzten 30 Tage. Aktionstexte (ADR-0050) zählen
  und erscheinen hier nicht.
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { cityHref, cityName, cityNameMeta } from '#lib/site/current.js'
  import type { PageProps } from './$types'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import LineGroupList from '#lib/components/LineGroupList.svelte'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import AcuteDisruptionsPanel from '#lib/components/AcuteDisruptionsPanel.svelte'
  import StopNoticeBundle from '#lib/components/StopNoticeBundle.svelte'
  import DisruptionListItem from '#lib/components/DisruptionListItem.svelte'
  import RelatedGroupItem from '#lib/components/RelatedGroupItem.svelte'
  import NoticeTypeIcon from '#lib/components/NoticeTypeIcon.svelte'
  import StatusChip from '#lib/components/StatusChip.svelte'
  import { bundleStopNoticesByStation, isAttachedStopNotice, isStopNotice } from '#lib/stopNotices.js'
  import { stopNoticesSummary } from '#lib/stopNoticesSummary.js'
  import { groupWithRelated, relatedNeighbours } from '#lib/relatedDisruptions.js'
  import { displayStatus } from '#lib/disruptionLifecycle.js'
  import { noticeType } from '#lib/noticeTypes.js'
  import { stationLabel } from '#lib/stationLabel.js'
  import { NOTICE_GROUP_META, NOTICE_GROUP_ORDER } from '#lib/noticeGroups.js'
  import { isCampaign } from '#lib/campaigns.js'
  import { hasLinePage } from '#lib/linePage.js'
  import { lineNameToSlug } from '#lib/lineSlug.js'
  import { OPERATOR_WEBSITES, operatorCounts, operatorPath } from '#lib/operatorPage.js'
  import { t, tMeta } from '#lib/i18n/index.js'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import ExternalLink from '@lucide/svelte/icons/external-link'
  import ChartColumn from '@lucide/svelte/icons/chart-column'

  let { data }: PageProps = $props()

  const operator = $derived(data.operator)
  const disruptions = $derived(data.disruptions.filter((d) => !isCampaign(d)))
  const counts = $derived(operatorCounts(disruptions))
  const neighbours = $derived(relatedNeighbours(disruptions))
  const stopNotices = $derived(disruptions.filter((d) => isAttachedStopNotice(d)))
  const acuteDisruptions = $derived(
    disruptions.filter((d) => !isAttachedStopNotice(d) && noticeType(d) === 'acute' && displayStatus(d) === 'active'),
  )
  const otherEntries = $derived(
    groupWithRelated(disruptions.filter((d) => !isAttachedStopNotice(d) && !acuteDisruptions.includes(d)), neighbours, {
      canGroup: (lead, member) => noticeType(lead) === noticeType(member),
    }),
  )
  const stopNoticeBundles = $derived(bundleStopNoticesByStation(stopNotices, disruptions.filter((d) => !isStopNotice(d))))
  const otherGroups = $derived(
    NOTICE_GROUP_ORDER.map((type) => ({ type, entries: otherEntries.filter((e) => noticeType(e.lead) === type) })).filter(
      (g) => g.entries.length > 0,
    ),
  )
  const lines = $derived(data.lines.filter(hasLinePage))
  const linesWithPage = $derived(new Set(lines.map((l) => l.name)))
  const website = $derived(OPERATOR_WEBSITES[operator.slug])
  const stats = $derived(data.stats)
  const statsTypes = $derived(stats ? stats.by_type.filter((b) => b.count > 0) : [])

  const canonical = $derived(canonicalUrl(cityHref(operatorPath(operator.slug))))
</script>

<MetaTags
  title={tMeta('operator.metaTitle', { name: operator.name, city: cityNameMeta() })}
  description={tMeta('operator.metaDescription', { name: operator.name, city: cityNameMeta() })}
  {canonical}
/>

<div class="pt-1 space-y-1.5">
  <h1 class="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight">{operator.name}</h1>
  <p class="text-sm text-muted-foreground max-w-prose">{t('operator.subtitle', { name: operator.name, city: cityName() })}</p>
  <div class="flex flex-wrap items-center gap-2 pt-1 text-sm">
    {#if acuteDisruptions.length > 0}
      <span class="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-acute-surface text-destructive text-xs font-semibold">
        <span class="size-1.5 rounded-full bg-destructive" aria-hidden="true"></span>
        {acuteDisruptions.length === 1 ? t('operator.acuteOne') : t('operator.acute', { count: acuteDisruptions.length })}
      </span>
    {/if}
    <span class="inline-flex items-center h-7 px-2.5 rounded-full bg-control shadow-control text-xs font-medium">
      {counts.total === 1 ? t('operator.countOne') : t('operator.count', { count: counts.total })}
    </span>
    {#if lines.length > 0}
      <span class="inline-flex items-center h-7 px-2.5 rounded-full bg-control shadow-control text-xs font-medium">{t('operator.linesCount', { count: lines.length })}</span>
    {/if}
    {#if website}
      <a href={website} target="_blank" rel="noopener" class="inline-flex items-center gap-1 text-link underline text-sm">
        {t('operator.website', { name: operator.name })}<ExternalLink class="size-3.5" aria-hidden="true" />
      </a>
    {/if}
  </div>
</div>

<h2 class="section-label text-muted-foreground mt-5 mb-2 px-0.5">{t('operator.disruptionsHeading')}</h2>
{#if disruptions.length === 0}
  <p class="text-sm text-muted-foreground px-0.5" data-testid="operator-empty">{t('operator.noDisruptions', { name: operator.name })}</p>
{:else}
  {#if acuteDisruptions.length > 0}
    <div data-testid="operator-acute">
      <AcuteDisruptionsPanel items={acuteDisruptions} preview={5} />
    </div>
  {/if}
  <div class="mt-5 grid gap-x-8 gap-y-5 lg:grid-cols-2 lg:items-start">
    {#if stopNoticeBundles.length > 0}
      <section aria-labelledby="operator-stop-notices-heading">
        <h3 id="operator-stop-notices-heading" class="section-label text-muted-foreground mb-2 px-0.5 flex flex-wrap items-center gap-x-1.5">
          <NoticeTypeIcon type="stop_change" decorative />
          {t('home.stopNoticesHeading')}
          <span class="font-medium normal-case tracking-normal">· {stopNoticesSummary(stopNotices.length, stopNoticeBundles.length)}</span>
        </h3>
        <div class="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border/60">
          {#each stopNoticeBundles as bundle (bundle.key)}
            <StopNoticeBundle {bundle} />
          {/each}
        </div>
      </section>
    {/if}
    {#if otherGroups.length > 0}
      <section aria-labelledby="operator-other-heading">
        <h3 id="operator-other-heading" class="section-label text-muted-foreground mb-2 px-0.5">{t('line.otherNoticesHeading')}</h3>
        <div class="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
          {#each otherGroups as group (group.type)}
            <details class="group/acc" data-testid="operator-notice-group-{group.type}">
              <summary
                class="flex items-center gap-2.5 px-5 py-3 min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden
                       hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <NoticeTypeIcon type={group.type} decorative />
                <span class="flex-1 text-sm font-medium">{NOTICE_GROUP_META[group.type].label()}</span>
                <span class="text-sm text-muted-foreground tabular-nums">{group.entries.reduce((n, e) => n + 1 + e.members.length, 0)}</span>
                <ChevronDown class="size-4 text-muted-foreground transition-transform group-open/acc:rotate-180" aria-hidden="true" />
              </summary>
              <div class="space-y-1.5 px-2 pb-2">
                {#each group.entries as entry (entry.lead.id)}
                  <RelatedGroupItem group={entry}>
                    {#snippet item(d, chainLines)}
                      <DisruptionListItem
                        {d}
                        destructive={NOTICE_GROUP_META[noticeType(d)].destructive}
                        withDescription
                        stationLabel={stationLabel(d)}
                        maxLines={2}
                        badgeLines={chainLines}
                      >
                        {#snippet meta()}
                          {#if displayStatus(d) !== 'active'}<StatusChip {d} />{/if}
                        {/snippet}
                      </DisruptionListItem>
                    {/snippet}
                  </RelatedGroupItem>
                {/each}
              </div>
            </details>
          {/each}
        </div>
      </section>
    {/if}
  </div>
{/if}

{#if lines.length > 0}
  <h2 class="section-label text-muted-foreground mt-8 mb-3 px-0.5">{t('operator.linesHeading')}</h2>
  <div data-testid="operator-lines"><LineGroupList {lines} headingLevel={3} /></div>
{/if}

<h2 class="section-label text-muted-foreground mt-8 mb-2 px-0.5">{t('operator.statsHeading')}</h2>
{#if stats}
  <div class="rounded-xl border border-border bg-card p-5 space-y-5" data-testid="operator-stats">
    <p class="text-2xl font-bold tabular-nums">
      {stats.total === 1 ? t('operator.statsTotalOne') : t('operator.statsTotal', { count: stats.total })}
    </p>
    {#if statsTypes.length > 0}
      <ul class="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {#each statsTypes as b (b.type)}
          <li class="inline-flex items-center gap-1.5">
            <NoticeTypeIcon type={b.type} decorative />
            {NOTICE_GROUP_META[b.type].label()}
            <span class="tabular-nums text-muted-foreground">{b.count}</span>
          </li>
        {/each}
      </ul>
    {/if}
    {#if stats.top_lines.length > 0}
      <div>
        <h3 class="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">{t('operator.statsTopLines')}</h3>
        <ul class="flex flex-wrap gap-2">
          {#each stats.top_lines.slice(0, 5) as top (top.line.name)}
            <li class="inline-flex items-center gap-1.5 text-sm">
              <LineBadge line={top.line.name} href={linesWithPage.has(top.line.name) ? cityHref(`/linie/${lineNameToSlug(top.line.name)}`) : undefined} />
              <span class="tabular-nums text-muted-foreground">{top.count}</span>
            </li>
          {/each}
        </ul>
      </div>
    {/if}
    <a href={cityHref('/statistik')} class="inline-flex items-center gap-1.5 text-link underline text-sm">
      <ChartColumn class="size-4" aria-hidden="true" />{t('operator.statsLink')}
    </a>
  </div>
{:else}
  <p class="text-sm text-muted-foreground px-0.5">{t('operator.statsUnavailable')}</p>
{/if}
