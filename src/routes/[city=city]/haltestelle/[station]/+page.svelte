<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { cityHref, cityPageTitle } from '#lib/site/current.js'
  import type { PageData } from './$types'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import StationMonitor from '#lib/components/monitor/StationMonitor.svelte'
  import { stationPath } from '#lib/stationPath.js'
  import { stationOgImage } from '#lib/ogImage.js'
  import { tMeta } from '#lib/i18n/index.js'

  let { data }: { data: PageData } = $props()
  const canonical = $derived(canonicalUrl(cityHref(stationPath(data.details.station))))
</script>

<MetaTags
  title={cityPageTitle(data.details.station.name, 'station')}
  description={tMeta('monitor.stationMetaDescription', { name: data.details.station.name })}
  {canonical}
  image={stationOgImage(data.details.station.id)}
  imageAlt={data.details.station.name}
/>

<h1 class="sr-only">{data.details.station.name}</h1>
{#key data.details.station.id}
  <StationMonitor details={data.details} />
{/key}
