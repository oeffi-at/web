<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Eine Zeichenfolge aus Klappmodulen (FlapCell) mit fester Feldzahl. Der
  Text wird auf den Zeichenvorrat abgebildet (#lib/embed/flap.ts). Für
  Bildschirmleser unsichtbar: Die Tafel liefert den Klartext selbst.
-->
<script lang="ts">
  import FlapCell from './FlapCell.svelte'
  import { flapText } from '#lib/embed/flap.js'

  interface Props {
    text: string
    cells: number
    align?: 'left' | 'right'
    class?: string
    /** Spalte des ersten Felds auf der Tafel (0 = links), für den Startversatz von links nach rechts. */
    column?: number
  }
  let { text, cells, align = 'left', class: className = '', column = 0 }: Props = $props()

  const chars = $derived([...flapText(text, cells, align)])
</script>

<span class="flap {className}" aria-hidden="true">
  {#each chars as char, i (i)}<FlapCell {char} column={column + i} />{/each}
</span>

<style>
  .flap {
    display: inline-flex;
    gap: var(--cell-gap, 2px);
    white-space: nowrap;
  }
</style>
