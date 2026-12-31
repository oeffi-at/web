<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Betreiberübersicht: je Betreiber eine Karte mit
  akuten Störungen, aktuellen Meldungen und Linienzahl, serverseitig
  gerendert. Klick führt auf /betreiber/[slug].
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { cityHref, cityTextMeta } from '#lib/site/current.js'
  import type { PageProps } from './$types'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import { operatorPath } from '#lib/operatorPage.js'
  import { t, tMeta } from '#lib/i18n/index.js'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'

  let { data }: PageProps = $props()

  const canonical = $derived(canonicalUrl(cityHref('/betreiber')))
</script>

<MetaTags title={cityTextMeta('operatorsMetaTitle')} description={cityTextMeta('operatorsMetaDescription')} {canonical} />

<div class="space-y-1.5 pt-1">
  <h1 class="text-xl font-bold tracking-tight">{t('operator.overviewHeading')}</h1>
  <p class="text-sm text-muted-foreground max-w-prose">{t('operator.overviewSubtitle')}</p>
</div>

{#if data.operators.length === 0}
  <div class="flex flex-col items-center justify-center py-20 text-muted-foreground gap-2">
    <TriangleAlert class="size-8 opacity-30" aria-hidden="true" />
    <p class="text-sm">{t('operator.overviewUnavailable')}</p>
  </div>
{:else}
  <ul class="mt-5 grid gap-3 sm:grid-cols-2" data-testid="operator-list">
    {#each data.operators as operator (operator.slug)}
      <li>
        <a
          href={cityHref(operatorPath(operator.slug))}
          class="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5 no-underline text-inherit transition-colors hover:bg-muted/40
                 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <span class="flex-1 min-w-0 space-y-1">
            <span class="block text-base font-semibold">{operator.name}</span>
            <span class="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {#if operator.counts}
                {#if operator.counts.acute > 0}
                  <span class="inline-flex items-center gap-1.5 text-destructive font-medium">
                    <span class="size-1.5 rounded-full bg-destructive" aria-hidden="true"></span>
                    {operator.counts.acute === 1 ? t('operator.acuteOne') : t('operator.acute', { count: operator.counts.acute })}
                  </span>
                {/if}
                <span>{operator.counts.total === 1 ? t('operator.countOne') : t('operator.count', { count: operator.counts.total })}</span>
              {/if}
              {#if operator.lineCount}
                <span>{t('operator.linesCount', { count: operator.lineCount })}</span>
              {/if}
            </span>
          </span>
          <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </a>
      </li>
    {/each}
  </ul>
{/if}
