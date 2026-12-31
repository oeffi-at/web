<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  AcuteDisruptionsPanel.svelte — der hervorgehobene Block für akute
  Störungen (Startseite „Variante C“, auch Haltestellen- und Linienseite):
  eine hellrote Fläche mit dem Kopf „N Störungen“ und rotem Punkt, rechts die
  Zähler je Verkehrsmittel. Darin weiße Karten ohne farbigen Rand; die
  Linienfarbe steht nur in den Badges. Ab `lg` drei Spalten.

  Bewusst ohne Warndreieck und ohne Alarmrahmen: hervorgehoben, nicht laut.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { Disruption } from '#lib/types/index.js'
  import type { ModeBucket } from '#lib/lineModes.js'
  import { countByModeBucket } from '#lib/modeCounts.js'
  import { t } from '#lib/i18n/index.js'
  import { hasTextUpdate } from '#lib/disruptionEntries.js'
  import { stationLabel } from '#lib/stationLabel.js'
  import { formatRelative } from '#lib/i18n/datetime.js'
  import DisruptionListItem from './DisruptionListItem.svelte'
  import ModeCountPills from './ModeCountPills.svelte'

  interface Props {
    items: Disruption[]
    /** Linien, die die Seite ohnehin nennt (Linienseite). */
    hideLines?: readonly string[]
    /** Linie → Verkehrsmittel; ohne Zuordnung entfallen die Zähler. */
    lineModeByName?: ReadonlyMap<string, ModeBucket>
    /** Überschrift statt „N Störungen“. */
    title?: string
    /** Höchstens so viele Karten, danach „Alle anzeigen“. */
    preview?: number
    /** Zusatzzeile je Karte, z. B. eine Zusatzangabe zur Meldung. */
    extra?: Snippet<[Disruption]>
    /** Ersetzt die Standardkarte, z. B. für eingeklappte zugehörige Meldungen. */
    item?: Snippet<[Disruption]>
    /** Einträge, die `item` rendert (Standard: `items`). */
    entries?: Disruption[]
    /** Anzahl im Kopf, falls sie von `items` abweicht (ein Vorfall zählt einmal, oeffi-api ADR-0047). */
    count?: number
    /** Grundlage der Zähler je Verkehrsmittel, wenn sie nicht jede Meldung zählen sollen (Startseite: ein Eintrag je Gruppe). */
    modeCountItems?: ReadonlyArray<{ impacts: ReadonlyArray<{ line: string | null }> }>
    /** Karten immer untereinander, auch ab `lg` (schmale Spalte, z. B. Haltestellenseite). */
    stacked?: boolean
  }
  let { items, hideLines = [], lineModeByName, title, preview, extra, item, entries, stacked = false, count, modeCountItems }: Props = $props()

  let expanded = $state(false)
  const all = $derived(entries ?? items)
  const shown = $derived(preview && !expanded ? all.slice(0, preview) : all)
  const counts = $derived(lineModeByName ? countByModeBucket(modeCountItems ?? items, lineModeByName) : [])
  const heading = $derived(
    title ?? ((count ?? items.length) === 1 ? t('home.acuteCountOne', { count: 1 }) : t('home.acuteCount', { count: count ?? items.length })),
  )
</script>

<section
  class="rounded-2xl border border-destructive/20 bg-destructive/5 dark:bg-destructive/10 p-2.5 sm:p-3"
  aria-label={heading}
  data-testid="acute-panel"
>
  <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-1 pb-2.5 pt-0.5">
    <h2 class="flex items-center gap-2 m-0 text-base font-semibold text-destructive">
      <span class="relative flex size-2.5" aria-hidden="true">
        <span class="absolute inset-0 rounded-full bg-destructive/30 scale-150"></span>
        <span class="relative size-2.5 rounded-full bg-destructive"></span>
      </span>
      {heading}
    </h2>
    <div class="ml-auto"><ModeCountPills {counts} /></div>
  </div>

  <div class="grid gap-2 {stacked ? '' : 'lg:grid-cols-3'}">
    {#each shown as d (d.id)}
      <div class="flex flex-col gap-1 min-w-0">
        {#if item}
          {@render item(d)}
        {:else}
          <DisruptionListItem {d} {hideLines} withDescription stationLabel={stationLabel(d)} updated={hasTextUpdate(d)} variant="acute">
            {#snippet meta()}
              {@const when = hasTextUpdate(d) ? d.description_changed_at : d.start_time}
              {#if when}{formatRelative(when)}{/if}
            {/snippet}
          </DisruptionListItem>
        {/if}
        {#if extra}
          {@render extra(d)}
        {/if}
      </div>
    {/each}
  </div>

  {#if shown.length < all.length}
    <div class="flex justify-center pt-1.5">
      <button
        type="button"
        onclick={() => (expanded = true)}
        class="min-h-11 inline-flex items-center px-3 text-sm font-medium text-link bg-transparent border-none cursor-pointer font-[inherit]
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >{t('home.showAllCount', { count: all.length })}</button>
    </div>
  {/if}
</section>
