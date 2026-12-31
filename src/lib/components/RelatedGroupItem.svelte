<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  RelatedGroupItem.svelte — ein Listeneintrag mit seinen zugehörigen
  Meldungen (oeffi-api ADR-0040, relatedDisruptions.ts#groupWithRelated).

  Die führende Meldung wird wie jede andere Zeile gerendert (`item`-Snippet
  des Aufrufers, i. d. R. DisruptionListItem). Zugehörige Meldungen — z. B.
  dieselbe Veranstaltung, von den Wiener Linien an mehreren Haltestellen
  unterschiedlich formuliert — stehen eingeklappt darunter statt als
  scheinbar unabhängige Einträge. Nichts wird ausgeblendet: der Knopf zeigt
  die Anzahl, aufgeklappt erscheinen die Meldungen eingerückt mit ihrem
  eigenen Link.

  Der Knopf steht bewusst außerhalb der Zeile: die ganze Zeile ist ein <a>
  (DisruptionListItem), ein <button> darin wäre ungültiges HTML.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import type { Disruption } from '#lib/types/index.js'
  import type { RelatedGroup } from '#lib/relatedDisruptions.js'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    group: RelatedGroup
    /** Zweiter Parameter: beim führenden Eintrag die Linien des ganzen
        Vorfalls (`group.lines`), bei den eingeklappten `undefined`. */
    item: Snippet<[Disruption, string[] | undefined]>
  }
  let { group, item }: Props = $props()

  let expanded = $state(false)
  const count = $derived(group.members.length)
  const panelId = $derived(`related-${group.lead.id}`)
</script>

{@render item(group.lead, count > 0 || group.incidentMembers.length > 0 ? group.lines : undefined)}

{#if count > 0}
  <div class="pl-4">
    <button
      type="button"
      onclick={() => (expanded = !expanded)}
      aria-expanded={expanded}
      aria-controls={panelId}
      class="inline-flex items-center gap-1 min-h-11 sm:min-h-0 text-xs font-medium text-link bg-transparent border-none cursor-pointer
             px-1 py-0.5 font-[inherit]
             focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <ChevronDown class="size-3.5 transition-transform {expanded ? 'rotate-180' : ''}" aria-hidden="true" />
      {expanded
        ? t('disruption.relatedHide')
        : t(count === 1 ? 'disruption.relatedShowOne' : 'disruption.relatedShow', { count })}
    </button>
    <!-- Immer im DOM (nur `hidden`), damit aria-controls stets auf ein
         vorhandenes Element zeigt. -->
    <div id={panelId} hidden={!expanded} class="mt-1 space-y-2 border-l-2 border-border pl-3">
      {#each group.members as member (member.id)}
        {@render item(member, undefined)}
      {/each}
    </div>
  </div>
{/if}
