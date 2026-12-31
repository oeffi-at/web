<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Stationsschild der Wiener U-Bahn unter dem Bahnsteiganzeiger: schwarzer
  Streifen mit den Linienkennungen, darunter das Band in der Linienfarbe
  mit dem Stationsnamen in weißer Grotesk. Halten mehrere Linien, gibt die
  erste die Farbe vor.
-->
<script lang="ts">
  import { lineColor, lineTextColor } from '#lib/lineColor.js'

  interface Props {
    name: string
    /** U-Bahn-Linien der Station, z. B. ["U1", "U4"]. */
    lines: string[]
    dark?: boolean
  }
  let { name, lines, dark = false }: Props = $props()

  const band = $derived(lines.length > 0 ? lineColor(lines[0]) : '#0a5aa8')
</script>

<div class="station" class:dark style:--band={band}>
  {#if lines.length > 0}
    <div class="strip" aria-hidden="true">
      {#each lines as line (line)}
        <span class="tag" style:background={lineColor(line)} style:color={lineTextColor(line)}>{line}</span>
      {/each}
    </div>
  {/if}
  <div class="name">{name}</div>
</div>

<style>
  .station {
    flex-shrink: 0;
    min-width: 0;
    overflow: hidden;
    border-radius: 2px;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
  }
  .strip {
    display: flex;
    justify-content: flex-end;
    gap: 3px;
    padding: 3px 6px;
    background: #111;
  }
  .tag {
    padding: 1px 4px;
    color: #fff;
    font: 800 clamp(9px, 2vw, 12px) / 1.1 'Inter Variable', Inter, system-ui, sans-serif;
  }
  .name {
    padding: clamp(3px, 0.8vw, 6px) 12px;
    background: var(--band);
    color: #fff;
    font: 700 clamp(17px, 4.6vw, 30px) / 1.15 'Inter Variable', Inter, system-ui, sans-serif;
    letter-spacing: -0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Dunkle Umgebung: Band minimal zurücknehmen, damit es nicht blendet. */
  .dark .name {
    filter: brightness(0.92);
  }
</style>
