<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import BoardOeffi from './BoardOeffi.svelte'
  import BoardModern from './BoardModern.svelte'
  import BoardTram from './BoardTram.svelte'
  import BoardUBahn from './BoardUBahn.svelte'
  import BoardMix from './BoardMix.svelte'
  import BoardEpaper from './BoardEpaper.svelte'
  import BoardBahnhof from './BoardBahnhof.svelte'
  import BoardFlughafen from './BoardFlughafen.svelte'
  import type { BoardProps } from './board'
  import type { EmbedStyle, EmbedUbahnVariant } from '#lib/embed/options.js'

  let { style, ubahn, ...board }: BoardProps & { style: EmbedStyle; ubahn: EmbedUbahnVariant } = $props()
</script>

{#if style === 'tram'}
  <BoardTram {...board} />
{:else if style === 'led' || style === 'segment'}
  <BoardUBahn variant={style} {...board} />
{:else if style === 'mix'}
  <BoardMix {ubahn} {...board} />
{:else if style === 'modern'}
  <BoardModern {...board} />
{:else if style === 'bahnhof'}
  <BoardBahnhof {...board} />
{:else if style === 'flughafen'}
  <BoardFlughafen {...board} />
{:else if style === 'epaper'}
  <BoardEpaper {...board} />
{:else}
  <BoardOeffi {...board} />
{/if}
