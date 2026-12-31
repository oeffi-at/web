<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  ModeCountPills.svelte — Zähler je Verkehrsmittel im Kopf des Akut-Blocks,
  mit denselben Symbolen wie die Filter-Pills (MODE_ICON). Am Handy nur
  Symbol und Zahl, ab `sm` Symbol, Name und Zahl — mit allen vier
  Verkehrsmitteln wäre die Zeile am Handy sonst zu lang.
-->
<script lang="ts">
  import { MODE_ICON } from '#lib/lineModes.js'
  import type { ModeBucket } from '#lib/lineModes.js'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    counts: ReadonlyArray<{ mode: ModeBucket; count: number }>
  }
  let { counts }: Props = $props()

  const LABEL_KEY: Record<ModeBucket, string> = {
    u_bahn: 'map.legendUBahn',
    tram: 'map.legendTram',
    bus: 'map.legendBus',
    rail: 'map.legendBahn',
  }
</script>

{#if counts.length > 0}
  <ul class="flex items-center gap-1 list-none m-0 p-0" aria-label={t('home.acuteByMode')}>
    {#each counts as { mode, count } (mode)}
      {@const Icon = MODE_ICON[mode]}
      <li
        class="inline-flex items-center gap-1 h-6 px-2 rounded-full border text-xs font-semibold tabular-nums
               border-destructive/25 bg-background/70 text-destructive"
      >
        <Icon class="size-3.5 shrink-0" aria-hidden="true" />
        <span class="hidden sm:inline font-medium">{t(LABEL_KEY[mode])}</span>
        <span class="sr-only sm:hidden">{t(LABEL_KEY[mode])}</span>
        {count}
      </li>
    {/each}
  </ul>
{/if}
