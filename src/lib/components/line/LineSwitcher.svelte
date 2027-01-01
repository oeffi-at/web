<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Linienschalter im Stil des LineDirectionSwitcher (Segmented-Control) für
  Störungen, die mehrere Linien betreffen. Bei vielen Linien bleibt die
  Reihe kompakt: höchstens MAX_VISIBLE Linien (Typ-Reihenfolge, Nachtlinien
  zuletzt), die gewählte immer sichtbar, der Rest hinter einem klickbaren „+N".
-->
<script lang="ts">
  import { t } from '#lib/i18n/index.js'
  import { classifyMonitorLineName, isNightLine } from '#lib/lineModes.js'
  import { sortLinesByType } from '#lib/lineOrder.js'
  import { visibleSwitcherLines } from '#lib/lineSwitcher.js'

  interface Props {
    lines: readonly string[]
    selected: string | null
    /** Linie, deren Route gerade nachgeladen wird. */
    loading?: string | null
    onselect: (line: string) => void
    maxVisible?: number
  }

  let { lines, selected, loading = null, onselect, maxVisible = 4 }: Props = $props()

  let expanded = $state(false)
  const sorted = $derived(sortLinesByType(lines, classifyMonitorLineName, isNightLine))
  const visible = $derived(expanded ? sorted : visibleSwitcherLines(sorted, selected, maxVisible))
  const hiddenCount = $derived(sorted.length - visible.length)
</script>

{#if sorted.length > 1}
  <div class="flex flex-wrap items-center gap-2">
    <span class="text-xs text-muted-foreground">{t('disruption.lineSwitcher')}</span>
    <div class="inline-flex flex-wrap rounded-lg bg-muted p-1 gap-1" role="group" aria-label={t('disruption.lineSwitcher')}>
      {#each visible as line (line)}
        {@const active = line === selected}
        <button
          type="button"
          aria-pressed={active}
          disabled={loading === line}
          onclick={() => onselect(line)}
          class="min-h-9 min-w-10 rounded-md px-3 text-sm font-medium transition-colors cursor-pointer font-[inherit] border-none
                 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
                 {active ? 'bg-segment-active text-foreground shadow-sm font-semibold' : 'bg-transparent text-muted-foreground hover:text-foreground'}"
        >
          {loading === line ? t('disruption.lineSwitcherLoading') : line}
        </button>
      {/each}
      {#if hiddenCount > 0}
        <button
          type="button"
          onclick={() => (expanded = true)}
          aria-label={t('line.transfersShowMore', { count: hiddenCount })}
          class="min-h-9 rounded-md px-2.5 text-sm font-medium text-muted-foreground hover:text-foreground bg-transparent border-none cursor-pointer font-[inherit]
                 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >+{hiddenCount}</button>
      {/if}
    </div>
  </div>
{/if}
