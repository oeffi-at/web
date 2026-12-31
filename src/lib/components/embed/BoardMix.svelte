<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  BoardMix.svelte — Einbett-Stil „mix": Haltestellen mit U-Bahn und Bim/Bus,
  so wie man sie vor Ort sieht — oben die U-Bahn-Bahnsteiganzeiger (nur
  U-Bahn-Linien), darunter der Bim-Haltestellenanzeiger (Bim und Bus),
  gemeinsames Haltestellenschild darunter. Die echten Anzeiger mischen die
  Linientypen nie, deshalb teilt diese Ansicht sie auf.
-->
<script lang="ts">
  import BoardUBahn from './BoardUBahn.svelte'
  import BoardTram from './BoardTram.svelte'
  import StopPlate from './StopPlate.svelte'
  import DataStatus from './DataStatus.svelte'
  import EmbedAttribution from './EmbedAttribution.svelte'
  import type { BoardProps } from './board'
  import type { EmbedUbahnVariant } from '#lib/embed/options.js'
  import { lineGroup } from '#lib/embed/lineRules.js'
  import { classifyMonitorLineName } from '#lib/lineModes.js'
  import { t } from '#lib/i18n/index.js'

  let { ubahn, ...board }: BoardProps & { ubahn: EmbedUbahnVariant } = $props()

  const isUbahn = (line: string) => lineGroup(classifyMonitorLineName(line)) === 'ubahn'

  const ubahnRows = $derived(board.rows.filter((r) => r.lines.some(isUbahn)))
  const surfaceRows = $derived(board.rows.filter((r) => !r.lines.some(isUbahn)))
  /** Störungshinweise für den Bim-Anzeiger: nur Bim/Bus oder ohne Linienbezug. */
  const surfaceTicker = $derived(board.ticker.filter((a) => a.lines.length === 0 || a.lines.some((l) => !isUbahn(l))))
</script>

<div class="mix" class:auto={board.autoHeight} class:dark={board.dark}>
  {#if board.message || ubahnRows.length > 0}
    <BoardUBahn variant={ubahn} bare {...board} rows={ubahnRows} />
  {/if}
  {#if !board.message && surfaceRows.length > 0}
    <BoardTram bare {...board} rows={surfaceRows} ticker={surfaceTicker} />
  {/if}
  <StopPlate name={board.title} sign={surfaceRows.length > 0 ? 'h' : ubahnRows.length > 0 ? 'u' : null} dark={board.dark} />
  <p class="credit">
    <a href={board.homeHref} target="_blank" rel="noopener">öffi.at</a>
        {#if board.updatedAt || board.refreshFailed}· <DataStatus updatedAt={board.updatedAt} failed={board.refreshFailed} dark={board.dark} />{/if}
        · <EmbedAttribution licenseHref={board.licenseHref} extra={board.extraAttribution} />
  </p>
</div>

<style>
  .mix {
    height: 100vh;
    box-sizing: border-box;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px;
    background: linear-gradient(#e9ebec, #d3d7da);
  }
  .mix.auto {
    height: auto;
  }
  .mix.dark {
    background: linear-gradient(#1c2023, #121517);
  }
  .credit {
    margin: 0;
    font: 500 10px/1.2 system-ui, sans-serif;
    color: #4f5559;
    /* Umbrechen statt abschneiden: öffi-Link und Quellenvermerk sind Pflicht (siehe /lizenzen). */
  }
  .dark .credit {
    color: #9aa3a9;
  }
  .credit a {
    color: inherit;
    font-weight: 700;
    text-decoration: none;
  }
</style>
