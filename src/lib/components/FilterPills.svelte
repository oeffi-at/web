<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  FilterPills.svelte — eine einzige Pill-Reihe für Mehrfachauswahl-Filter.

  Ersetzt TypeFilterPills.svelte und NoticeTypeFilterPills.svelte, die bis
  auf die Item-Quelle identisches Markup waren (Doppelpflege von
  Größen/Farben/Compact-Logik). Beide Aufrufer liefern jetzt ihre eigene
  Item-Liste (aus lineModes.ts bzw. noticeGroups.ts) statt dass die Pills
  selbst wissen, was ein "Verkehrsmittel" oder eine "Meldungsart" ist.

  Zähler (count) sind optional und werden aus dem *ungefilterten* Datensatz
  berechnet (siehe filterDisruptions.ts: modeCounts/noticeTypeCounts) —
  sonst würden sie beim Filtern auf 0 fallen, statt zu zeigen, wie viele
  Treffer eine Auswahl insgesamt hätte.
-->
<script lang="ts" generics="T extends string">
  import { t } from '#lib/i18n/index.js'
  import type { FilterPillItem } from '#lib/filterPillItems.js'

  interface Props {
    items: FilterPillItem<T>[]
    selected: Set<T>
    onToggle: (id: T) => void
    onClear: () => void
    ariaLabel: string
    showCounts?: boolean
    /** Angeheftete Kompaktzeile beim Scrollen: kleiner, keine Zahlen,
        nicht umbrechend (horizontal scrollbar statt gekürzter Labels). */
    compact?: boolean
    /** Ohne eigenes Scrollen — der Aufrufer bettet die Reihe in ScrollFade. */
    bare?: boolean
  }
  let { items, selected, onToggle, onClear, ariaLabel, showCounts = false, compact = false, bare = false }: Props = $props()
</script>

<div
  class="flex gap-1.5 {compact
    ? 'flex-nowrap shrink-0'
    : bare
      ? 'flex-nowrap w-max sm:w-auto sm:flex-wrap'
      : 'flex-nowrap overflow-x-auto max-sm:py-2 max-sm:-mt-2 max-sm:mb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible'}"
  role="group"
  aria-label={ariaLabel}
>
  <button
    type="button"
    aria-pressed={selected.size === 0}
    onclick={onClear}
    class="rounded-full border text-xs font-medium cursor-pointer font-[inherit] shrink-0
           transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
           {compact ? 'relative after:absolute after:inset-x-0 after:-inset-y-1.5 h-8 px-2.5' : 'h-11 px-3.5 sm:h-9 sm:px-3'}"
    class:bg-primary={selected.size === 0} class:text-primary-foreground={selected.size === 0} class:border-primary={selected.size === 0}
    class:bg-control={selected.size > 0} class:shadow-control={selected.size > 0} class:text-foreground={selected.size > 0} class:border-transparent={selected.size > 0}
  >{t('filter.all')}</button>
  {#each items as item (item.id)}
    {@const active = selected.has(item.id)}
    <button
      type="button"
      aria-pressed={active}
      onclick={() => onToggle(item.id)}
      class="rounded-full border text-xs font-medium cursor-pointer font-[inherit] shrink-0
             transition-colors flex items-center gap-1.5
             focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
             {compact ? 'relative after:absolute after:inset-x-0 after:-inset-y-1.5 h-8 px-2.5' : 'h-11 px-3.5 sm:h-9 sm:px-3'}"
      class:bg-primary={active} class:text-primary-foreground={active} class:border-primary={active}
      class:bg-control={!active} class:shadow-control={!active} class:text-foreground={!active} class:border-transparent={!active}
    >
      {#if item.Icon}
        <item.Icon class="size-3.5 shrink-0" aria-hidden="true" />
      {/if}
      {item.label()}
      {#if !compact && showCounts && item.count !== undefined}
        <span class="tabular-nums">({item.count})</span>
      {/if}
    </button>
  {/each}
</div>
