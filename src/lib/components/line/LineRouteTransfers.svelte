<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Umsteigelinien-Reihe einer Haltestelle — eigene Komponente statt Inline-
  Markup in LineRouteStop.svelte, damit PR3s Desktop-Diagramm dieselbe Zeile
  ohne Duplikation wiederverwenden kann (Umsetzungsplan, Abschnitt 9).
-->
<script lang="ts">
  import LineBadge from '#lib/components/LineBadge.svelte'
  import { t } from '#lib/i18n/index.js'
  import { classifyMonitorLineName, isNightLine } from '#lib/lineModes.js'
  import { sortLinesByType } from '#lib/lineOrder.js'

  const MAX_VISIBLE = 3

  interface Props {
    transfers: string[]
    /** Zentriert die Badges — für das Desktop-Diagramm (Abschnitt 10), wo jede Station eine eigene, zentrierte Spalte ist. */
    centered?: boolean
  }

  let { transfers, centered = false }: Props = $props()

  // Maximal 3 sichtbar, Rest als "+N" — an
  // Knoten mit vielen Umsteigelinien wuchs die Zeile sonst nur per
  // flex-wrap über mehrere Reihen, ohne echte Begrenzung.
  let expanded = $state(false)
  // Typ-Reihenfolge (U-Bahn, Bahn, Tram, Bus), Nachtlinien am Ende — wie in der Karte.
  const ordered = $derived(sortLinesByType(transfers, classifyMonitorLineName, isNightLine))
  const visible = $derived(expanded ? ordered : ordered.slice(0, MAX_VISIBLE))
  const hiddenCount = $derived(ordered.length - MAX_VISIBLE)
</script>

{#if transfers.length > 0}
  <div
    class="flex flex-wrap items-center gap-1 {centered ? 'justify-center' : ''}"
    aria-label={t('line.transfersLabel')}
  >
    {#each visible as transfer (transfer)}
      <LineBadge line={transfer} size="sm" />
    {/each}
    {#if !expanded && hiddenCount > 0}
      <button
        type="button"
        onclick={() => (expanded = true)}
        aria-label={t('line.transfersShowMore', { count: hiddenCount })}
        class="relative after:absolute after:-inset-3.5 text-xs font-medium text-muted-foreground hover:text-foreground rounded px-1
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >+{hiddenCount}</button>
    {/if}
  </div>
{/if}
