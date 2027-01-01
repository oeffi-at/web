<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  ActiveFilterChips.svelte.

  Ersetzt die frühere "← Zurück zur Übersicht"-Zeile auf der Startseite
  (Redesign, Ist-Analyse Defekt 2): ein Meldungsart-Filter (Klick auf eine
  NoticeCategoryRow, oder Auswahl im "Weitere Filter"-Drawer) ist ein
  FILTERZUSTAND, keine neue Navigationsebene — es gibt nichts, "zu dem man
  zurückkehrt", nur eine Menge, die sich ändert. Ein `<button>` mit
  Pfeil-Symbol suggerierte fälschlich eine Seiten-Navigation.

  Jeder aktive Filter erscheint als eigener, einzeln entfernbarer Chip
  ("Bauarbeiten ×"). Entfernt der letzte Chip den letzten aktiven Filter,
  kehrt die Seite dadurch von selbst in den ungefilterten Zustand zurück
  (appState.selectedNoticeTypes wird leer, noticeTypeFilterActive in
  +page.svelte damit automatisch false) — kein Extra-Handler nötig.
-->
<script lang="ts">
  import XIcon from '@lucide/svelte/icons/x'

  interface ChipItem {
    /** Eindeutiger Schlüssel, an onRemove zurückgegeben (z. B. der NoticeType). */
    key: string
    label: string
  }

  interface Props {
    items: ChipItem[]
    onRemove: (key: string) => void
  }
  let { items, onRemove }: Props = $props()
</script>

{#if items.length > 0}
  <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label={items.map((i) => i.label).join(', ')}>
    {#each items as item (item.key)}
      <!-- h-9 statt eines künstlich auf 44px aufgeblasenen Chips: dieselbe Höhe wie FilterPills.svelte's Pills, mit denen
           dieser Chip meist in derselben Zeile steht — ein Ausreißer nach
           oben wäre hier optisch inkonsistenter als der etablierte
           App-weite Kompakt-Chip-Maßstab. -->
      <button
        type="button"
        onclick={() => onRemove(item.key)}
        class="inline-flex items-center gap-1 h-9 rounded-full border border-transparent bg-control shadow-control pl-2.5 pr-1.5
               text-xs font-medium text-foreground cursor-pointer font-[inherit]
               hover:bg-muted transition-colors
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {item.label}
        <XIcon class="size-3 text-muted-foreground" aria-hidden="true" />
      </button>
    {/each}
  </div>
{/if}
