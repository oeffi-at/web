<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Weißes Haltestellenschild unter dem Anzeiger (Haltestellenname in dunkler
  Grotesk), optional mit dem österreichischen Haltestellenzeichen (grünes H
  auf gelbem Kreis) oder einem U-Bahn-Würfel. Bewusst kein Link — der
  einzige Link zu öffi.at steht in der Fußzeile.
-->
<script lang="ts">
  interface Props {
    name: string
    sign?: 'h' | 'u' | null
    /** Dunkle Umgebung: Schild leicht abgedunkelt, damit es nicht blendet. */
    dark?: boolean
  }
  let { name, sign = null, dark = false }: Props = $props()
</script>

<div class="plate-row">
  <div class="plate" class:dark>{name}</div>
  {#if sign === 'h'}
    <span class="h-sign" aria-hidden="true">H</span>
  {:else if sign === 'u'}
    <span class="u-sign" aria-hidden="true">U</span>
  {/if}
</div>

<style>
  .plate-row {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  .plate {
    flex: 1;
    min-width: 0;
    padding: 4px 12px;
    background: #fbfbfa;
    border-radius: 3px;
    box-shadow: 0 1px 0 rgba(0, 0, 0, 0.15), inset 0 -1px 0 rgba(0, 0, 0, 0.06);
    color: #3d3d3b;
    font: 700 clamp(15px, 4.2vw, 26px) / 1.25 'Inter Variable', Inter, system-ui, sans-serif;
    letter-spacing: -0.005em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .plate.dark {
    background: #d9dbda;
    color: #2b2b2a;
  }
  .h-sign,
  .u-sign {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: clamp(28px, 6.4vw, 40px);
    height: clamp(28px, 6.4vw, 40px);
    font: 800 clamp(17px, 4vw, 25px) / 1 'Inter Variable', Inter, system-ui, sans-serif;
  }
  .h-sign {
    border-radius: 50%;
    background: #ffe600;
    border: clamp(3px, 0.7vw, 4px) solid #009640;
    color: #009640;
    box-sizing: border-box;
  }
  .u-sign {
    border-radius: 4px;
    background: #0a5aa8;
    color: #fff;
  }
</style>
