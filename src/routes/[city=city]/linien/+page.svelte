<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Linienübersicht (PR6): Linien nach Verkehrsmittel-Bucket (#lib/lineModes,
  dieselbe Einteilung wie Startseite/Karte/Abfahrtsmonitor), Linien ohne
  bekannten Bucket in der Restgruppe „Weitere“. Darstellung in
  LineGroupList, die auch die Betreiberseiten nutzen.
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { cityHref, cityText, cityTextMeta } from '#lib/site/current.js'
  import type { PageProps } from './$types'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import LineGroupList from '#lib/components/LineGroupList.svelte'
  import { hasLinePage } from '#lib/linePage.js'
  import { operatorPath } from '#lib/operatorPage.js'
  import { t, tMeta } from '#lib/i18n/index.js'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'

  let { data }: PageProps = $props()

  const withPage = $derived(data.lines.filter(hasLinePage))
  // Betreiber der Linien, für die Links unter der Überschrift.
  const operators = $derived(
    [...new Map(data.lines.map((line) => [line.operator.slug, line.operator])).values()].sort((a, b) =>
      a.name.localeCompare(b.name, 'de'),
    ),
  )

  const canonical = $derived(canonicalUrl(cityHref('/linien')))
</script>

<MetaTags title={cityTextMeta('linesMetaTitle')} description={cityTextMeta('linesMetaDescription')} {canonical} />

<div class="space-y-1.5 pt-1">
  <h1 class="text-xl font-bold tracking-tight">{t('lines.heading')}</h1>
  <p class="text-sm text-muted-foreground max-w-prose">{cityText('linesSubtitle')}</p>
  {#if operators.length > 0}
    <p class="text-sm text-muted-foreground">
      {t('lines.byOperator')}
      {#each operators as operator, i (operator.slug)}{#if i > 0} · {/if}<a class="text-link underline" href={cityHref(operatorPath(operator.slug))}>{operator.name}</a>{/each}
    </p>
  {/if}
</div>

{#if withPage.length === 0}
  <div class="flex flex-col items-center justify-center py-20 text-muted-foreground gap-2">
    <TriangleAlert class="size-8 opacity-30" aria-hidden="true" />
    <p class="text-sm">{t('lines.unavailable')}</p>
  </div>
{:else}
  <div class="mt-5">
    <LineGroupList lines={withPage} />
  </div>
{/if}
