<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { cityHref, cityPageTitle, cityTextMeta } from '#lib/site/current.js'
  import { canonicalUrl } from '#lib/site/paths.js'
  import { onMount } from 'svelte'
  import { goto } from '$app/navigation'
  // Aliasiert: die Seite hat bereits ein lokales `page`-State (Pagination-Seitenzahl).
  import { page as sveltePage } from '$app/state'
  import { Dialog } from 'bits-ui'
  import { fetchArchive, fetchLines, fetchLineTypes, fetchCategories } from '#lib/api/disruptions.js'
  import { apiErrorKey } from '#lib/api/error-message.js'
  import type { Disruption, Category, Line, LineType } from '#lib/types/index.js'
  import PageIntro from '#lib/components/PageIntro.svelte'
  import RelatedGroupItem from '#lib/components/RelatedGroupItem.svelte'
  import { groupWithRelated, relatedNeighbours } from '#lib/relatedDisruptions.js'
  import DisruptionListItem from '#lib/components/DisruptionListItem.svelte'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import FilterBar from '#lib/components/FilterBar.svelte'
  import FilterPills from '#lib/components/FilterPills.svelte'
  import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js'
  import * as Pagination from '#lib/components/ui/pagination/index.js'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import { formatRelative, formatDate } from '#lib/i18n/datetime.js'
  import { t, tMeta, getLocale } from '#lib/i18n/index.js'
  import { localDateKey } from '#lib/localDateKey.js'
  import { RangeCalendar } from '#lib/components/ui/range-calendar/index.js'
  import { Button } from '#lib/components/ui/button/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import { Label } from '#lib/components/ui/label/index.js'
  import CalendarIcon from '@lucide/svelte/icons/calendar'
  import Check from '@lucide/svelte/icons/check'
  import Search from '@lucide/svelte/icons/search'
  import X from '@lucide/svelte/icons/x'
  import {
    appState, archiveState, toggleLine, toggleMode, setDatePreset,
    type StatusFilter, type DatePreset, type SortOrder,
  } from '#lib/stores/app.svelte.js'
  import { toSearchParams, applyFromSearchParams, type FilterUrlDimensions } from '#lib/filterUrl.js'
  import { lineModeMap, modeBucket } from '#lib/lineModes.js'
  import { modeFilterItems } from '#lib/filterPillItems.js'
  import { displayStatus } from '#lib/disruptionLifecycle.js'
  import {
    archiveLifecycle, archiveUpperBound, clearsRangeForPlanned, isPresetRange, offersPastPresets, presetAfterCalendarChange,
  } from '#lib/archiveQuery.js'
  import { categoryLabel } from '#lib/categoryLabel.js'
  import type { DateRange } from 'bits-ui'
  import {
    getLocalTimeZone,
    today,
    parseDate,
  } from '@internationalized/date'

  // ── Filter State ───────────────────────────────────────────────────────────
  // Linien-/Fahrzeugtyp-Auswahl liegen in appState (geteilt mit Startseite/
  // Karte, siehe dortige Kommentare). Kategorie, Sortierung und Volltextsuche
  // bleiben bewusst archiv-lokal — es gibt kein Gegenstück auf Startseite/
  // Karte (Sortierung/Kategorie-Einzelauswahl sind hier fachlich anders:
  // Einzelauswahl statt Mehrfachauswahl, serverseitig statt clientseitig).
  let search           = $state('')
  let selectedCategory = $state<number | null>(null)
  let sort             = $state<SortOrder>('newest')
  let dateRange        = $state<DateRange | undefined>(undefined)
  let lineSearch       = $state('')

  const activeFilterCount = $derived(
    (search           ? 1 : 0) +
    (selectedCategory !== null ? 1 : 0) +
    (appState.selectedLines.size > 0 ? 1 : 0) +
    (appState.selectedModes.size > 0 ? 1 : 0) +
    (appState.selectedStatus.size > 0 ? 1 : 0) +
    (dateRange?.start || dateRange?.end ? 1 : 0)
  )

  $effect(() => { archiveState.filterCount = activeFilterCount })

  // Zeitraum zusätzlich als ISO-Daten in appState spiegeln, damit er über
  // filterUrl.ts denselben URL-Serialisierungsweg wie die anderen
  // Dimensionen nimmt — dateRange selbst bleibt lokal (bits-ui-CalendarDate,
  // was RangeCalendar erwartet), das ist reine Anzeigekonvertierung.
  $effect(() => {
    appState.dateFrom = dateRange?.start ? dateRange.start.toString() : null
    appState.dateTo   = dateRange?.end   ? dateRange.end.toString()   : null
  })

  /** Presets (Mockup 8: Heute/24h/7 Tage/30 Tage/90 Tage) setzen zusätzlich
      die lokale `dateRange` (RangeCalendar) — bewusst ein einmaliger Zugriff
      im Klick-Handler, keine zweite reaktive appState→dateRange-Bindung (die
      liefe der obigen dateRange→appState-Bindung entgegen, siehe deren
      Begründung weiter oben/in filterUrl.ts). */
  function applyDatePreset(preset: DatePreset) {
    setDatePreset(preset)
    dateRange = {
      start: appState.dateFrom ? parseDate(appState.dateFrom) : undefined,
      end:   appState.dateTo   ? parseDate(appState.dateTo)   : undefined,
    }
  }
  /** Manuelle Kalenderauswahl ist ein eigener Zeitraum (`custom`), kein
      Preset mehr — sonst hielte isPresetRange ein geändertes Startdatum mit
      Ende heute weiter für "Letzte 7 Tage" und ließe mit "Geplant" die obere
      Schranke fallen. */
  function onCalendarChange(next: DateRange | undefined) {
    appState.datePreset = presetAfterCalendarChange(
      appState.datePreset,
      { from: appState.dateFrom, to: appState.dateTo },
      { from: next?.start?.toString() ?? null, to: next?.end?.toString() ?? null },
    )
  }
  function clearDateRange() {
    setDatePreset(null)
    dateRange = undefined
  }
  /** Zeitraum-Dropdown der FilterBar: dieselbe Änderung wie im Dialog
      (Preset, appState, lokaler Kalenderzeitraum, URL) und sofort neu laden —
      sonst zeigte der Button "30 Tage", geladen wären weiter 7 Tage. */
  function changeArchivePreset(preset: DatePreset | null) {
    if (preset === null) clearDateRange()
    else applyDatePreset(preset)
    load(1)
  }

  // ── Filter ↔ URL: gleiches Muster wie Startseite/Karte (siehe dortiger
  // Kommentar), hier lines + modes + status + dateRange — Kategorie/
  // Sortierung/Suche sind archiv-lokal und bewusst nicht Teil dieser
  // gemeinsamen URL-Dimensionen. ──
  const URL_DIMS: FilterUrlDimensions = { lines: true, modes: true, status: true, dateRange: true }
  let urlSynced = $state(false)
  onMount(() => {
    applyFromSearchParams(sveltePage.url.searchParams, URL_DIMS)
    // Geteilte URL mit "Geplant" + Vergangenheits-Preset: wie beim Anklicken
    // von "Geplant" auf "Alle" (archiveQuery.ts#clearsRangeForPlanned).
    if (clearsRangeForPlanned(appState.selectedStatus, appState.datePreset)) setDatePreset(null)
    // Defaultzeitraum: Letzte 7 Tage — nur ein
    // First-Load-Default, kein wiederkehrender Boden. Greift ausschließlich,
    // wenn die URL nichts vorgibt UND appState noch komplett leer ist (kein
    // Preset aus einer vorherigen In-Session-Navigation) — wer den Zeitraum
    // bewusst auf "Alle" zurücksetzt, soll dabei bleiben.
    if (!appState.dateFrom && !appState.dateTo && !appState.datePreset && offersPastPresets(appState.selectedStatus)) {
      setDatePreset('7d')
    }
    if (appState.dateFrom || appState.dateTo) {
      dateRange = {
        start: appState.dateFrom ? parseDate(appState.dateFrom) : undefined,
        end:   appState.dateTo   ? parseDate(appState.dateTo)   : undefined,
      }
    }
    urlSynced = true
  })
  $effect(() => {
    if (!urlSynced) return
    const next = toSearchParams(URL_DIMS).toString()
    if (next === sveltePage.url.searchParams.toString()) return
    goto(next ? `?${next}` : sveltePage.url.pathname, { replace: true, reset: false })
  })

  // ── Data State ─────────────────────────────────────────────────────────────
  let disruptions = $state<Disruption[]>([])
  let categories  = $state<Category[]>([])
  let lines       = $state<Line[]>([])
  let lineTypes   = $state<LineType[]>([])
  let loading     = $state(false)
  /** i18n-Schluessel, kein fertiger Text — siehe lib/api/error-message.ts. */
  let error       = $state<string | null>(null)
  let page        = $state(1)
  let totalPages  = $state(1)
  let totalItems  = $state(0)

  // Anzeige wie auf Startseite/FilterPanel: EN-Titel mit deutschem Fallback.
  const selectedCategoryLabel = $derived.by(() => {
    const cat = selectedCategory === null ? undefined : categories.find(c => c.id === selectedCategory)
    return cat ? categoryLabel(cat, getLocale()) : null
  })
  const lineModeByName = $derived(lineModeMap(lines))
  const modeItems = $derived(modeFilterItems())

  const filteredLineList = $derived(
    lineSearch
      ? lines.filter(l => l.name.toLowerCase().includes(lineSearch.toLowerCase()))
      : lines
  )

  const groupedLines = $derived(
    [...lineTypes]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map(type => ({
        type,
        lines: filteredLineList.filter(l => l.mode?.id === type.id).sort(lineSorter)
      }))
      .filter(g => g.lines.length > 0)
  )

  // Name→ID-Lookup für die API-Anfrage (line_ids) — appState.selectedLines
  // selbst bleibt namensbasiert (siehe Kommentar oben). Fahrzeugtyp-Pills
  // (appState.selectedModes) fließen über dieselbe `line_ids`-Anfrage: die
  // Archiv-API kennt keinen eigenen Modus-Parameter, daher werden gewählte
  // Modi hier zu ihren Linien-IDs aufgelöst und mit einzeln gewählten Linien
  // VEREINIGT (nicht wie auf Startseite/Karte unabhängig UND-verknüpft) —
  // ein serverseitig paginiertes "zeig mir Meldungen zu IRGENDEINER dieser
  // Linien" ist die einzige Semantik, die ein einzelner `line_ids`-Parameter
  // hergibt. In der Praxis nutzt man ohnehin entweder die Schnellauswahl
  // (Fahrzeugtyp-Pills) ODER die Detailauswahl (Linien-Picker), selten beide
  // gleichzeitig mit widersprüchlicher Absicht.
  const lineIdByName = $derived(new Map(lines.map(l => [l.name, l.id])))
  function lineIdsForRequest(): number[] | undefined {
    const explicit = [...appState.selectedLines]
      .map(name => lineIdByName.get(name))
      .filter((id): id is number => id !== undefined)
    const byMode = appState.selectedModes.size > 0
      ? lines.filter(l => { const b = modeBucket(l.mode?.slug); return b !== null && appState.selectedModes.has(b) }).map(l => l.id)
      : []
    const combined = [...new Set([...explicit, ...byMode])]
    return combined.length > 0 ? combined : undefined
  }

  /** appState.selectedStatus (Mehrfachauswahl Aktiv/Geplant/Beendet, geteilt
      mit Startseite/Karte) → Query-Parameter der Archiv-API. Die Seite ist
      serverseitig paginiert, darum filtert das Backend (`lifecycle`, oeffi-api
      ADR-0035) mit derselben Regel wie disruptionLifecycle.ts#displayStatus —
      jede Kombination als ODER-Liste, auch „Geplant" eigenständig. Ein
      Nachfilter der geladenen Seite im Client würde Seiten und Zähler
      verfälschen. Siehe archiveQuery.ts. */
  function statusParams(): { status: 'all'; lifecycle?: string } {
    return { status: 'all', lifecycle: archiveLifecycle(appState.selectedStatus) }
  }

  function lineSorter(a: Line, b: Line): number {
    let na = a.name, nb = b.name
    const pA = na.startsWith('(') && na.endsWith(')')
    const pB = nb.startsWith('(') && nb.endsWith(')')
    if (pA) na = na.slice(1, -1)
    if (pB) nb = nb.slice(1, -1)

    const rA = /^([A-Z]*)(\d*)([A-Z]*)$/i.exec(na)
    const rB = /^([A-Z]*)(\d*)([A-Z]*)$/i.exec(nb)
    if (!rA && !rB) return na.localeCompare(nb)
    if (!rA) return -1
    if (!rB) return  1

    const [, pfxA, numA, sfxA] = rA
    const [, pfxB, numB, sfxB] = rB

    // N-Linien ans Ende
    if (pfxA === 'N' && pfxB !== 'N') return  1
    if (pfxA !== 'N' && pfxB === 'N') return -1

    // Präfix-Vergleich
    if (pfxA !== pfxB) return pfxA.localeCompare(pfxB)

    // Numerischer Vergleich (1, 11 korrekt)
    const nA = numA ? parseInt(numA) : 0
    const nB = numB ? parseInt(numB) : 0
    if (nA !== nB) return nA - nB

    // Suffix
    if (sfxA !== sfxB) return sfxA.localeCompare(sfxB)

    // Geklammerte ans Ende
    return (pA ? 1 : 0) - (pB ? 1 : 0)
  }

  // ── Date helpers ───────────────────────────────────────────────────────────
  const tz = getLocalTimeZone()

  function dateRangeLabel(range: DateRange | undefined): string {
    if (!range?.start && !range?.end) return t('filter.dateRangePlaceholder')
    const fmt = (d: typeof range.start) => d ? formatDate(d.toDate(tz)) : '…'
    return `${fmt(range?.start)} – ${fmt(range?.end)}`
  }

  // ── Datumsgruppen (Redesign, Mockup 3: "Heute, 6. September 2026") ──
  // Gruppiert nur die bereits geladene Seite (20 Einträge), keine neue
  // Serveranfrage — reine Client-Aufbereitung der ohnehin vorhandenen Liste.

  // Reaktiver "heute"-Schlüssel für die Today/Yesterday-Beschriftung unten.
  // Ohne dieses State läse `dayHeading()` sein Vergleichsdatum per `new
  // Date()` — das ist für `groupedByDay` (ein $derived.by) keine reaktive
  // Abhängigkeit, die Überschriften blieben also nach lokaler Mitternacht
  // auf "Heute"/"Gestern" stehen, bis sich `disruptions` unabhängig ändert.
  // Ein bei Mitternacht (+5s Puffer) selbst neu bewaffneter Timer hält ihn
  // aktuell, ohne im Sekundentakt zu pollen.
  let todayKey = $state(localDateKey(new Date()))
  $effect(() => {
    let timer: ReturnType<typeof setTimeout>
    function armNext() {
      const now = new Date()
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5)
      timer = setTimeout(() => {
        todayKey = localDateKey(new Date())
        armNext()
      }, nextMidnight.getTime() - now.getTime())
    }
    armNext()
    return () => clearTimeout(timer)
  })

  /** `key` ("yyyy-mm-dd") → lokale Mitternacht dieses Kalendertags, als
      gemeinsame Basis für die kalendertag-genaue Gestern-Berechnung unten. */
  function calendarDateFromKey(key: string): Date {
    const [year, month, day] = key.split('-').map(Number)
    return new Date(year, month - 1, day)
  }

  function dayHeading(ts: string | null | undefined, today: string): string {
    const d = ts ? new Date(ts) : null
    if (!d || Number.isNaN(d.getTime())) return t('archive.unknownDate')
    const key = localDateKey(d)
    if (key === today) {
      return `${t('archive.today')}, ${formatDate(d)}`
    }
    // Kalendertag-Subtraktion über die Datumsfelder (Jahr/Monat/Tag) statt
    // fixer 24h-Millisekunden-Differenz — bei Zeitumstellungen entspricht
    // "jetzt minus 86.400.000 ms" nicht zuverlässig dem vorherigen
    // Kalendertag (kann in der ersten Stunde nach lokaler Mitternacht rund
    // um die Sommerzeit-Umstellung auf den vorvorherigen Tag fallen). Der
    // `Date`-Konstruktor normalisiert einen negativen Tag-Wert korrekt auf
    // den letzten Tag des Vormonats.
    const todayDate = calendarDateFromKey(today)
    const yesterdayKey = localDateKey(
      new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() - 1)
    )
    if (key === yesterdayKey) {
      return `${t('archive.yesterday')}, ${formatDate(d)}`
    }
    return new Intl.DateTimeFormat(getLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d)
  }

  interface DayGroup { key: string; heading: string; items: Disruption[] }
  const groupedByDay = $derived.by<DayGroup[]>(() => {
    const byKey = new Map<string, Disruption[]>()
    for (const d of disruptions) {
      const basis = d.start_time ?? d.first_seen_at
      const key = basis ? localDateKey(new Date(basis)) : 'unknown'
      const list = byKey.get(key) ?? []
      list.push(d)
      byKey.set(key, list)
    }
    // Einfügereihenfolge der Map entspricht der Sortierung von `disruptions`
    // (newest/oldest, siehe load()) — Tage bleiben dadurch chronologisch
    // geordnet, ohne die Gruppen selbst erneut sortieren zu müssen.
    return [...byKey.entries()].map(([key, items]) => {
      const basis = items[0]?.start_time ?? items[0]?.first_seen_at
      return { key, heading: basis ? dayHeading(basis, todayKey) : t('archive.unknownDate'), items }
    })
  })

  // ── Load ───────────────────────────────────────────────────────────────────
  // Numerierte Pagination statt "Mehr laden" (Mockup 7) — die Archiv-API
  // liefert bereits page/total_pages/total_items, das war nie eine
  // Backend-Beschränkung, nur eine bisherige UI-Entscheidung.
  async function load(targetPage = 1) {
    loading = true
    error = null

    try {
      const from = dateRange?.start ? dateRange.start.toDate(tz).toISOString() : undefined
      // `to` ist die obere Schranke für start_time, kein Statusfilter (siehe
      // archiveQuery.ts#archiveUpperBound): ein vom Nutzer gewähltes Enddatum
      // gilt immer — als Ende jenes Tages, CalendarDate würde sonst als
      // lokaler Tagesanfang serialisiert und alle späteren Meldungen des
      // Endtags ausschließen. Presets meinen "bis jetzt"; dieses implizite
      // Ende entfällt, sobald "Geplant" gewählt ist.
      const now = new Date()
      const customEnd = dateRange?.end && !isPresetRange(appState.datePreset, appState.dateTo, localDateKey(now))
        ? new Date(dateRange.end.add({ days: 1 }).toDate(tz).getTime() - 1).toISOString()
        : undefined
      const to = archiveUpperBound(appState.selectedStatus, customEnd, now)

      const res = await fetchArchive({
        ...statusParams(),
        category_id: selectedCategory ?? undefined,
        line_ids:    lineIdsForRequest(),
        text:        search           || undefined,
        from,
        to,
        page: targetPage,
        per_page: 20,
      })

      page = res.page
      totalPages = Math.max(1, res.total_pages)
      totalItems = res.total_items
      disruptions = sort === 'oldest' ? [...res.disruptions].reverse() : res.disruptions

    } catch (e) {
      console.error('archive load failed:', e)
      error = apiErrorKey(e, 'errors.disruptionsLoadFailed')
    } finally {
      loading = false
    }
  }
  // ── Load End ───────────────────────────────────────────────────────────────

  // Freitextsuche/Fahrzeugtyp/Status ändern sich außerhalb des Filter-Dialogs
  // (Mockup 7 zeigt sie direkt auf der Seite, nicht erst nach "Anwenden") —
  // ein kurzes Debounce statt sofortigem Request pro Tastenanschlag, analog
  // zum Abfahrtsmonitor. `initialized`-Wächter verhindert einen doppelten
  // Request beim ersten Mount (der bereits eigene load(1) unten auslöst).
  let initialized = false
  // "Geplant" neu gewählt, während ein Vergangenheits-Preset aktiv ist: der
  // Zeitraum geht sichtbar auf "Alle" (Button, Chip, URL, Anfrage) — "Letzte
  // 7 Tage + Geplant" wäre ohne obere Schranke eine falsche Beschriftung.
  // `custom` bleibt; beim Abwählen wird nichts wiederhergestellt. Der
  // Debounce-Effect darunter lädt danach mit dem geleerten Zeitraum.
  $effect(() => {
    if (!urlSynced) return
    if (clearsRangeForPlanned(appState.selectedStatus, appState.datePreset)) clearDateRange()
  })
  $effect(() => {
    void search; void appState.selectedModes; void appState.selectedStatus
    if (!initialized) return
    const timer = setTimeout(() => load(1), 350)
    return () => clearTimeout(timer)
  })

  /** Chips ausserhalb des Dialogs wirken sofort. Linien, Zeitraum und
      Kategorie haengen nicht am Debounce-Effect oben — bewusst nicht: der
      Dialog sammelt genau diese drei bis "Anwenden", saehe der Effect sie,
      feuerte jede Auswahl im Dialog sofort einen Request. Hier also explizit
      neu laden, sonst verschwaende der Chip und die Liste bliebe stehen. */
  function clearFilter(clear: () => void) {
    clear()
    load(1)
  }

  function applyDialogFilters() {
    appState.archiveFilterOpen = false
    load(1)
  }

  function resetAll() {
    search = ''; selectedCategory = null; sort = 'newest'
    appState.selectedLines = new Set(); appState.selectedModes = new Set(); appState.selectedStatus = new Set()
    lineSearch = ''
    clearDateRange()
    appState.archiveFilterOpen = false
    load(1)
  }

  onMount(async () => {
    try {
      const [linesRes, lineTypesRes, categoriesRes] = await Promise.all([
        fetchLines(), fetchLineTypes(), fetchCategories(),
      ])
      lines      = linesRes
      lineTypes  = lineTypesRes
      categories = categoriesRes
      await load(1)
      initialized = true
    } catch (e) {
      console.error('archive reference data failed:', e)
      error = apiErrorKey(e, 'errors.disruptionsLoadFailed')
      loading = false
    }
  })
</script>

<MetaTags
  title={cityPageTitle(tMeta('archive.title'), 'section')}
  description={cityTextMeta('archiveMetaDescription')}
  canonical={canonicalUrl(cityHref('/archiv'))}
/>

<!-- kein Eyebrow ("kein Eyebrow-Marketing" im
     Archiv, anders als die Startseite in Phase 2) — Werkzeug-Optik statt
     Dashboard. -->
<PageIntro heading={t('archive.heading')}>
  {#snippet subline()}{t('archive.subheading')}{/snippet}
</PageIntro>

<!-- ── Filter/Suche: Ebene 2 (Mockup 7) — dieselbe FilterBar wie Startseite/
     Karte, "Weitere Filter" öffnet den Filter-Dialog (Mockup 8) statt der
     alten, archiv-eigenen Bottom-Sheet-Kopie. ── -->
<div class="pt-1 pb-2 space-y-2">
  <FilterBar
    bind:search
    searchId="archive-search"
    searchPlaceholder={t('home.searchPlaceholder')}
    resultLabel={totalItems === 1 ? t('archive.countOne', { count: totalItems }) : t('archive.count', { count: totalItems })}
    onOpenMore={() => (appState.archiveFilterOpen = true)}
    moreCount={activeFilterCount}
    onReset={resetAll}
    onDatePresetChange={changeArchivePreset}
    customDateLabel={dateRange?.start || dateRange?.end ? dateRangeLabel(dateRange) : undefined}
    datePresetOptions={offersPastPresets(appState.selectedStatus) ? ['today', '24h', '7d', '30d'] : []}
  >
    {#snippet primary()}
      <FilterPills
        items={modeItems}
        selected={appState.selectedModes}
        onToggle={toggleMode}
        onClear={() => (appState.selectedModes = new Set())}
        ariaLabel={t('filter.vehicleType')}
      />
    {/snippet}
  </FilterBar>
</div>

{#if error}
  <div class="rounded-md border border-destructive p-5 text-sm text-destructive">{t(error)}</div>
{/if}

{#if loading}
  <div class="space-y-3">
    {#each Array(5) as _}
      <div class="h-20 rounded-lg border bg-muted animate-pulse"></div>
    {/each}
  </div>
{:else if disruptions.length === 0}
  <p class="text-muted-foreground text-sm py-8 text-center">{t('empty.archive')}</p>
{:else}
  {#each groupedByDay as dayGroup (dayGroup.key)}
    <!-- Datumsgruppe (Redesign V2, Seite 3): jedes Ergebnis öffnet mit einer
         Interaktion direkt /stoerung/{id} — kein Accordion mehr als
         vorgeschaltete Ebene. `flatOnDesktop` macht aus den Kartenzeilen ab
         `sm` eine ruhige, tabellenartige Liste mit Trennlinien statt
         einzelner Boxen ("Desktop als ruhige listen- oder
         tabellenartige Darstellung, Mobile als kompakte Kartenzeilen"). -->
    <div class="pt-3 first:pt-0">
      <!-- Dünner Trenner statt einer eigenen Fläche ("Tagesüberschriften als dünne Trenner", Werkzeug-Optik). -->
      <p class="text-sm font-semibold mb-2 pb-1.5 border-b border-border/60">
        {dayGroup.heading}
        <span class="font-normal text-muted-foreground">
          · {dayGroup.items.length === 1
            ? t('archive.resultsOnPageOne', { count: dayGroup.items.length })
            : t('archive.resultsOnPage', { count: dayGroup.items.length })}
        </span>
      </p>
      <div class="space-y-2 sm:space-y-0">
        <!-- Phasen und Linien-Varianten eines Vorfalls als ein Eintrag, die
             übrigen eingeklappt darunter (relatedDisruptions.ts#groupWithRelated).
             Nur unter den Meldungen dieses Tages auf dieser Seite; der Zähler
             oben nennt weiter alle Meldungen. -->
        {#each groupWithRelated(dayGroup.items, relatedNeighbours(dayGroup.items)) as entry (entry.lead.id)}
          <RelatedGroupItem group={entry}>
            {#snippet item(d, chainLines)}
              <DisruptionListItem {d} destructive={displayStatus(d) === 'active'} withDescription flatOnDesktop maxLines={6} badgeLines={chainLines}>
                {#snippet meta()}
                  {#if d.start_time}{formatRelative(d.start_time)}{/if}
                {/snippet}
              </DisruptionListItem>
            {/snippet}
          </RelatedGroupItem>
        {/each}
      </div>
    </div>
  {/each}

  {#if totalPages > 1}
    <div class="pt-5">
      <Pagination.Root count={totalItems} perPage={20} {page} onPageChange={(p) => load(p)}>
        {#snippet children({ pages, currentPage })}
          <!-- Umbrechen statt über den Rand zu laufen: bei vielen Seiten war die
               Zeile am Handy breiter als der Bildschirm. -->
          <Pagination.Content class="flex-wrap justify-center">
            <Pagination.Item>
              <Pagination.PrevButton class="max-sm:h-11" />
            </Pagination.Item>
            {#each pages as p (p.key)}
              {#if p.type === 'ellipsis'}
                <Pagination.Item><Pagination.Ellipsis /></Pagination.Item>
              {:else}
                <Pagination.Item>
                  <Pagination.Link page={p} isActive={currentPage === p.value} class="max-sm:h-11">{p.value}</Pagination.Link>
                </Pagination.Item>
              {/if}
            {/each}
            <Pagination.Item>
              <Pagination.NextButton class="max-sm:h-11" />
            </Pagination.Item>
          </Pagination.Content>
        {/snippet}
      </Pagination.Root>
    </div>
  {/if}
{/if}

<!-- ── Filter-Dialog (Mockup 8): zentriert statt Bottom-Sheet, zwei Spalten
     (Linien / Optionen). Status lebt bewusst NUR in der FilterBar oben (wie
     auf der Startseite/Karte), nicht zusätzlich hier — sonst zwei Bedienstellen
     für denselben appState.selectedStatus. ── -->
<Dialog.Root bind:open={appState.archiveFilterOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="bg-black/30 supports-backdrop-filter:backdrop-blur-sm fixed inset-0 z-50" />
    <Dialog.Content
      class="fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2
             w-[calc(100vw-2rem)] max-w-2xl max-h-[85dvh] flex flex-col
             rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl"
    >
      <!-- Header -->
      <div class="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
        <Dialog.Title class="text-base font-bold">{t('filter.button')}</Dialog.Title>
        <Dialog.Close>
          {#snippet child({ props })}
            <button
              {...props}
              aria-label={t('filter.close')}
              class="size-9 rounded-full bg-control shadow-control border-none cursor-pointer
                     flex items-center justify-center text-muted-foreground
                     focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <X class="size-4" aria-hidden="true" />
            </button>
          {/snippet}
        </Dialog.Close>
      </div>

      <div class="flex-1 overflow-y-auto min-h-0 grid grid-cols-1 sm:grid-cols-2 gap-5 p-5">

        <!-- Linien -->
        <div class="space-y-2.5">
          <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('filter.linesTab')}</p>
          <Label for="archive-line-search" class="sr-only">{t('filter.searchLine')}</Label>
          <div class="relative">
            <Search class="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" aria-hidden="true" />
            <Input id="archive-line-search" bind:value={lineSearch} placeholder={t('filter.searchLine')} class="pl-8 h-9 text-sm" />
          </div>
          <div class="space-y-3 max-h-72 overflow-y-auto pr-1">
            {#each groupedLines as { type, lines: typeLines }}
              <div>
                <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                  {type.name_de}
                </p>
                <div class="flex flex-wrap gap-1.5">
                  {#each typeLines as line}
                    <LineBadge
                      line={line.name}
                      size="lg"
                      active={appState.selectedLines.has(line.name)}
                      onclick={() => toggleLine(line.name)}
                      aria-pressed={appState.selectedLines.has(line.name)}
                    />
                  {/each}
                </div>
              </div>
            {/each}
            {#if groupedLines.length === 0}
              <p class="text-xs text-muted-foreground py-5">{t('filter.noLinesFound')}</p>
            {/if}
          </div>
        </div>

        <!-- Optionen -->
        <div class="space-y-5">

          <!-- Zeitraum: Presets + eigene Auswahl (Mockup 8) -->
          <div class="space-y-1.5">
            <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('filter.dateRange')}</p>
            <div class="flex flex-wrap gap-1.5">
              {#each (offersPastPresets(appState.selectedStatus) ? [['today', 'filter.dateToday'], ['24h', 'filter.date24h'], ['7d', 'filter.date7d'], ['30d', 'filter.date30d'], ['90d', 'filter.date90d']] as const : []) as [preset, labelKey]}
                <button
                  type="button"
                  onclick={() => applyDatePreset(preset)}
                  aria-pressed={appState.datePreset === preset}
                  class="h-8 px-2.5 rounded-full border text-xs font-medium cursor-pointer font-[inherit] transition-colors
                         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
                         {appState.datePreset === preset ? 'bg-primary text-primary-foreground border-primary' : 'bg-control shadow-control text-foreground border-transparent'}"
                >{t(labelKey)}</button>
              {/each}
            </div>
            <!-- Mit "Geplant" auch künftige Tage wählbar: ein eigener Zeitraum
                 (01.10.–15.10.) begrenzt geplante Meldungen dann per from/to. -->
            <RangeCalendar bind:value={dateRange} onValueChange={onCalendarChange} maxValue={appState.selectedStatus.has('planned') ? undefined : today(tz)} locale="de-AT" class="mt-1" />
            {#if dateRange?.start || dateRange?.end}
              <button
                onclick={clearDateRange}
                class="text-xs text-muted-foreground hover:text-foreground bg-transparent border-none cursor-pointer font-[inherit] min-h-8 px-0"
              >{t('filter.dateRangeReset')}</button>
            {/if}
            <p class="text-xs text-muted-foreground">{dateRangeLabel(dateRange)}</p>
          </div>

          <!-- Kategorie -->
          <div class="space-y-1.5">
            <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('filter.category')}</p>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger>
                {#snippet child({ props })}
                  <button
                    {...props}
                    type="button"
                    class="w-full h-9 px-3 rounded-lg border border-border bg-control text-sm text-left
                           flex items-center justify-between cursor-pointer
                           focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {#if selectedCategoryLabel}<span class="truncate" lang={selectedCategoryLabel.lang}>{selectedCategoryLabel.text}</span>{:else}<span class="truncate">{t('filter.categoryAll')}</span>{/if}
                    <ChevronDown class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                {/snippet}
              </DropdownMenu.Trigger>
              <DropdownMenu.Content align="start" class="w-(--bits-dropdown-menu-anchor-width)">
                <DropdownMenu.RadioGroup
                  value={selectedCategory === null ? 'all' : String(selectedCategory)}
                  onValueChange={(v) => (selectedCategory = v === 'all' ? null : Number(v))}
                >
                  <DropdownMenu.RadioItem value="all">{t('filter.categoryAll')}</DropdownMenu.RadioItem>
                  {#each categories as cat (cat.id)}
                    {@const label = categoryLabel(cat, getLocale())}
                    <DropdownMenu.RadioItem value={String(cat.id)}><span lang={label.lang}>{label.text}</span></DropdownMenu.RadioItem>
                  {/each}
                </DropdownMenu.RadioGroup>
              </DropdownMenu.Content>
            </DropdownMenu.Root>
          </div>

          <!-- Sortierung -->
          <div class="space-y-1.5">
            <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('filter.sort')}</p>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger>
                {#snippet child({ props })}
                  <button
                    {...props}
                    type="button"
                    class="w-full h-9 px-3 rounded-lg border border-border bg-control text-sm text-left
                           flex items-center justify-between cursor-pointer
                           focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <span>{sort === 'newest' ? t('sort.newest') : t('sort.oldest')}</span>
                    <ChevronDown class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                {/snippet}
              </DropdownMenu.Trigger>
              <DropdownMenu.Content align="start" class="w-(--bits-dropdown-menu-anchor-width)">
                <DropdownMenu.RadioGroup value={sort} onValueChange={(v) => (sort = v as SortOrder)}>
                  <DropdownMenu.RadioItem value="newest">{t('sort.newest')}</DropdownMenu.RadioItem>
                  <DropdownMenu.RadioItem value="oldest">{t('sort.oldest')}</DropdownMenu.RadioItem>
                </DropdownMenu.RadioGroup>
              </DropdownMenu.Content>
            </DropdownMenu.Root>
          </div>

          <!-- Ausgewählte Filter (Mockup 8): Chips mit Einzel-Entfernen -->
          {#if activeFilterCount > 0}
            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('filter.selected')}</p>
                <button
                  onclick={resetAll}
                  class="text-xs text-link bg-transparent border-none cursor-pointer font-[inherit]"
                >{t('filter.removeAll')}</button>
              </div>
              <div class="flex flex-wrap gap-1.5">
                {#if appState.selectedModes.size > 0}
                  <span class="inline-flex items-center gap-1 h-7 pl-2.5 pr-1.5 rounded-full bg-control border border-border text-xs">
                    {t('filter.vehicleType')}: {appState.selectedModes.size}
                    <button onclick={() => (appState.selectedModes = new Set())} aria-label={t('filter.reset')} class="cursor-pointer bg-transparent border-none p-0.5"><X class="size-3" /></button>
                  </span>
                {/if}
                {#if appState.selectedLines.size > 0}
                  <span class="inline-flex items-center gap-1 h-7 pl-2.5 pr-1.5 rounded-full bg-control border border-border text-xs">
                    {t('filter.linesTab')}: {appState.selectedLines.size}
                    <button onclick={() => clearFilter(() => (appState.selectedLines = new Set()))} aria-label={t('filter.reset')} class="cursor-pointer bg-transparent border-none p-0.5"><X class="size-3" /></button>
                  </span>
                {/if}
                {#if appState.selectedStatus.size > 0}
                  <span class="inline-flex items-center gap-1 h-7 pl-2.5 pr-1.5 rounded-full bg-control border border-border text-xs">
                    {t('filter.status')}: {appState.selectedStatus.size}
                    <button onclick={() => (appState.selectedStatus = new Set())} aria-label={t('filter.reset')} class="cursor-pointer bg-transparent border-none p-0.5"><X class="size-3" /></button>
                  </span>
                {/if}
                {#if dateRange?.start || dateRange?.end}
                  <span class="inline-flex items-center gap-1 h-7 pl-2.5 pr-1.5 rounded-full bg-control border border-border text-xs">
                    {t('filter.dateRange')}: {dateRangeLabel(dateRange)}
                    <button onclick={() => clearFilter(clearDateRange)} aria-label={t('filter.reset')} class="cursor-pointer bg-transparent border-none p-0.5"><X class="size-3" /></button>
                  </span>
                {/if}
                {#if selectedCategory !== null}
                  <span class="inline-flex items-center gap-1 h-7 pl-2.5 pr-1.5 rounded-full bg-control border border-border text-xs">
                    {t('filter.category')}: <span lang={selectedCategoryLabel?.lang}>{selectedCategoryLabel?.text}</span>
                    <button onclick={() => clearFilter(() => (selectedCategory = null))} aria-label={t('filter.reset')} class="cursor-pointer bg-transparent border-none p-0.5"><X class="size-3" /></button>
                  </span>
                {/if}
                {#if search}
                  <span class="inline-flex items-center gap-1 h-7 pl-2.5 pr-1.5 rounded-full bg-control border border-border text-xs">
                    “{search}”
                    <button onclick={() => (search = '')} aria-label={t('filter.reset')} class="cursor-pointer bg-transparent border-none p-0.5"><X class="size-3" /></button>
                  </span>
                {/if}
              </div>
            </div>
          {/if}

        </div>
      </div>

      <!-- Footer Actions -->
      <div class="px-5 py-3 border-t border-border shrink-0 flex gap-2">
        <button
          onclick={resetAll}
          class="flex-1 min-h-11 rounded-4xl border py-2.5 text-sm text-muted-foreground
                 hover:text-foreground hover:border-foreground transition-colors
                 bg-transparent cursor-pointer font-[inherit]
                 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >{t('filter.reset')}</button>
        <Button onclick={applyDialogFilters} class="flex-1 h-11">
          <Check class="size-4 mr-1.5" aria-hidden="true" />
          {activeFilterCount > 0 ? t('filter.applyCount', { count: activeFilterCount }) : t('filter.apply')}
        </Button>
      </div>

    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
