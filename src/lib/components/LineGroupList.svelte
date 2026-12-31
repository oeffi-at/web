<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Linien nach Verkehrsmittel gruppiert (U-Bahn, Straßenbahn, Bus, Bahn,
  Weitere), mit Nachtlinien-Kennzeichnung. Aus /linien herausgelöst, damit
  die Betreiberseiten dieselbe Darstellung nutzen. Nur Linien mit
  Linienseite (sonst führte das Badge in ein 404).
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import { lineNameToSlug } from '#lib/lineSlug.js'
  import { hasLinePage } from '#lib/linePage.js'
  import { modeBucket, isNightLine, MODE_ICON, type ModeBucket } from '#lib/lineModes.js'
  import { t } from '#lib/i18n/index.js'
  import RouteIcon from '@lucide/svelte/icons/route'
  import Moon from '@lucide/svelte/icons/moon'
  import type { Line } from '#lib/types/index.js'

  let { lines, headingLevel = 2 }: { lines: Line[]; headingLevel?: 2 | 3 } = $props()

  const MODE_LABEL_KEY: Record<ModeBucket, string> = {
    u_bahn: 'map.legendUBahn',
    tram: 'map.legendTram',
    bus: 'map.legendBus',
    rail: 'map.legendBahn',
  }
  const MODE_ORDER: ModeBucket[] = ['u_bahn', 'tram', 'bus', 'rail']
  const OTHER_BUCKET = 'other' as const

  const groups = $derived.by(() => {
    const byBucket = new Map<ModeBucket | typeof OTHER_BUCKET, string[]>()
    for (const line of lines.filter(hasLinePage)) {
      const bucket = modeBucket(line.mode?.slug) ?? OTHER_BUCKET
      const list = byBucket.get(bucket) ?? []
      list.push(line.name)
      byBucket.set(bucket, list)
    }
    return [...MODE_ORDER, OTHER_BUCKET]
      .map((bucket) => ({
        bucket,
        lines: (byBucket.get(bucket) ?? []).sort((a, b) => a.localeCompare(b, 'de', { numeric: true })),
      }))
      .filter((g) => g.lines.length > 0)
  })
</script>

<div class="space-y-6">
  {#each groups as group (group.bucket)}
    {@const Icon = group.bucket === OTHER_BUCKET ? RouteIcon : MODE_ICON[group.bucket]}
    <div>
      <svelte:element this={`h${headingLevel}`} class="flex items-center gap-2 section-label text-muted-foreground mb-2">
        <Icon class="size-4" aria-hidden="true" />
        {group.bucket === OTHER_BUCKET ? t('filter.linesOther') : t(MODE_LABEL_KEY[group.bucket])}
      </svelte:element>
      <div class="flex flex-wrap gap-1.5">
        {#each group.lines as line (line)}
          <!-- Nachtlinien-Kennzeichnung: reiner Namens-Fakt (isNightLine). -->
          {#if isNightLine(line)}
            <span class="relative inline-flex">
              <LineBadge {line} marker size="md" href={cityHref(`/linie/${lineNameToSlug(line)}`)} />
              <span
                class="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-background border border-border"
                title={t('lines.nightLine')}
              >
                <Moon class="size-2.5 text-muted-foreground" aria-hidden="true" />
                <span class="sr-only">{t('lines.nightLine')}</span>
              </span>
            </span>
          {:else}
            <LineBadge {line} size="md" href={cityHref(`/linie/${lineNameToSlug(line)}`)} />
          {/if}
        {/each}
      </div>
    </div>
  {/each}
</div>
