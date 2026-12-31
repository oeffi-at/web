<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Eine Haltestellenzeile im mobilen Linienverlauf (vertikale Timeline).
  Desktop hat seit PR5.1 ein eigenes Component (LineRouteDesktopTrack.svelte
  — ein echter horizontaler Netzplan statt einer Liste); dieses Component
  ist seither reines Mobile-Markup, kein `lg:`-Zweig mehr nötig.

  "Abfahrten anzeigen" klappt ein LineRouteStopDepartures-Panel auf (PR4)
  statt sofort zu navigieren — der Live-Abfahrten-Fetch passiert dort erst
  beim Aufklappen, nicht beim Laden dieser Seite (kein N+1 gegen Wiener
  Linien' rate-limitierte Live-API). Die ganze Zeile ist der Tap-Ziel-Button
  fürs Aufklappen (PR5.1 §3: "weniger Wiederholung von Show departures" —
  ein Chevron statt wiederholtem Text an jeder von bis zu 40 Stationen).

  Die Verbindungslinie ist pro Station ein eigenes Halbsegment-Paar
  (`before`/`after`), nicht mehr eine durchgehende Eltern-Border: sie muss
  die echte Linienfarbe tragen (PR5.1: "Achse und Punkte bilden eine
  Einheit"), und eine betroffene Station (oeffi-api ADR-0027) färbt so ihre
  eigenen beiden Achsenhälften destructive — zwei benachbarte betroffene
  Stationen ergeben dadurch ein durchgehend rotes Segment dazwischen, ohne
  dass hier etwas über die tatsächlich gemeldeten Stationen hinaus
  angenommen wird.
-->
<script lang="ts">
  import type { MonitorLineRouteStop } from '#lib/types/index.js'
  import LineRouteTransfers from './LineRouteTransfers.svelte'
  import LineRouteStopDepartures from './LineRouteStopDepartures.svelte'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    stop: MonitorLineRouteStop
    lineColor: string
    affected: boolean
    /** auf der Störungsdetailseite sind Umsteigebadges
        Rauschen (das Kernelement dort ist "wo/wie betrifft mich das",
        nicht der volle Umstiegskontext) — /linie/[slug] lässt dies weg
        (Default true, unverändertes Verhalten). */
    showTransfers?: boolean
  }

  let { stop, lineColor, affected, showTransfers = true }: Props = $props()

  let expanded = $state(false)

  const segmentColor = $derived(affected ? 'var(--destructive)' : lineColor)
</script>

<li
  class="relative pb-5 last:pb-0
         before:content-[''] before:absolute before:left-[-21px] before:top-0 before:h-3.5 before:w-0.5 before:bg-[var(--seg-color)] first:before:hidden
         after:content-[''] after:absolute after:left-[-21px] after:top-3.5 after:bottom-0 after:w-0.5 after:bg-[var(--seg-color)] last:after:hidden"
  style:--seg-color={segmentColor}
>
  <!-- Betroffene Station: deutlich größerer Kreis + "!"-Glyph statt nur
       eines Rings auf normal großem Punkt (Concept-Grafik, PR5.1-Nachtrag) —
       Verschiebung um die halbe Größendifferenz hält den Kreismittelpunkt
       exakt auf der Timeline-Achse, unabhängig von der Kreisgröße. -->
  <span
    class="absolute rounded-full border-2 border-background flex items-center justify-center
           {affected ? '-left-[30px] top-0 size-5' : '-left-[26px] top-1 size-3'}"
    style:background-color={affected ? 'var(--destructive)' : lineColor}
    aria-hidden="true"
  >
    {#if affected}<span class="text-white font-bold text-[10px] leading-none">!</span>{/if}
  </span>
  <button
    type="button"
    aria-expanded={expanded}
    onclick={() => (expanded = !expanded)}
    class="relative after:absolute after:inset-x-0 after:-inset-y-2 flex items-center gap-1.5 text-left -m-1 p-1 rounded w-full
           focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
  >
    <span class="font-medium leading-snug min-w-0 flex-1">
      {stop.name}
      {#if affected}<span class="sr-only"> ({t('line.stationAffected')})</span>{/if}
    </span>
    <ChevronDown
      class="size-4 shrink-0 text-muted-foreground transition-transform {expanded ? 'rotate-180' : ''}"
      aria-hidden="true"
    />
  </button>

  {#if showTransfers}
    <!-- Außerhalb des Stations-Buttons: LineRouteTransfers kann für "+N"
         selbst einen Button rendern; interaktive Elemente dürfen nicht
         ineinander verschachtelt sein. -->
    <div class="mt-1">
      <LineRouteTransfers transfers={stop.transfers} />
    </div>
  {/if}

  {#if expanded}
    <div class="mt-1">
      <LineRouteStopDepartures {stop} />
    </div>
  {/if}
</li>
