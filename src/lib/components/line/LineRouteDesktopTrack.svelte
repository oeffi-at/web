<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Desktop-Schema für eine Richtung/Variante (PR5.1-Hardening): ein echter Netzplan statt einer Liste. Primäre
  visuelle Referenz ist die Inspirationsgrafik (Vienna-öffi-Stil): eine
  durchgehende Linienachse, Stationspunkte darauf, gekippte Namen darüber,
  kompakte Umsteiger darunter. Kein "alles in den Viewport quetschen" —
  jede Station bekommt einen festen Slot (SLOT_WIDTH), lange Linien scrollen
  echt horizontal.

  Die Achse ist EIN durchgehendes Element über die volle Breite (nicht aus
  einzelnen Pro-Station-Segmenten zusammengesetzt) — eine betroffene Station
  kann die Linie so nie optisch auftrennen. Ein Störungs-Overlay-Segment
  wird nur zwischen zwei tatsächlich unmittelbar benachbarten, beide
  betroffenen Stationen zusätzlich obendrauf gezeichnet (Abschnitt 6: kein
  erfundener Zwischenabschnitt) — die grüne Basislinie bleibt darunter immer
  durchgehend sichtbar.

  Abfahrten: die Station selbst ist die Interaktionsfläche (kein
  permanenter "Show departures"-Text mehr), ein Klick öffnet ein einzelnes,
  fest verankertes Panel unterhalb des GESAMTEN Linienplans (state lebt im
  Elternteil +page.svelte, damit nie mehr als eins gleichzeitig offen ist).
-->
<script lang="ts">
  import type { MonitorLineRouteStop } from '#lib/types/index.js'
  import LineRouteTransfers from './LineRouteTransfers.svelte'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    stops: MonitorLineRouteStop[]
    lineColor: string
    affectedStationIds: Set<number>
    selectedStopId: number | null
    onSelectStop: (stop: MonitorLineRouteStop) => void
    /**
     * True line-terminus station_ids, independent of array position.
     * Defaults to the positional first/last of `stops` when omitted — only
     * correct when `stops` is the full, unwindowed route. LineRouteDiagram.svelte
     * always passes this explicitly (computed from the full variant, before
     * any focus-window slicing) so a windowed view on the disruption page
     * never implies a fake line end at the edge of the visible window.
     */
    terminusStationIds?: Set<number>
    /** siehe LineRouteStop.svelte — auf der
        Störungsdetailseite sind Umsteigebadges Rauschen. */
    showTransfers?: boolean
    /** das Inzident-Diagramm
        auf der Störungsdetailseite zeigt typischerweise nur einen
        Fokusausschnitt weniger Stops und darf dafür kompakter sein als der
        volle Linienplan auf /linie/[slug] (Default 120px). */
    slotWidth?: number
  }

  let {
    stops,
    lineColor,
    affectedStationIds,
    selectedStopId,
    onSelectStop,
    terminusStationIds,
    showTransfers = true,
    slotWidth = 120,
  }: Props = $props()

  const TRACK_Y = 96
  // Ohne Umsteiger-Zeile braucht der Container darunter weniger Höhe (die
  // Station selbst braucht keinen Platz für eine zweite Zeile).
  const CONTAINER_HEIGHT = $derived(showTransfers ? 220 : 170)

  const trackWidth = $derived(stops.length * slotWidth)

  function slotX(i: number): number {
    return i * slotWidth + slotWidth / 2
  }

  // Nur zwischen zwei tatsächlich unmittelbar benachbarten, beide
  // betroffenen Stationen — nie über eine Lücke hinweg (kein erfundenes
  // "dazwischen betroffen").
  const disruptedSegments = $derived.by(() => {
    const segments: Array<{ x1: number; x2: number }> = []
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i]
      const b = stops[i + 1]
      if (a && b && affectedStationIds.has(a.station_id) && affectedStationIds.has(b.station_id)) {
        segments.push({ x1: slotX(i), x2: slotX(i + 1) })
      }
    }
    return segments
  })
</script>

<!-- Dezente Fade-Indikation an den Rändern, damit sichtbar bleibt, dass
     mehr Inhalt per Scroll erreichbar ist (auch wenn gerade nichts
     abgeschnitten ist — harmlos, kein bedingtes Layout nötig). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -- WAI-ARIA "scrollable region"-Muster: ein sonst nicht fokussierbarer Container braucht tabindex="0", damit er per Tastatur scrollbar ist. -->
<div
  class="relative overflow-x-auto overflow-y-visible -mx-1 px-1
         [mask-image:linear-gradient(to_right,transparent,black_12px,black_calc(100%-12px),transparent)]
         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-lg"
  tabindex="0"
  role="group"
  aria-label={t('line.diagramScrollRegion')}
>
  <div class="relative" style="width: {trackWidth}px; height: {CONTAINER_HEIGHT}px;">
    <!-- Durchgehende Basislinie -->
    <div
      class="absolute h-1 rounded-full left-0 right-0"
      style="top: {TRACK_Y}px; background-color: {lineColor};"
    ></div>

    {#each disruptedSegments as seg (seg.x1)}
      <div
        class="absolute h-1 rounded-full bg-destructive"
        style="top: {TRACK_Y}px; left: {seg.x1}px; width: {seg.x2 - seg.x1}px;"
      ></div>
    {/each}

    {#each stops as stop, i (stop.station_id + '-' + stop.order)}
      {@const x = slotX(i)}
      {@const isTerminus = terminusStationIds
        ? terminusStationIds.has(stop.station_id)
        : i === 0 || i === stops.length - 1}
      {@const affected = affectedStationIds.has(stop.station_id)}
      {@const selected = selectedStopId === stop.station_id}
      <!-- Gekippter Stationsname: ein 0×0-Anker-Wrapper sitzt exakt am
           Punkt (left/top ohne eigene Ausdehnung), das rotierte Label
           selbst hat transform-origin 0 0 — identisch mit dem Anker, keine
           durch die Textbox-Höhe verschobene Drehachse mehr (das war die
           eigentliche Ursache abgeschnitten wirkender Namen zuvor). Text
           wächst von dort verlässlich nach oben rechts, unabhängig von der
           Namenslänge. -->
      <div class="absolute" style="left: {x}px; top: {TRACK_Y - 4}px;">
        <div
          class="absolute text-xs whitespace-nowrap {isTerminus ? 'font-semibold' : 'font-medium'} {affected ? 'text-destructive' : 'text-foreground'}"
          style="left: 0; top: -10px; transform-origin: 0 0; transform: rotate(-45deg);"
        >
          {stop.name}
          {#if affected}<span class="sr-only"> ({t('line.stationAffected')})</span>{/if}
        </div>
      </div>

      <!-- Stationspunkt = Interaktionsfläche (Klick öffnet das Detailpanel unten).
           Betroffene Station: deutlich größerer Kreis + "!"-Glyph statt nur
           eines Rings auf normal großem Punkt (Concept-Grafik, PR5.1-Nachtrag). -->
      <button
        type="button"
        onclick={() => onSelectStop(stop)}
        aria-expanded={selected}
        aria-label={`${stop.name}${affected ? ' — ' + t('line.stationAffected') : ''}`}
        class="absolute rounded-full border-2 border-background transition-transform
               flex items-center justify-center
               hover:scale-110 focus-visible:scale-110
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
               {affected ? 'size-5' : isTerminus ? 'size-3.5' : 'size-2.5'}
               {selected ? 'ring-2 ring-ring ring-offset-1 ring-offset-background' : ''}"
        style="left: {x}px; top: {TRACK_Y + 2}px; transform: translate(-50%, -50%); background-color: {affected ? 'var(--destructive)' : lineColor};"
      >
        {#if affected}
          <span class="text-white font-bold text-[10px] leading-none select-none" aria-hidden="true">!</span>
        {/if}
      </button>

      <!-- Umsteiger — nie wichtiger als Linie/Name/Punkt, deshalb klein und
           passiv (kein onclick), darf bei Bedarf umbrechen. Weggelassen auf
           der Störungsdetailseite (showTransfers=false, Phase 5) — dort
           reines Rauschen gegenüber der eigentlichen Kernfrage. -->
      {#if showTransfers}
        <div
          class="absolute"
          style="left: {x}px; top: {TRACK_Y + 10}px; width: {slotWidth - 12}px; transform: translateX(-50%);"
        >
          <LineRouteTransfers transfers={stop.transfers} centered />
        </div>
      {/if}
    {/each}
  </div>
</div>
