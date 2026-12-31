<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  SectionHeader.svelte — Gruppen-Header: Icon + Label + Zähler links,
  optionaler Slot rechts (z. B. "Alle anzeigen", Mockup 6/7). Ersetzt das
  bisher auf der Startseite inline gehaltene Markup; wird künftig auch für
  die Gruppenköpfe im Abfahrtsmonitor (Mockup 3) und in der
  Karten-Ergebnisliste (Mockup 6) verwendet.
-->
<script lang="ts">
  import type { Component, Snippet } from 'svelte'

  interface Props {
    label: string
    count?: number
    /** Freier Zusatz hinter der Zahl, z. B. „16 Ereignisse“ (ab `sm` sichtbar). */
    detail?: string
    Icon?: Component
    /** Sticky direkt unter einer angehefteten Filterleiste — `stickyTop`
        muss deren Höhe als Tailwind-Klasse ("top-11") widerspiegeln. */
    sticky?: boolean
    stickyTop?: string
    action?: Snippet
  }
  let { label, count, detail, Icon, sticky = false, stickyTop = 'top-0', action }: Props = $props()
</script>

<div
  class="section-label flex items-center gap-1.5 min-h-11 pt-1 px-1 bg-background
         {sticky ? `sticky ${stickyTop} z-20` : ''}"
>
  {#if Icon}
    <Icon class="size-3.5 shrink-0" aria-hidden="true" />
  {/if}
  <span class="truncate">{label}</span>
  {#if count !== undefined}
    <span class="font-medium text-muted-foreground normal-case tracking-normal">· {count}</span>
  {/if}
  {#if detail}
    <!-- Erst ab `sm`: auf dem Handy verdrängte der Zusatz Label und Aktion. -->
    <span class="hidden sm:inline font-medium text-muted-foreground normal-case tracking-normal truncate">· {detail}</span>
  {/if}
  {#if action}
    <span class="ml-auto normal-case tracking-normal font-medium">
      {@render action()}
    </span>
  {/if}
</div>
