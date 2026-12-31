<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import type { Snippet } from 'svelte'

  /**
   * Sichtbarer Seitenkopf (Kicker + fette H1), ersetzt den bisherigen
   * `sr-only`-h1-Ansatz — Redesign V2 will einen klaren, sichtbaren
   * Seitentitel statt einer rein semantischen Überschrift ohne visuelles
   * Gewicht. Wiederverwendet auf Startseite ("Aktuelle Lage") und Archiv
   * ("Archiv").
   */
  interface Props {
    /** optional — das Archiv zeigt
        keinen, die Startseite dagegen schon. */
    eyebrow?: string
    /** Statt `eyebrow`: eigener Inhalt über der H1, z. B. „● Live · Stand 22:39“. */
    kicker?: Snippet
    heading: string
    subline?: Snippet
  }

  let { eyebrow, kicker, heading, subline }: Props = $props()
</script>

<div class="pt-2 pb-3">
  {#if kicker}
    <div class="mb-1 text-xs text-muted-foreground">{@render kicker()}</div>
  {/if}
  {#if eyebrow}
    <p class="eyebrow">{eyebrow}</p>
  {/if}
  <h1 class="page-title">{heading}</h1>
  {#if subline}
    <div class="mt-1 text-sm text-muted-foreground">
      {@render subline()}
    </div>
  {/if}
</div>
