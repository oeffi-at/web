<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  FilterBar.svelte — die wiederkehrende Filterleiste: Suche + Trefferzahl,
  Primärfilter-Pills (Slot, weil jede Seite ihre eigene Kombination aus
  FilterPills-Reihen braucht), Sekundärfilter-Zeile (Status-Dropdown +
  "Heute"-Zeitraum-Dropdown + "Filter zurücksetzen") und ein "Filter"-Öffner
  mit Auswahl-Badge, der das FilterPanel öffnet.

  Bewusst OHNE Bezirk-/Ursache-/Auswirkung-Dropdowns aus den Mockups — dafür
  gibt es kein Feld in der API (siehe Analyse im Umsetzungsplan). Status und
  Zeitraum sind die einzigen zusätzlichen Dimensionen mit echten Daten
  (Status aus disruptionLifecycle.ts#displayStatus, Zeitraum aus start_time/last_changed_at).

  Von Aktuell, Karte UND Archiv verwendet. Aktuell/Karte übergeben
  `showSecondaryFilters={false}` (Redesign): Status/Zeitraum ziehen dort ins
  neue FilterPanel um, nur der Öffner bleibt. Archiv behält den Default
  (Status/Zeitraum weiterhin direkt sichtbar, eigener Filter-Dialog für den
  Rest) — siehe `showSecondaryFilters`-Doku unten.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import Search from '@lucide/svelte/icons/search'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal'
  import { Input } from '#lib/components/ui/input/index.js'
  import { Label } from '#lib/components/ui/label/index.js'
  import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js'
  import { appState, toggleStatus, setDatePreset, type StatusFilter, type DatePreset } from '#lib/stores/app.svelte.js'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    /** Blendet die Suchzeile ganz aus (Karte hat kein Suchfeld, Mockup 6). */
    showSearch?: boolean
    search?: string
    searchId?: string
    searchPlaceholder?: string
    resultLabel?: string
    primary: Snippet
    onOpenMore: () => void
    moreCount: number
    onReset: () => void
    /** Zeigt den Status-Dropdown nur, wenn die Seite überhaupt gemischte
        Status hat (z. B. das Archiv zeigt ausschließlich beendete Meldungen
        — dort wäre der Dropdown bedeutungslos). */
    showStatus?: boolean
    /** Blendet Status-/Zeitraum-Dropdown und den inline "Filter
        zurücksetzen"-Link aus (Redesign, Mockup 1/6): Aktuell und Karte
        führen diese beiden Dimensionen jetzt im neuen FilterPanel, nicht
        mehr zusätzlich hier — sonst zwei Bedienstellen für denselben
        appState. Archiv behält den bisherigen Default (true): dort werden
        Zeitraum/Status weiterhin direkt oberhalb der Liste
        gezeigt (Mockup 3), nicht im Panel versteckt. */
    showSecondaryFilters?: boolean
    /** Übernimmt die Zeitraum-Auswahl, wenn die Seite eigenen Zustand daran
        hängt (Archiv: lokaler Kalenderzeitraum + Neuladen). Ohne: setDatePreset. */
    onDatePresetChange?: (preset: DatePreset | null) => void
    /** Angebotene Presets; das Archiv lässt sie bei "Geplant" weg
        (archiveQuery.ts#offersPastPresets). */
    datePresetOptions?: readonly DatePreset[]
    /** Beschriftung eines eigenen Zeitraums ohne Preset (Archiv-Kalender:
        "01.10.2026 – 15.10.2026") — sonst stünde dort nur "Zeitraum" wie bei
        "Alle". */
    customDateLabel?: string
  }
  let {
    showSearch = true,
    search = $bindable(''),
    searchId,
    searchPlaceholder,
    resultLabel,
    primary,
    onOpenMore,
    moreCount,
    onReset,
    showStatus = true,
    showSecondaryFilters = true,
    onDatePresetChange = setDatePreset,
    datePresetOptions = ['today', '24h', '7d', '30d'],
    customDateLabel,
  }: Props = $props()

  const STATUS_OPTIONS: { id: StatusFilter; labelKey: string }[] = [
    { id: 'active',  labelKey: 'status.active' },
    { id: 'planned', labelKey: 'status.planned' },
    { id: 'ended',   labelKey: 'status.ended' },
  ]

  // "Heute"-Schnellfilter (Mockup 1) — Presets aus app.svelte.ts, dieselben
  // wie im Archiv-Zeitraum-Filter (Mockup 8), aber ohne "90 Tage"/eigene
  // Kalenderauswahl: für "aktuelle" (laufende) Meldungen ist ein kompaktes
  // Kurzfrist-Set naheliegender als der lange Archiv-Zeitraum.
  const DATE_PRESET_OPTIONS = $derived(
    datePresetOptions.map((id) => ({ id, labelKey: DATE_PRESET_LABEL_KEYS[id] ?? 'filter.dateRange' })),
  )
  const NO_DATE_PRESET = 'none'
  function onDatePresetSelect(value: string) {
    onDatePresetChange(value === NO_DATE_PRESET ? null : (value as DatePreset))
  }

  // moreCount (= filterCount(), siehe app.svelte.ts) deckt bereits alle
  // versteckten Dimensionen ab (Linien/Kategorie/Status/Zeitraum) — "Filter
  // zurücksetzen" soll also immer dann erscheinen, wenn irgendeine davon
  // aktiv ist, nicht nur der hier sichtbare Status-Dropdown.
  const hasSecondaryFilters = $derived(moreCount > 0)

  // die Dropdown-Trigger nennen jetzt den aktuell
  // gewählten Wert statt nur des generischen Labels (
  // "Alle Status ▾", "Zeitraum: Letzte 30 Tage ▾") — vorher zeigten beide
  // Buttons nur "Status (N)"/"Zeitraum" ohne erkennbaren Inhalt.
  const statusButtonLabel = $derived(
    appState.selectedStatus.size === 0
      ? t('filter.statusAll')
      : STATUS_OPTIONS.filter((o) => appState.selectedStatus.has(o.id)).map((o) => t(o.labelKey)).join(', '),
  )
  // Eigene, vollständige Label-Zuordnung statt nur der vier hier als
  // Schnellauswahl angebotenen Presets (today/24h/7d/30d) — das Archiv bietet
  // in seinem eigenen Filter-Dialog zusätzlich "90 Tage" an; appState.datePreset
  // kann also einen Wert tragen, den DATE_PRESET_OPTIONS gar nicht auflistet.
  // "custom" (eigenhändig im Archiv-Kalender gewählter Zeitraum) hat hier
  // keine griffige Kurzform, FilterBar kennt dessen konkrete Datumswerte
  // nicht (die liegen seitenlokal beim Archiv) — lieber der neutrale
  // Platzhalter als eine erfundene/verkürzte Angabe.
  const DATE_PRESET_LABEL_KEYS: Partial<Record<DatePreset, string>> = {
    today: 'filter.dateToday', '24h': 'filter.date24h', '7d': 'filter.date7d',
    '30d': 'filter.date30d', '90d': 'filter.date90d',
  }
  const dateRangeButtonLabel = $derived.by(() => {
    const labelKey = appState.datePreset ? DATE_PRESET_LABEL_KEYS[appState.datePreset] : undefined
    if (labelKey) return `${t('filter.dateRange')}: ${t(labelKey)}`
    return customDateLabel ? `${t('filter.dateRange')}: ${customDateLabel}` : t('filter.dateRange')
  })
</script>

<div class="space-y-2">

  <!-- Suche + Trefferzahl -->
  {#if showSearch}
    <div class="flex items-center gap-2">
      <Label for={searchId} class="sr-only">{searchPlaceholder}</Label>
      <div class="relative flex-1">
        <Search class="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" aria-hidden="true" />
        <Input id={searchId} bind:value={search} placeholder={searchPlaceholder} class="pl-9 h-10 text-sm" />
      </div>
      <span class="hidden sm:inline text-xs text-muted-foreground shrink-0 whitespace-nowrap">{resultLabel}</span>
    </div>
  {/if}

  <!-- Öffnet das FilterPanel. `iconOnMobile`: unter `sm` nur das Symbol in
       voller Tipphöhe, damit der Knopf neben der Pill-Reihe Platz hat. -->
  {#snippet moreButton(iconOnMobile: boolean)}
    <button
      type="button"
      onclick={onOpenMore}
      aria-label={moreCount > 0 ? `${t('filter.more')} (${moreCount})` : t('filter.more')}
      class="ml-auto rounded-full border text-xs font-medium cursor-pointer
             flex items-center justify-center gap-1.5 transition-colors shrink-0
             focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
             {iconOnMobile ? 'h-11 min-w-11 px-3 sm:h-9 sm:pl-2.5 sm:pr-3' : 'h-11 sm:h-8 pl-2.5 pr-3'}
             {moreCount > 0 ? 'bg-control shadow-control border-primary text-primary' : 'bg-control shadow-control border-transparent text-foreground'}"
    >
      <SlidersHorizontal class="size-4 sm:size-3.5" aria-hidden="true" />
      <span class={iconOnMobile ? 'hidden sm:inline' : ''}>{t('filter.more')}</span>{#if moreCount > 0}<span>({moreCount})</span>{/if}
    </button>
  {/snippet}

  <!-- Primärfilter (Verkehrsmittel/Meldungsart-Pills — von der aufrufenden Seite geliefert) -->
  {#if !showSecondaryFilters}
    <!-- Ohne Sekundärfilter stünde „Weitere Filter“ allein in einer eigenen
         Zeile: er steht deshalb neben den Pills. Unter `sm` scrollt die
         Pill-Reihe waagrecht, der Knopf bleibt am Zeilenende stehen. -->
    <div class="flex items-center gap-2">
      <div class="flex-1 min-w-0">{@render primary()}</div>
      {@render moreButton(true)}
    </div>
  {:else}
  {@render primary()}

  <!-- Sekundärfilter -->
  <div class="flex items-center gap-2 flex-wrap">
    {#if showStatus}
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          {#snippet child({ props })}
            <button
              {...props}
              type="button"
              class="h-11 sm:h-8 px-2.5 rounded-full border text-xs font-medium cursor-pointer
                     flex items-center gap-1 transition-colors
                     focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
                     {appState.selectedStatus.size > 0 ? 'bg-control shadow-control border-primary text-primary' : 'bg-control shadow-control border-transparent text-foreground'}"
            >
              {statusButtonLabel}
              <ChevronDown class="size-3" aria-hidden="true" />
            </button>
          {/snippet}
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="start">
          {#each STATUS_OPTIONS as opt (opt.id)}
            <DropdownMenu.CheckboxItem
              checked={appState.selectedStatus.has(opt.id)}
              onCheckedChange={() => toggleStatus(opt.id)}
            >
              {t(opt.labelKey)}
            </DropdownMenu.CheckboxItem>
          {/each}
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    {/if}

    <DropdownMenu.Root>
      <DropdownMenu.Trigger>
        {#snippet child({ props })}
          <button
            {...props}
            type="button"
            class="h-11 sm:h-8 px-2.5 rounded-full border text-xs font-medium cursor-pointer
                   flex items-center gap-1 transition-colors
                   focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
                   {appState.datePreset ? 'bg-control shadow-control border-primary text-primary' : 'bg-control shadow-control border-transparent text-foreground'}"
          >
            {dateRangeButtonLabel}
            <ChevronDown class="size-3" aria-hidden="true" />
          </button>
        {/snippet}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="start">
        <DropdownMenu.RadioGroup value={appState.datePreset ?? NO_DATE_PRESET} onValueChange={onDatePresetSelect}>
          <DropdownMenu.RadioItem value={NO_DATE_PRESET}>{t('filter.dateRangeReset')}</DropdownMenu.RadioItem>
          {#each DATE_PRESET_OPTIONS as opt (opt.id)}
            <DropdownMenu.RadioItem value={opt.id}>{t(opt.labelKey)}</DropdownMenu.RadioItem>
          {/each}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu.Root>

    {#if hasSecondaryFilters}
      <button
        type="button"
        onclick={onReset}
        class="text-xs text-muted-foreground hover:text-foreground bg-transparent border-none cursor-pointer font-[inherit] min-h-11 sm:min-h-8 px-1"
      >{t('filter.reset')}</button>
    {/if}

    {@render moreButton(false)}
  </div>
  {/if}

</div>
