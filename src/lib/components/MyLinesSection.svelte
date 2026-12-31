<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  „Meine Linien“ auf der Startseite (Task E1): Meldungen zu den gemerkten
  Linien ganz oben. Erst nach dem Hydrieren sichtbar (localStorage), ohne
  gemerkte Linien rendert die Komponente nichts — die Startseite sieht
  dann aus wie vorher.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import { onMount } from 'svelte'
  import Star from '@lucide/svelte/icons/star'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import DisruptionListItem from '#lib/components/DisruptionListItem.svelte'
  import { myLines } from '#lib/stores/myLines.svelte.js'
  import { affectsMyLines } from '#lib/myLines.js'
  import { noticeType } from '#lib/noticeTypes.js'
  import { NOTICE_GROUP_META } from '#lib/noticeGroups.js'
  import { stationLabel } from '#lib/stationLabel.js'
  import { lineNameToSlug } from '#lib/lineSlug.js'
  import { t } from '#lib/i18n/index.js'
  import type { Disruption } from '#lib/types/index.js'

  let { disruptions }: { disruptions: Disruption[] } = $props()

  const PREVIEW = 4
  let expanded = $state(false)

  onMount(() => myLines.load())

  const mine = $derived(new Set(myLines.lines))
  // Akute Störungen zuerst, dann wie geliefert.
  const items = $derived(
    disruptions
      .filter((d) => affectsMyLines(d, mine))
      .sort((a, b) => Number(noticeType(b) === 'acute') - Number(noticeType(a) === 'acute')),
  )
  const shown = $derived(expanded ? items : items.slice(0, PREVIEW))
</script>

{#if myLines.loaded && myLines.lines.length > 0}
  <section class="mb-4 rounded-2xl border border-border bg-card p-3 sm:p-4 space-y-3" aria-labelledby="my-lines-heading" data-testid="my-lines">
    <div class="flex flex-wrap items-center gap-2">
      <h2 id="my-lines-heading" class="inline-flex items-center gap-1.5 text-sm font-semibold">
        <Star class="size-4 fill-amber-400 text-amber-500" aria-hidden="true" />{t('myLines.heading')}
      </h2>
      <span class="flex flex-wrap gap-1">
        {#each myLines.lines as line (line)}<LineBadge {line} href={cityHref(`/linie/${lineNameToSlug(line)}`)} />{/each}
      </span>
      <a href="/einstellungen" class="ml-auto text-sm text-link underline">{t('myLines.edit')}</a>
    </div>
    {#if items.length === 0}
      <p class="text-sm text-muted-foreground">{t('myLines.none')}</p>
    {:else}
      <p class="sr-only">{items.length === 1 ? t('myLines.countOne') : t('myLines.count', { count: items.length })}</p>
      <div class="space-y-1.5">
        {#each shown as d (d.id)}
          <DisruptionListItem {d} destructive={NOTICE_GROUP_META[noticeType(d)].destructive} stationLabel={stationLabel(d)} maxLines={2}>
            {#snippet meta()}{/snippet}
          </DisruptionListItem>
        {/each}
      </div>
      {#if items.length > shown.length}
        <button type="button" class="text-sm text-link underline cursor-pointer" onclick={() => (expanded = true)}>
          {t('myLines.showAll', { count: items.length })}
        </button>
      {/if}
    {/if}
  </section>
{/if}
