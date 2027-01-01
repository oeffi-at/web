<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  FilterPanel.svelte — ersetzt FilterSheet.svelte (Redesign, Mockup 2/10).

  Führt die bisher getrennten Filterebenen zusammen: Verkehrsmittel (bisher
  nur als Pills direkt auf der Seite), Status/Zeitraum (bisher Dropdowns in
  FilterBar.svelte) und Linien/Kategorien (bisher die zwei Tabs hier) stehen
  jetzt als eine gestapelte, durchgehend scrollbare Fläche ohne innere Tabs.
  Jede Sektion nutzt exakt dieselbe bestehende Logik/denselben appState wie
  vorher — nur die Präsentation ändert sich (siehe Umsetzungsplan).

  Responsive: auf Mobil (< sm) eine Vollflächen-Bottom-Sheet, ab `sm` ein
  rechtes Panel — dieselbe Schwelle (640px), die im Rest des Projekts als
  einzige verwendet wird (kein zweites, abweichendes Breakpoint-System).
  `side` wechselt dafür wirklich (nicht nur die Breite), weil bits-ui/
  Sheet.Content seine Positionierung über das `data-side`-Attribut steuert —
  eine reine CSS-Überschreibung wäre von der (nicht garantierten) Regel-
  Reihenfolge im generierten Stylesheet abhängig.
-->
<script lang="ts">
  import NoticeTypeIcon from '#lib/components/NoticeTypeIcon.svelte'
  import HelpLink from '#lib/components/HelpLink.svelte'
  import { onMount } from 'svelte'
  import Check from '@lucide/svelte/icons/check'
  import X from '@lucide/svelte/icons/x'
  import Search from '@lucide/svelte/icons/search'
  import * as Sheet from '#lib/components/ui/sheet/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import { Label } from '#lib/components/ui/label/index.js'
  import LineBadge from './LineBadge.svelte'
  import FilterPills from './FilterPills.svelte'
  import { t } from '#lib/i18n/index.js'
  import type { ModeBucket } from '#lib/lineModes.js'
  import type { FilterPillItem } from '#lib/filterPillItems.js'
  import { modeFilterItems } from '#lib/filterPillItems.js'
  import { STATUS_FILTERS, type StatusFilter, type DatePreset } from '#lib/stores/app.svelte.js'
  import type { NoticeType } from '#lib/noticeTypes.js'
  import { NOTICE_GROUP_ORDER, NOTICE_GROUP_META } from '#lib/noticeGroups.js'

  interface Props {
    open?: boolean
    modeItems: FilterPillItem<ModeBucket>[]
    selectedModes?: Set<ModeBucket>
    onToggleMode: (mode: ModeBucket) => void
    onClearModes: () => void
    /** Welche Status die Seite anbietet — Aktuell ohne "Beendet"
        (CURRENT_STATUS_FILTERS), sonst alle. */
    statusOptions?: readonly StatusFilter[]
    selectedStatus?: Set<StatusFilter>
    onToggleStatus: (status: StatusFilter) => void
    datePreset?: DatePreset | null
    onSetDatePreset: (preset: DatePreset | null) => void
    lines?: string[]
    /** Name → Verkehrsmittel-Bucket, für die Gruppierung der Linienliste
        (Redesign V2, Seite 5: "Gruppierung nach Verkehrsmittel"). Fehlt der
        Aufrufer diese Zuordnung (z. B. bevor die Referenzdaten geladen sind),
        landet die Linie in einer ungruppierten Restgruppe statt zu verschwinden. */
    lineModeByName?: Map<string, ModeBucket>
    categories?: { id: number; title: string; lang?: 'de' | 'en' }[]
    selectedLines?: Set<string>
    selectedCats?: Set<number>
    selectedNoticeTypes?: Set<NoticeType>
    onToggleLine: (line: string) => void
    onToggleCat: (catId: number) => void
    onToggleNoticeType: (type: NoticeType) => void
    onAllLines: (lines: string[]) => void
    onNoneLines: (lines: string[]) => void
    onApply: () => void
    onResetAll: () => void
    /** Welche Bereiche die Seite anbietet. Die Startseite zeigt nur
        Meldungsart und Linien: Verkehrsmittel steht dort schon als Pills auf
        der Seite, Status/Zeitraum sind bei aktuellen Meldungen ohne Nutzen,
        und die Meldungsgruppe (Quellkategorien wie „Aktuelles") sagt
        Außenstehenden nichts. */
    showModes?: boolean
    showStatus?: boolean
    showDateRange?: boolean
    showCategories?: boolean
  }

  let {
    open = $bindable(false),
    modeItems,
    selectedModes = new Set(),
    onToggleMode,
    onClearModes,
    statusOptions = STATUS_FILTERS,
    selectedStatus = new Set(),
    onToggleStatus,
    datePreset = null,
    onSetDatePreset,
    lines = [],
    lineModeByName = new Map(),
    categories = [],
    selectedLines = new Set(),
    selectedCats = new Set(),
    selectedNoticeTypes = new Set(),
    onToggleLine,
    onToggleCat,
    onToggleNoticeType,
    onAllLines,
    onNoneLines,
    onApply,
    onResetAll,
    showModes = true,
    showStatus = true,
    showDateRange = true,
    showCategories = true,
  }: Props = $props()

  // Bewusst dieselben Presets/Labels wie im bisherigen FilterBar-Dropdown
  // (filter.dateToday/date24h/date7d/date30d) — "Letzte 7 Tage" bleibt so
  // stehen, wird NICHT zu "Diese Woche": das Preset ist ein rollierendes
  // 7-Tage-Fenster (setDatePreset in app.svelte.ts), keine Kalenderwoche.
  const DATE_PRESET_OPTIONS: { id: DatePreset; labelKey: string }[] = [
    { id: 'today', labelKey: 'filter.dateToday' },
    { id: '24h', labelKey: 'filter.date24h' },
    { id: '7d', labelKey: 'filter.date7d' },
    { id: '30d', labelKey: 'filter.date30d' },
  ]

  let search = $state('')

  const totalActive = $derived(
    selectedLines.size + selectedNoticeTypes.size
    + (showCategories ? selectedCats.size : 0) + (showStatus ? selectedStatus.size : 0)
    + (showModes ? selectedModes.size : 0) + (showDateRange && datePreset ? 1 : 0)
  )

  const filteredLines = $derived(
    search
      ? lines.filter(l => l.toLowerCase().includes(search.toLowerCase()))
      : lines
  )

  // Gruppierung nach Verkehrsmittel (Redesign V2, Seite 5) — dieselben vier
  // Buckets/Icons/Labels wie die Fahrzeugtyp-Pills oben (modeFilterItems),
  // damit "U-Bahn" hier dasselbe bedeutet wie dort. Linien ohne bekannten
  // Bucket (Referenzdaten noch nicht geladen, oder eine dem Frontend
  // unbekannte Modus-Kombination) landen gesammelt in einer Restgruppe statt
  // stillschweigend zu verschwinden.
  interface LineGroup { id: ModeBucket | 'other'; label: () => string; Icon?: FilterPillItem<ModeBucket>['Icon']; lines: string[] }
  const groupedFilteredLines = $derived.by<LineGroup[]>(() => {
    const buckets = modeFilterItems()
    const byBucket = new Map<ModeBucket, string[]>()
    const other: string[] = []
    for (const line of filteredLines) {
      const bucket = lineModeByName.get(line)
      if (bucket) byBucket.set(bucket, [...(byBucket.get(bucket) ?? []), line])
      else other.push(line)
    }
    const groups: LineGroup[] = buckets
      .map(({ id, label, Icon }) => ({ id, label, Icon, lines: byBucket.get(id) ?? [] }))
      .filter(g => g.lines.length > 0)
    if (other.length > 0) groups.push({ id: 'other', label: () => t('filter.linesOther'), lines: other })
    return groups
  })

  function resetFilters() {
    search = ''
    onResetAll()
  }

  // `side` muss wirklich wechseln (siehe Kommentar oben) — matchMedia statt
  // eines weiteren, abweichenden Breakpoints; gleiches Muster wie der
  // bestehende prefers-reduced-motion-Check in RouteMap.svelte.
  let isDesktopWidth = $state(false)
  onMount(() => {
    const mql = window.matchMedia('(min-width: 640px)')
    isDesktopWidth = mql.matches
    const onChange = (e: MediaQueryListEvent) => (isDesktopWidth = e.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  })
  const side = $derived<'right' | 'bottom'>(isDesktopWidth ? 'right' : 'bottom')
</script>

<Sheet.Root bind:open>
  <Sheet.Content
    {side}
    showCloseButton={false}
    class="flex flex-col gap-0 p-0
           data-[side=bottom]:h-[100dvh] data-[side=bottom]:rounded-t-none
           data-[side=right]:w-full data-[side=right]:max-w-sm"
  >
    <!-- Header -->
    <div class="flex items-center justify-between px-5 pt-5 pb-2 shrink-0 border-b border-border">
      <Sheet.Title class="text-base font-bold">
        {t('filter.title')}
        {#if totalActive > 0}
          <span class="text-sm font-semibold text-primary ml-1">{t('filter.active', { count: totalActive })}</span>
        {/if}
      </Sheet.Title>
      <button
        onclick={() => (open = false)}
        aria-label={t('filter.close')}
        class="size-11 rounded-full bg-control shadow-control border-none cursor-pointer
               flex items-center justify-center text-muted-foreground
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <X class="size-4" aria-hidden="true" />
      </button>
    </div>

    <!-- Inhalt: gestapelte Sektionen, eine durchgehende Scrollfläche -->
    <div class="flex-1 overflow-y-auto min-h-0 px-5 py-5 space-y-5">

      {#if showModes}
      <div class="space-y-2">
        <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('filter.vehicleType')}</p>
        <FilterPills
          items={modeItems}
          selected={selectedModes}
          onToggle={onToggleMode}
          onClear={onClearModes}
          ariaLabel={t('filter.vehicleType')}
        />
      </div>
      {/if}

      {#if showStatus}
      <div class="space-y-2">
        <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('filter.status')}</p>
        <div class="flex flex-wrap gap-1.5" role="group" aria-label={t('filter.status')}>
          {#each statusOptions as status (status)}
            {@const active = selectedStatus.has(status)}
            <button
              type="button"
              aria-pressed={active}
              onclick={() => onToggleStatus(status)}
              class="h-9 px-3 rounded-full border text-xs font-medium cursor-pointer font-[inherit] transition-colors
                     focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              class:bg-primary={active} class:text-primary-foreground={active} class:border-primary={active}
              class:bg-control={!active} class:shadow-control={!active} class:text-foreground={!active} class:border-transparent={!active}
            >{t(`status.${status}`)}</button>
          {/each}
        </div>
      </div>
      {/if}

      <div class="space-y-2">
        <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('filter.noticeType')}</p>
        <!-- Bewusst ein eigener Abschnitt, nicht Teil von "Meldungsgruppe"
             (Kategorien-Sektion oben, filter.categoriesTab) — das dort ist
             die 1:1-Kategorie der Datenquelle (category_id), das hier ist
             die Einteilung Akut/Bauarbeiten/Aufzüge/Haltestellenänderung/
             Geplant, dieselbe Achse wie die Abschnittsüberschriften auf
             "Aktuell" (siehe deren früherer Verwechslungshinweis bei
             filter.categoriesHelp). -->
        <p class="text-xs text-muted-foreground -mt-1">{t('filter.noticeTypeHelp')} <HelpLink section="stoerungen" /></p>
        <div class="flex flex-wrap gap-1.5" role="group" aria-label={t('filter.noticeType')}>
          {#each NOTICE_GROUP_ORDER as type (type)}
            {@const active = selectedNoticeTypes.has(type)}
            <button
              type="button"
              aria-pressed={active}
              onclick={() => onToggleNoticeType(type)}
              class="h-9 px-3 rounded-full border text-xs font-medium cursor-pointer font-[inherit] transition-colors
                     flex items-center gap-1.5
                     focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              class:bg-primary={active} class:text-primary-foreground={active} class:border-primary={active}
              class:bg-control={!active} class:shadow-control={!active} class:text-foreground={!active} class:border-transparent={!active}
            >
              <NoticeTypeIcon {type} decorative />
              {NOTICE_GROUP_META[type].label()}
            </button>
          {/each}
        </div>
      </div>

      {#if showDateRange}
      <div class="space-y-2">
        <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('filter.dateRange')}</p>
        <div class="flex flex-wrap gap-1.5" role="group" aria-label={t('filter.dateRange')}>
          {#each DATE_PRESET_OPTIONS as opt (opt.id)}
            {@const active = datePreset === opt.id}
            <button
              type="button"
              aria-pressed={active}
              onclick={() => onSetDatePreset(active ? null : opt.id)}
              class="h-9 px-3 rounded-full border text-xs font-medium cursor-pointer font-[inherit] transition-colors
                     focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              class:bg-primary={active} class:text-primary-foreground={active} class:border-primary={active}
              class:bg-control={!active} class:shadow-control={!active} class:text-foreground={!active} class:border-transparent={!active}
            >{t(opt.labelKey)}</button>
          {/each}
        </div>
      </div>
      {/if}

      {#if showCategories}
      <div class="space-y-2">
        <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('filter.categoriesTab')}</p>
        <p class="text-xs text-muted-foreground -mt-1">{t('filter.categoriesHelp')}</p>
        <div class="flex flex-wrap gap-1.5">
          {#each categories as cat (cat.id)}
            {@const active = selectedCats.has(cat.id)}
            <button
              onclick={() => onToggleCat(cat.id)}
              aria-pressed={active}
              class="h-9 px-3 rounded-full border text-xs font-medium
                     cursor-pointer font-[inherit] transition-all whitespace-nowrap
                     flex items-center gap-[5px]
                     focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              class:bg-primary={active} class:text-primary-foreground={active} class:border-primary={active}
              class:bg-control={!active} class:shadow-control={!active} class:text-foreground={!active} class:border-transparent={!active}
            >
              {#if active}<Check class="size-3" aria-hidden="true" />{/if}<span lang={cat.lang}>{cat.title}</span>
            </button>
          {/each}
          {#if categories.length === 0}
            <p class="text-xs text-muted-foreground py-2">{t('filter.noCategoriesFound')}</p>
          {/if}
        </div>
      </div>
      {/if}

      <div class="space-y-2">
        <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('filter.linesTab')}</p>
        <Label for="filter-panel-line-search" class="sr-only">{t('filter.searchLine')}</Label>
        <div class="relative">
          <Search class="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" aria-hidden="true" />
          <Input
            id="filter-panel-line-search"
            bind:value={search}
            placeholder={t('filter.searchLine')}
            class="pl-8 h-9 text-sm"
          />
        </div>
        <p class="text-xs text-muted-foreground">{t('filter.linesCount', { count: filteredLines.length })}</p>

        <!-- Gruppiert nach Verkehrsmittel, "Alle"/"Keine" jeweils innerhalb
             der Gruppe (Redesign V2, Seite 5) statt einer einzigen globalen
             Auswahl über alle ~100 Linien hinweg. -->
        <div class="space-y-3.5">
          {#each groupedFilteredLines as group (group.id)}
            {@const Icon = group.Icon}
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <p class="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  {#if Icon}<Icon class="size-3.5 shrink-0" aria-hidden="true" />{/if}
                  {group.label()}
                </p>
                <div class="flex gap-3 text-xs">
                  <button
                    onclick={() => onAllLines(group.lines)}
                    class="text-link bg-transparent border-none cursor-pointer font-[inherit] px-1 py-1.5 min-h-11 flex items-center
                           focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >{t('filter.all')}</button>
                  <button
                    onclick={() => onNoneLines(group.lines)}
                    class="text-muted-foreground bg-transparent border-none cursor-pointer font-[inherit] px-1 py-1.5 min-h-11 flex items-center
                           focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >{t('filter.none')}</button>
                </div>
              </div>
              <div class="flex flex-wrap gap-1.5">
                {#each group.lines as line}
                  <LineBadge
                    {line}
                    size="lg"
                    active={selectedLines.has(line)}
                    onclick={() => onToggleLine(line)}
                    aria-pressed={selectedLines.has(line)}
                  />
                {/each}
              </div>
            </div>
          {/each}
          {#if groupedFilteredLines.length === 0}
            <p class="text-xs text-muted-foreground py-5">{t('filter.noLinesFound')}</p>
          {/if}
        </div>
      </div>

    </div>

    <!-- Footer Actions -->
    <div class="px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-border shrink-0 flex gap-2">
      <button
        onclick={resetFilters}
        class="flex-1 min-h-11 rounded-4xl border py-2.5 text-sm text-muted-foreground
               hover:text-foreground hover:border-foreground transition-colors
               bg-transparent cursor-pointer font-[inherit]
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >{t('filter.reset')}</button>
      <button
        onclick={onApply}
        class="flex-1 min-h-11 rounded-4xl bg-primary text-primary-foreground py-2.5 text-sm font-medium
               border-none cursor-pointer font-[inherit] flex items-center justify-center gap-1.5
               hover:opacity-90 transition-opacity
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Check class="size-4" aria-hidden="true" />
        {totalActive > 0 ? t('filter.applyCount', { count: totalActive }) : t('filter.apply')}
      </button>
    </div>
  </Sheet.Content>
</Sheet.Root>
