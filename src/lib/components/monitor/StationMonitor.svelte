<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import { onDestroy, onMount, untrack } from 'svelte'
  import { goto } from '$app/navigation'
  import { fetchMonitorDepartures, fetchMonitorStationDisruptions, fetchStationTimetable, resolveStoredStation, MonitorUnavailableError, type MonitorStationDetails, type TimetableDeparture } from '#lib/api/monitor.js'
  import { upcomingTimetable, timetableMissingForDay, TimetableLoadTracker } from '#lib/timetable.js'
  import TimetableList from '#lib/components/monitor/TimetableList.svelte'
  import { apiErrorKey } from '#lib/api/error-message.js'
  import { fetchLines } from '#lib/api/disruptions.js'
  import { fetchEditorialNotices } from '#lib/api/editorial-notices.js'
  import type { MonitorDepartures, MonitorPlatform, Line, Disruption, EditorialNotice } from '#lib/types/index.js'
  import { lineModeMap, classifyMonitorLineName, isNightLine, type ModeBucket } from '#lib/lineModes.js'
  import ModeIcon from '#lib/components/ModeIcon.svelte'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import * as Alert from '#lib/components/ui/alert/index.js'
  import { Button } from '#lib/components/ui/button/index.js'
  import AlertCircleIcon from '@lucide/svelte/icons/alert-circle'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import Star from '@lucide/svelte/icons/star'
  import Signpost from '@lucide/svelte/icons/signpost'
  import { journeySearchQuery } from '#lib/journeys.js'
  import { t, getLocale } from '#lib/i18n/index.js'
  import { localizeDisruption } from '#lib/disruptionLocalization.js'
  import { monitorAlertBuckets } from '#lib/disruptionLifecycle.js'
  import { stationDisruptionSections } from '#lib/stationDisruptions.js'
  import { stationScopedAlert } from '#lib/stationAlertScope.js'
  import StationDisruptions from '#lib/components/monitor/StationDisruptions.svelte'
  import MonitorPlay from '@lucide/svelte/icons/monitor-play'
  import Clock from '@lucide/svelte/icons/clock'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import ScrollFade from '#lib/components/ScrollFade.svelte'
  import {
    addRecentSearch, getFavorites, isFavorite, toggleFavorite, migrateStoredStationIds,
    type MonitorStationRef,
  } from '#lib/monitorHistory.js'
  import ContextMapCard from '#lib/components/ContextMapCard.svelte'
  import DepartureRow from '#lib/components/monitor/DepartureRow.svelte'
  import EditorialNoticeBanner from '#lib/components/EditorialNoticeBanner.svelte'
  import { fetchMonitorLineRoute } from '#lib/api/lines.js'
  import { lineNameToSlug } from '#lib/lineSlug.js'
  import { lineColor } from '#lib/lineColor.js'
  import { pickLinesForStation, type MapSegment, type MapStop } from '#lib/routeMapData.js'
  import { stationPath } from '#lib/stationPath.js'

  interface Props {
    details: MonitorStationDetails
  }

  let { details }: Props = $props()

  const REFRESH_INTERVAL_MS = 20_000

  let favorites = $state<MonitorStationRef[]>([])

  function onToggleFavorite(ref: MonitorStationRef) {
    favorites = toggleFavorite(ref, favorites)
  }

  // ── Linien-Referenzdaten (Modus-Klassifikation der Steige + Störungs-Matching) ──
  let lines = $state<Line[]>([])
  const lineModeByName = $derived(lineModeMap(lines))
  function platformBucket(p: MonitorPlatform): ModeBucket | null {
    return lineModeByName.get(p.line_name) ?? classifyMonitorLineName(p.line_name)
  }

  // ── Abfahrten ──────────────────────────────────────────────────────────────
  const initialDetails = untrack(() => details)
  let station = $state<{ id: number; name: string; municipality: string }>(initialDetails.station)
  let stationDetails = $state<MonitorStationDetails>(initialDetails)
  let departures        = $state<MonitorDepartures | null>(null)
  let loadingDepartures = $state(false)
  /** i18n-Schluessel, kein fertiger Text — siehe lib/api/error-message.ts. */
  let departuresError   = $state<string | null>(null)
  let refreshTimer: ReturnType<typeof setInterval> | null = null
  let selectedType      = $state<ModeBucket | null>(null)
  let disruptionAlerts  = $state<Disruption[]>([])
  let editorialNotices  = $state<EditorialNotice[]>([])

  const filteredPlatforms = $derived(
    departures
      ? selectedType
        ? departures.platforms.filter(p => platformBucket(p) === selectedType)
        : departures.platforms
      : []
  )
  const platformTypeCount = $derived(
    departures ? new Set(departures.platforms.map(p => platformBucket(p))).size : 0
  )

  // Eine einzige, chronologische Liste statt nach Verkehrsmittel gegliederter
  // Karten, auch bei "Alle"
  // ohne Verkehrsmittel-Überschriften. Die Verkehrsmittel-Chips oben bleiben reine
  // Filter (filteredPlatforms), keine Gruppierungsachse mehr.
  //
  // Sortiert nach dem tatsächlichen, absoluten nächsten Abfahrtszeitpunkt
  // (time_real, sonst time_planned) — nicht nach der gerundeten
  // `countdown`-Minutenzahl, die mehrere Abfahrten auf denselben Wert zieht
  // und ihre Reihenfolge dann beliebig macht.
  function effectiveDepartureTime(p: MonitorPlatform): number {
    const next = p.departures[0]
    return new Date(next.time_real ?? next.time_planned).getTime()
  }
  const sortedPlatformsWithDepartures = $derived(
    filteredPlatforms
      .filter(p => p.departures.length > 0)
      .sort((a, b) => effectiveDepartureTime(a) - effectiveDepartureTime(b))
  )

  // Steige ohne aktuelle Abfahrt bekommen keine eigene volle Karte, sondern
  // werden zu einer einzigen Zusammenfassungszeile zusammengefasst — an
  // Knoten wie Hauptbahnhof waren das sonst 10+ fast leere Karten mit nur
  // "Aktuell keine Abfahrten gemeldet." Vorher pro
  // Verkehrsmittel-Gruppe eigene Aufklapp-Menge; jetzt nur noch eine
  // einzige globale, da es keine Gruppen mehr gibt.
  let noDeparturesExpanded = $state(false)

  // ── Störungshinweise ───────────────────────────────────────────────────────
  // Der Bereich „Störungen“ zeigt alle Meldungen der Haltestelle, unabhängig
  // vom Verkehrsmittel-Filter der Abfahrten — der filtert nur die Steige.
  // Aufteilung und Ausblenden effektiv beendeter Meldungen (auch solcher,
  // die die Datenbank bis zum nächsten Import noch als `active` führt, und
  // nie anhand des Wartungsfensters eines Aufzugs) übernimmt die zentrale
  // Lifecycle-Regel — siehe #lib/disruptionLifecycle.ts#monitorAlertBuckets.
  const alertBuckets = $derived(monitorAlertBuckets(disruptionAlerts))
  const sections = $derived(stationDisruptionSections(alertBuckets.nowRelevant, alertBuckets.laterPlanned))

  /** Meldungen je Linienname — für den Warnhinweis direkt an der Steig-Karte; ohne effektiv beendete. */
  const alertsByLine = $derived(alertBuckets.byLine)

  // Steige ohne Abfahrt, zu deren Linie es eine Meldung genau für diese
  // Haltestelle gibt (z. B. „Sperre Bahnsteig Richtung Floridsdorf“), stehen
  // sichtbar in der Liste und nennen die Meldung, statt in der eingeklappten
  // Sammelzeile „ohne Abfahrten“ zu verschwinden.
  const stationNoticeByPlatform = $derived(
    new Map(
      filteredPlatforms
        .filter(p => p.departures.length === 0)
        .map(p => [p.id, stationScopedAlert(alertsByLine.get(p.line_name) ?? [], station.id)] as const)
        .filter((entry): entry is readonly [number, Disruption] => entry[1] !== undefined),
    ),
  )
  const platformsWithStationNotice = $derived(
    filteredPlatforms.filter(p => p.departures.length === 0 && stationNoticeByPlatform.has(p.id)),
  )
  const platformsWithoutDepartures = $derived(
    filteredPlatforms.filter(p => p.departures.length === 0 && !stationNoticeByPlatform.has(p.id)),
  )

  // ── Bereiche „Abfahrten“ und „Störungen“ ──
  // Am Handy zwei Tabs, ab `lg` nebeneinander. `#stoerungen` (Link von der
  // Startseite und der Linienseite) öffnet am Handy direkt die Störungen;
  // am Desktop springt der Browser nur zum Abschnitt.
  type Section = 'departures' | 'disruptions'
  let section = $state<Section>('departures')
  function sectionFromHash() {
    section = location.hash === '#stoerungen' ? 'disruptions' : 'departures'
  }
  function selectSection(next: Section) {
    section = next
    const url = new URL(location.href)
    url.hash = next === 'disruptions' ? 'stoerungen' : ''
    history.replaceState(history.state, '', url)
    if (next === 'disruptions') document.getElementById('stoerungen')?.scrollIntoView({ block: 'nearest' })
  }

  /** Störungshinweise sind ein Zusatz, kein Kernfeature — Fehler hier dürfen die eigentlichen Abfahrtszeiten nicht blockieren. */
  async function loadDisruptionAlerts(stationId: number) {
    try {
      const alerts = await fetchMonitorStationDisruptions(stationId)
      if (activeStationId === stationId) disruptionAlerts = alerts
    } catch {
      if (activeStationId === stationId) disruptionAlerts = []
    }
  }

  /**
   * Redaktionelle Hinweise sind ein Zusatz, kein Kernfeature — analog zu
   * loadDisruptionAlerts. Ergebnis nur übernehmen, wenn `stationId` noch der
   * aktuell gewählten Station entspricht (Review-Korrektur): verlässt die
   * Nutzerin Station A, während deren Anfrage noch läuft, und wählt Station
   * B, könnte A's Antwort nach B's eintreffen und B's korrekten Hinweis
   * überschreiben — die Anfragen werden weder abgebrochen noch sonst gegen
   * die aktive Auswahl geprüft.
   */
  async function loadEditorialNotices(stationId: number) {
    try {
      const notices = await fetchEditorialNotices({ scope_type: 'station', scope_id: String(stationId) })
      if (activeStationId === stationId) editorialNotices = notices
    } catch {
      if (activeStationId === stationId) editorialNotices = []
    }
  }

  // ── Soll-Fahrplan (oeffi-api ADR-0055) ──
  // ÖBB-Züge als eigener Block „Züge“ unter den WL-Steigen; WL-Fahrplan nur
  // als Ersatz, wenn die Echtzeit fehlt. Beides ohne Echtzeit, daher selten
  // neu laden (die Liste wird über `now` laufend gekürzt).
  const TIMETABLE_RELOAD_MS = 5 * 60_000
  const TRAINS_SHOWN = 8
  const FALLBACK_SHOWN = 20
  let now = $state(Date.now())
  let trainDepartures = $state<TimetableDeparture[]>([])
  let fallbackDepartures = $state<TimetableDeparture[]>([])
  let fallbackMissingForDay = $state(false)
  /** Je Abfrage ein eigener Zähler, siehe TimetableLoadTracker. */
  const timetableLoaded = {
    trains: new TimetableLoadTracker(TIMETABLE_RELOAD_MS),
    fallback: new TimetableLoadTracker(TIMETABLE_RELOAD_MS),
  }


  const upcomingTrains = $derived(upcomingTimetable(trainDepartures, now).slice(0, TRAINS_SHOWN))
  const upcomingFallback = $derived(upcomingTimetable(fallbackDepartures, now).slice(0, FALLBACK_SHOWN))
  const showTrains = $derived(upcomingTrains.length > 0 && (selectedType === null || selectedType === 'rail'))
  /** Ersatz nur, wenn die Echtzeit ausfällt — nicht bei unbekannter Haltestelle. */
  const liveMissing = $derived(departuresError !== null && departuresError !== 'monitor.notFound')

  /**
   * Zusatz wie die Störungshinweise: Fehler hier blockieren die Live-Abfahrten
   * nie. Höchstens alle TIMETABLE_RELOAD_MS je Haltestelle; nach einem Fehler
   * beim nächsten Durchlauf erneut.
   */
  async function loadTimetable(
    kind: keyof typeof timetableLoaded,
    stationId: number,
    query: Parameters<typeof fetchStationTimetable>[1],
    apply: (result: Awaited<ReturnType<typeof fetchStationTimetable>>) => void,
  ) {
    const tracker = timetableLoaded[kind]
    const { load, clear } = tracker.start(stationId, Date.now())
    // Daten einer anderen Haltestelle nie stehen lassen, auch nicht während der Anfrage.
    if (clear) apply(null)
    if (!load) return
    try {
      const result = await fetchStationTimetable(stationId, query)
      if (activeStationId !== stationId) return
      apply(result)
      tracker.applied(stationId, Date.now())
    } catch (e) {
      console.error(`loadTimetable(${kind}) failed:`, e)
    } finally {
      tracker.finished(stationId)
    }
  }

  const loadTrains = (stationId: number) =>
    loadTimetable('trains', stationId, { operator: 'oebb', duration_minutes: 180, limit: 30 }, (result) => {
      trainDepartures = result?.departures ?? []
    })

  const loadFallback = (stationId: number) =>
    loadTimetable('fallback', stationId, { operator: 'wiener-linien', duration_minutes: 120, limit: 60 }, (result) => {
      fallbackDepartures = result?.departures ?? []
      fallbackMissingForDay = result ? timetableMissingForDay(result.coverage) : false
    })

  /** Nach der Rückkehr in den Tab sofort vergangene Abfahrten ausblenden, nicht erst beim nächsten Intervall. */
  function onVisibilityChange() {
    if (!document.hidden) now = Date.now()
  }

  /** Aktuell gewählte Haltestelle — dient als Guard gegen Schleifen mit dem
      URL-Effect und gegen verspätete Antworten nach Zurück/Wechsel. */
  let activeStationId = $state<number | null>(initialDetails.station.id)

  function loadStationContext(id: number) {
    void loadDisruptionAlerts(id)
    void loadEditorialNotices(id)
    void loadTrains(id)
  }

  async function loadDepartures(id: number) {
    try {
      const result = await fetchMonitorDepartures(id)
      if (activeStationId !== id) return
      if (result === null) {
        departuresError = 'monitor.notFound'
        departures = null
      } else {
        departuresError = null
        departures = result
        station = result.station
        stationDetails = {
          station: result.station,
          platforms: result.platforms.map(({ id, rbl, line_name, direction, platform_label }) => ({
            id, rbl, line_name, direction, platform_label,
          })),
        }
      }
    } catch (e) {
      if (activeStationId !== id) return
      console.error('loadDepartures failed:', e)
      departures = null
      departuresError = e instanceof MonitorUnavailableError
        ? 'monitor.liveUnavailable'
        : apiErrorKey(e, 'monitor.loadError')
      void loadFallback(id)
    }
  }

  function stopRefresh() {
    if (refreshTimer) {
      clearInterval(refreshTimer)
      refreshTimer = null
    }
  }

  // ── Kontextkarte für die aktuelle Station ──
  // Die Departures-Antwort trägt keine Koordinaten; die Karte holt sie aus den
  // Linienrouten (`/v1/lines/{line}/route`), deren Stops im selben
  // ID-Raum wie `station.id` liegen (`station_id`, mit lat/lon) — dadurch
  // kein Namensabgleich und keine Mehrdeutigkeit. Alle kreuzenden Linien
  // erscheinen vollständig, in Linienfarbe, aber stark abgeschwächt; die
  // Station selbst ist hervorgehoben und trägt die Badges aller Linien.
  // Geladen wird erst beim Aufklappen, in Chargen von MAP_BATCH Linien
  // (Typ-Reihenfolge, Nachtlinien zuletzt) — der Rest hängt hinter „+N weitere
  // Linien anzeigen". Beim Herauszoomen schalten sich Tram und Bus erst
  // später zu (MAP_MIN_ZOOM_BY_BUCKET), damit sich die Linien nicht überlagern.
  const MAP_BATCH = 8
  const MAP_MIN_ZOOM_BY_BUCKET: Record<ModeBucket, number> = { u_bahn: 0, rail: 0, tram: 11.5, bus: 13 }
  const MAP_MIN_ZOOM_UNKNOWN = 13

  const bucketOfLine = (name: string): ModeBucket | null => lineModeByName.get(name) ?? classifyMonitorLineName(name)

  /** Alle Linien der Station in Typ-Reihenfolge (Nacht zuletzt) — die Badges an der Station nennen auch noch nicht geladene Linien. */
  const stationLinesSorted = $derived(
    pickLinesForStation(
      (departures?.platforms ?? stationDetails?.platforms ?? []).map((p) => p.line_name),
      Number.MAX_SAFE_INTEGER,
      bucketOfLine,
      isNightLine,
    ).shown,
  )

  let mapSegments = $state<MapSegment[]>([])
  let mapLoading = $state(false)
  let mapMoreLoading = $state(false)
  let mapErrorKey = $state<string | null>(null)
  /** Wie viele Linien (vom Anfang der sortierten Liste) bereits geladen wurden. */
  let mapLoadedCount = $state(0)
  let mapLoadToken = 0
  const mapHiddenCount = $derived(mapLoadedCount > 0 ? Math.max(0, stationLinesSorted.length - mapLoadedCount) : 0)



  /** `more`: nächste Charge anhängen statt neu zu beginnen. */
  async function loadMapSegments(more = false) {
    const st = station
    const all = stationLinesSorted
    if (!st || all.length === 0) return
    const skip = more ? mapLoadedCount : 0
    const lines = all.slice(skip, skip + MAP_BATCH)
    if (lines.length === 0) return
    const token = ++mapLoadToken
    if (more) mapMoreLoading = true
    else mapLoading = true
    mapErrorKey = null

    const results = await Promise.allSettled(lines.map((l) => fetchMonitorLineRoute(l)))
    if (token !== mapLoadToken) return

    const segments: MapSegment[] = []
    results.forEach((r, i) => {
      if (r.status === 'rejected') {
        console.error('fetchMonitorLineRoute failed:', r.reason)
        return
      }
      const route = r.value
      if (!route) return
      const lineName = lines[i]
      const bucket = bucketOfLine(lineName)
      const minZoom = bucket ? MAP_MIN_ZOOM_BY_BUCKET[bucket] : MAP_MIN_ZOOM_UNKNOWN
      // Beide Richtungen und Varianten liefern meist denselben Verlauf (nur gespiegelt) — je Linie einmal zeichnen.
      const seen = new Set<string>()
      for (const dir of route.directions) {
        for (const v of dir.variants) {
          if (v.ambiguous || !v.stops.some((s) => s.station_id === st.id)) continue
          const stops: MapStop[] = v.stops.map((s) => ({
            id: s.station_id,
            name: s.name,
            lat: s.lat,
            lon: s.lon,
            ...(s.station_id === st.id ? { transfers: stationLinesSorted } : {}),
          }))
          if (stops.length < 2) continue
          const ids = stops.map((s) => s.id)
          const key = ids.join(',')
          const reversed = [...ids].reverse().join(',')
          if (seen.has(key) || seen.has(reversed)) continue
          seen.add(key)
          // Namen der Nachbarhaltestellen erst weit hineingezoomt (RouteMap: FADED_LABEL_MIN_ZOOM).
          segments.push({ lineName, color: lineColor(lineName), stops, faded: true, labelled: false, minZoom })
        }
      }
    })

    mapLoading = false
    mapMoreLoading = false
    // Einzelne nicht ladbare Linien fehlen einfach — die übrigen werden trotzdem gezeigt.
    if (segments.length === 0 && !more) {
      mapErrorKey = 'map.routeLoadError'
      return
    }
    mapLoadedCount = skip + lines.length
    mapSegments = more ? [...mapSegments, ...segments] : segments
  }

  onMount(async () => {
    sectionFromHash()
    window.addEventListener('hashchange', sectionFromHash)
    document.addEventListener('visibilitychange', onVisibilityChange)
    void fetchLines().then(result => { lines = result }).catch(e => {
      console.error('fetchLines failed:', e)
    })
    await migrateStoredStationIds(resolveStoredStation)
    favorites = getFavorites()
    // Jeder Einstieg (Suche, Karte, Linie, Link) zählt als Besuch — erst nach
    // der ID-Migration, damit der Eintrag nicht gegen alte IDs aufgelöst wird.
    addRecentSearch(details.station)

    const id = details.station.id
    loadingDepartures = true
    loadStationContext(id)
    await loadDepartures(id)
    if (activeStationId !== id) return
    loadingDepartures = false
    refreshTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      now = Date.now()
      loadStationContext(id)
      void loadDepartures(id)
    }, REFRESH_INTERVAL_MS)
  })

  onDestroy(() => {
    stopRefresh()
    if (typeof window !== 'undefined') {
      window.removeEventListener('hashchange', sectionFromHash)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  })
</script>

<div class="space-y-4">
<div class="flex items-start justify-between gap-3">
  <div class="min-w-0">
    <p class="flex items-center gap-1.5 text-xs text-muted-foreground">
      <span class="size-1.5 rounded-full bg-success" aria-hidden="true"></span>{t('monitor.liveEyebrow')}
    </p>
    <h2 class="text-2xl font-extrabold tracking-tight leading-tight mt-0.5">{station?.name ?? t('monitor.title')}</h2>
    {#if station}<p class="text-xs text-muted-foreground">{station.municipality}</p>{/if}
    <!-- Die Linien der Haltestelle als Badges im Kopf, jede führt zur Linienseite. -->
    {#if stationLinesSorted.length > 0}
      <ul class="flex flex-wrap gap-1 mt-2" aria-label={t('monitor.stationLines')}>
        {#each stationLinesSorted as line (line)}
          <li><LineBadge {line} size="sm" href={cityHref(`/linie/${lineNameToSlug(line)}`)} /></li>
        {/each}
      </ul>
    {/if}
    <!-- Verbindungssuche mit dieser Haltestelle als Start oder Ziel (Plan F2). -->
    {#if station}
      <p class="flex flex-wrap items-center gap-2 mt-3 text-sm">
        <span class="inline-flex items-center gap-1.5 text-muted-foreground"><Signpost class="size-4" aria-hidden="true" />{t('monitor.journeyLabel')}</span>
        <a aria-label="{t('monitor.journeyLabel')} {t('monitor.journeyFrom')}" class="min-h-9 inline-flex items-center rounded-full border border-border bg-card px-3 font-medium text-foreground no-underline hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" href={cityHref(`/verbindung${journeySearchQuery({ from: { kind: 'station', id: station.id }, to: null, time: null, arriveBy: false })}`)}>{t('monitor.journeyFrom')}</a>
        <a aria-label="{t('monitor.journeyLabel')} {t('monitor.journeyTo')}" class="min-h-9 inline-flex items-center rounded-full border border-border bg-card px-3 font-medium text-foreground no-underline hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" href={cityHref(`/verbindung${journeySearchQuery({ from: null, to: { kind: 'station', id: station.id }, time: null, arriveBy: false })}`)}>{t('monitor.journeyTo')}</a>
      </p>
    {/if}
  </div>
  <Button
    variant="outline"
    size="sm"
    onclick={() => station && onToggleFavorite(station)}
    disabled={!station}
    aria-pressed={station ? isFavorite(station.id, favorites) : false}
    class="shrink-0 min-h-11 min-w-11 rounded-full"
  >
    <Star class="size-4 {station && isFavorite(station.id, favorites) ? 'fill-current text-primary' : ''}" aria-hidden="true" />
    <span class="max-sm:sr-only">{t('monitor.favorite')}</span>
  </Button>
</div>

{#if departuresError === 'monitor.liveUnavailable'}
  <Alert.Root variant="destructive" class="border-destructive/40 bg-destructive/10 p-5">
    <AlertCircleIcon class="size-5" aria-hidden="true" />
    <Alert.Title class="text-base font-semibold">{t('monitor.liveUnavailableTitle')}</Alert.Title>
    <Alert.Description class="space-y-2">
      <p>{t('monitor.liveUnavailable')}</p>
      <p class="text-xs">{t('monitor.autoRefreshNote')}</p>
    </Alert.Description>
  </Alert.Root>
{:else if departuresError}
  <Alert.Root variant="destructive" class="border-destructive/40">
    <AlertCircleIcon class="size-4" aria-hidden="true" />
    <Alert.Description>{t(departuresError)}</Alert.Description>
  </Alert.Root>
{/if}

<EditorialNoticeBanner notices={editorialNotices} />

<!-- Am Handy zwei Tabs. Ab `lg` stehen beide Bereiche nebeneinander, die Tabs entfallen. -->
<div class="lg:hidden flex gap-0.5 rounded-xl bg-muted p-1" role="tablist" aria-label={t('monitor.sectionsLabel')}>
  {#each ([['departures', t('monitor.tabDepartures')], ['disruptions', t('monitor.tabDisruptions')]] as const) as [key, label] (key)}
    {@const active = section === key}
    <button
      type="button"
      role="tab"
      id="station-tab-{key}"
      aria-selected={active}
      aria-controls={key === 'disruptions' ? 'stoerungen' : 'abfahrten'}
      onclick={() => selectSection(key)}
      class="flex-1 min-h-10 inline-flex items-center justify-center gap-1.5 rounded-lg text-sm cursor-pointer font-[inherit] border-none
             transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
             {active ? 'bg-segment-active text-foreground font-semibold shadow-sm' : 'bg-transparent text-muted-foreground'}"
    >
      {#if key === 'departures'}<Clock class="size-3.5" aria-hidden="true" />{/if}
      {#if key === 'disruptions' && sections.acute.length > 0}<span class="size-2 rounded-full bg-destructive" aria-hidden="true"></span>{/if}
      {label}
      {#if key === 'disruptions' && sections.total > 0}<span class="font-medium text-muted-foreground">· {sections.total}</span>{/if}
    </button>
  {/each}
</div>

<div class="lg:grid lg:grid-cols-2 lg:gap-7 lg:items-start">
<section
  id="abfahrten"
  aria-labelledby="station-departures-heading"
  class="space-y-3 {section === 'departures' ? '' : 'hidden lg:block'}"
>
  <h3 id="station-departures-heading" class="max-lg:sr-only section-label text-muted-foreground flex items-center gap-1.5">
    <Clock class="size-3.5" aria-hidden="true" />{t('monitor.tabDepartures')}
  </h3>

  <!-- Akute Störungen bleiben auch im Tab „Abfahrten“ auffällig, als roter
       Streifen wie auf der Startseite. Antippen öffnet den Bereich Störungen. -->
  {#if sections.acute.length > 0}
    {@const first = sections.acute[0]!}
    <button
      type="button"
      onclick={() => selectSection('disruptions')}
      class="lg:hidden w-full flex items-center gap-2.5 rounded-xl border border-destructive/25 bg-destructive/[0.06] px-3 py-2.5
             text-left cursor-pointer font-[inherit] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      data-testid="station-acute-strip"
    >
      <span class="size-2.5 shrink-0 rounded-full bg-destructive ring-4 ring-destructive/15" aria-hidden="true"></span>
      <span class="flex-1 min-w-0">
        <span class="block text-sm font-bold text-destructive">
          {sections.acute.length === 1 ? t('home.acuteCountOne', { count: 1 }) : t('home.acuteCount', { count: sections.acute.length })}
        </span>
        <span class="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5 min-w-0">
          {#each [...new Set(first.impacts.map((i) => i.line).filter((l) => l !== null))].slice(0, 3) as line (line)}<LineBadge {line} size="sm" />{/each}
          <span class="truncate">{localizeDisruption(first, getLocale()).title}</span>
          {#if sections.acute.length > 1}<span class="shrink-0">{t('monitor.acuteStripMore', { count: sections.acute.length - 1 })}</span>{/if}
        </span>
      </span>
      <ChevronRight class="size-4 shrink-0 text-destructive" aria-hidden="true" />
    </button>
  {/if}

{#if liveMissing && (upcomingFallback.length > 0 || fallbackMissingForDay)}
  <TimetableList variant="fallback" departures={upcomingFallback} missingForDay={fallbackMissingForDay} />
{/if}

{#if loadingDepartures}
  <p class="text-sm text-muted-foreground py-4">{t('monitor.loadingDepartures')}</p>
{:else if departures}
  {#if departures.platforms.length === 0}
    <p class="text-muted-foreground text-sm py-6 text-center">{t('monitor.noDepartures')}</p>
  {:else}
    <!-- Typ-Filter-Pills — nur relevant, wenn die Haltestelle mehr als einen Verkehrsmittel-Typ bedient. -->
    {#if platformTypeCount > 1}
      <!-- Horizontal scrollbar mit Verlauf am Rand, wie die Filter der Startseite. -->
      <ScrollFade class="flex gap-1.5 pb-0.5">
      <div class="contents" role="group" aria-label={t('filter.category')}>
        {#each ([[null, t('monitor.typeAll')], ['u_bahn', t('map.legendUBahn')], ['tram', t('map.legendTram')], ['bus', t('map.legendBus')], ['rail', t('monitor.typeZug')]] as const) as [bucket, label]}
          {@const active = selectedType === bucket}
          <button
            type="button"
            aria-pressed={active}
            onclick={() => (selectedType = bucket)}
            class="shrink-0 h-10 px-3.5 rounded-full border text-sm font-medium cursor-pointer font-[inherit]
                   transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
                   flex items-center gap-1.5"
            class:bg-primary={active} class:text-primary-foreground={active} class:border-primary={active}
            class:bg-card={!active} class:text-foreground={!active} class:border-border={!active}
          >
            {#if bucket}<ModeIcon {bucket} class="size-3.5 shrink-0" />{/if}
            {label}
          </button>
        {/each}
      </div>
      </ScrollFade>
    {/if}

    {#if filteredPlatforms.length === 0}
      <p class="text-muted-foreground text-sm py-6 text-center">{t('monitor.noDepartures')}</p>
    {/if}

    <!-- Eine chronologische Liste, keine Verkehrsmittel-Überschriften — die Modus-Chips oben sind reiner
         Filter, keine Gliederungsachse mehr. Jede Zeile ist jetzt
         DepartureRow.svelte (aus dem vormaligen
         platformCard-Snippet herausgezogen — unverändertes Verhalten,
         nur als eigene, testbare Komponente). -->
    <div class="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border">
      {#each sortedPlatformsWithDepartures as platform (platform.id)}
        <DepartureRow {platform} lineAlerts={alertsByLine.get(platform.line_name) ?? []} />
      {/each}

      {#each platformsWithStationNotice as platform (platform.id)}
        <DepartureRow
          {platform}
          lineAlerts={alertsByLine.get(platform.line_name) ?? []}
          stationNotice={stationNoticeByPlatform.get(platform.id)}
        />
      {/each}

      <!-- Steige ohne aktuelle Abfahrt: eine einzige Zusammenfassungszeile
           statt einer fast leeren Karte pro Linie ("Aktuell
           keine Abfahrten gemeldet."). -->
      {#if platformsWithoutDepartures.length > 0}
        <button
          type="button"
          onclick={() => (noDeparturesExpanded = !noDeparturesExpanded)}
          aria-expanded={noDeparturesExpanded}
          class="w-full min-h-11 flex items-center gap-2 border-none bg-transparent px-3.5 py-2.5
                 text-left text-xs cursor-pointer font-[inherit] hover:bg-muted/40 transition-colors
                 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span class="text-muted-foreground shrink-0">
            {platformsWithoutDepartures.length === 1
              ? t('monitor.linesWithoutDeparturesOne', { count: platformsWithoutDepartures.length })
              : t('monitor.linesWithoutDepartures', { count: platformsWithoutDepartures.length })}
          </span>
          {#if !noDeparturesExpanded}
            <span class="flex-1 flex flex-wrap gap-1 justify-end min-w-0">
              {#each platformsWithoutDepartures.slice(0, 6) as platform (platform.id)}
                <LineBadge line={platform.line_name} size="sm" />
              {/each}
              {#if platformsWithoutDepartures.length > 6}
                <span class="text-muted-foreground self-center">+{platformsWithoutDepartures.length - 6}</span>
              {/if}
            </span>
          {/if}
          <ChevronDown
            class="size-4 shrink-0 text-muted-foreground transition-transform {noDeparturesExpanded ? 'rotate-180' : ''}"
            aria-hidden="true"
          />
        </button>

        {#if noDeparturesExpanded}
          <div class="divide-y divide-border">
            {#each platformsWithoutDepartures as platform (platform.id)}
              <DepartureRow {platform} lineAlerts={alertsByLine.get(platform.line_name) ?? []} />
            {/each}
          </div>
        {/if}
      {/if}
    </div>
    <p class="text-xs text-muted-foreground text-center pt-1">{t('monitor.autoRefreshNote')}</p>
  {/if}
{/if}

{#if showTrains}
  <TimetableList variant="trains" departures={upcomingTrains} />
{/if}

<!-- Kontextkarte: eingeklappt per Default, lädt Routen erst beim Aufklappen.
     `{#key}`: beim Stationswechsel neu aufbauen, damit der Aufklapp-Zustand nicht mitwandert. -->
{#if station && stationLinesSorted.length > 0}
  {#key station.id}
    <ContextMapCard
      subtitle={t('map.cardSubtitleStation')}
      segments={mapSegments}
      focusStationId={station.id}
      loading={mapLoading}
      errorKey={mapErrorKey}
      moreCount={mapHiddenCount}
      moreLoading={mapMoreLoading}
      onShowMore={() => loadMapSegments(true)}
      onStationSelect={(stop) => void goto(cityHref(stationPath(stop)))}
      onOpen={() => loadMapSegments()}
    />
  {/key}
{/if}

<a
  href="/einbetten?station={station.id}"
  class="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-3 no-underline text-inherit
         hover:bg-muted/40 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
>
  <MonitorPlay class="size-4 shrink-0" aria-hidden="true" />
  <span class="flex-1 min-w-0">
    <span class="block text-sm font-medium">{t('embed.builder.fromStation')}</span>
    <span class="block text-xs text-muted-foreground">{t('monitor.embedTileSubtitle')}</span>
  </span>
  <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
</a>
</section>

<section
  id="stoerungen"
  aria-labelledby="station-disruptions-heading"
  class="scroll-mt-20 max-lg:mt-0 {section === 'disruptions' ? '' : 'hidden lg:block'}"
>
  <h3 id="station-disruptions-heading" class="max-lg:sr-only section-label text-muted-foreground flex items-center gap-1.5 mb-3">
    <TriangleAlert class="size-3.5" aria-hidden="true" />{t('monitor.tabDisruptions')}
    {#if sections.total > 0}<span class="font-medium normal-case tracking-normal">· {sections.total}</span>{/if}
  </h3>
  <StationDisruptions {sections} />
</section>
</div>

</div>
