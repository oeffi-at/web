<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Einbettbare Abfahrtsanzeige einer Haltestelle — siehe /einbetten für den
  Konfigurator und #lib/embed/options.ts für alle URL-Parameter.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import { onMount } from 'svelte'
  import { page } from '$app/state'
  import EmbedBoard from '#lib/components/embed/EmbedBoard.svelte'
  import { LICENSE_HREF } from '#lib/components/embed/board.js'
  import {
    fetchMonitorDepartures,
    fetchMonitorStation,
    fetchMonitorStationDisruptions,
    fetchStationTimetable,
    MonitorUnavailableError,
    type MonitorDepartures,
    type TimetableDeparture,
  } from '#lib/api/monitor.js'
  import type { Disruption } from '#lib/types/index.js'
  import { departuresRefreshMs, isTimetableStyle, parseEmbedOptions } from '#lib/embed/options.js'
  import { platformRows, departureRowsWithTrains, matchesLineFilter, impactLines } from '#lib/embed/rows.js'
  import { EmbedEnvironment, pollWhileVisible } from '#lib/embed/runtime.svelte.js'
  import { isDue, isRateLimited, MAX_BACKOFF_MS, type PollOutcome } from '#lib/embed/polling.js'
  import { showsLine } from '#lib/embed/lineRules.js'
  import { classifyMonitorLineName } from '#lib/lineModes.js'
  import { monitorAlertBuckets } from '#lib/disruptionLifecycle.js'
  import { localizeDisruption } from '#lib/disruptionLocalization.js'
  import { stationIdFromParam, stationPath } from '#lib/stationPath.js'
  import { t, getLocale } from '#lib/i18n/index.js'

  const options = parseEmbedOptions(page.url.searchParams)
  const REFRESH_MS = departuresRefreshMs(options.style)
  const stationId = stationIdFromParam(page.params.station ?? '')
  const env = new EmbedEnvironment(options, options.style)

  let stationName = $state<string | null>(null)
  let departures = $state<MonitorDepartures | null>(null)
  let alerts = $state<Disruption[]>([])
  /** i18n-Schlüssel des aktuellen Fehlers, `null` = keiner. */
  let errorKey = $state<string | null>(null)
  let loaded = $state(false)
  /** Letzter erfolgreicher Abruf; schlägt ein späterer fehl, bleiben die Daten stehen und die Fußzeile warnt. */
  let updatedAt = $state<Date | null>(null)
  let refreshFailed = $state(false)
  /** Züge der ÖBB aus dem Soll-Fahrplan, nur für die Stile mit Uhrzeiten (Bahnhof, Flughafen). */
  let trains = $state<TimetableDeparture[]>([])

  const nowRelevant = $derived(monitorAlertBuckets(alerts).nowRelevant)
  const relevantAlerts = $derived(
    nowRelevant.filter((d) => {
      const lines = impactLines(d.impacts)
      if (lines.length === 0) return options.lines.length === 0
      return lines.some(
        (l) => matchesLineFilter(l, options.lines) && showsLine(options.style, l, classifyMonitorLineName),
      )
    }),
  )
  const alertLines = $derived(new Set(relevantAlerts.flatMap((d) => impactLines(d.impacts))))
  const ticker = $derived(
    options.alerts
      ? relevantAlerts.map((d) => ({ text: localizeDisruption(d, getLocale()).title, lines: impactLines(d.impacts) }))
      : [],
  )

  const homeHref = $derived(
    stationId !== null ? cityHref(stationPath({ id: stationId, name: stationName ?? '' })) : cityHref('/abfahrtsmonitor'),
  )
  const rows = $derived.by(() => {
    if (!departures) return []
    // Bim- und U-Bahn-Stil zeigen nur „ihre" Linien, wie die echten Anzeiger.
    return platformRows(departures.platforms, { lines: options.lines, alertLines, href: homeHref }).filter((r) =>
      showsLine(options.style, r.lines[0], classifyMonitorLineName),
    )
  })
  /** Eine Zeile je Abfahrt, nur für die Stile mit Uhrzeiten (Bahnhof, Flughafen). */
  const departureList = $derived.by(() => {
    if (!isTimetableStyle(options.style) || (!departures && trains.length === 0)) return []
    // Countdown der Züge ab dem letzten Abruf; der läuft alle 20 s.
    const now = updatedAt?.getTime() ?? Date.now()
    return departureRowsWithTrains(departures?.platforms ?? [], trains, now, { lines: options.lines, alertLines }).filter(
      (d) => showsLine(options.style, d.line, classifyMonitorLineName),
    )
  })
  /** Soll-Fahrplan der ÖBB steht unter CC BY 4.0: Namensnennung in der Fußzeile, solange Züge zu sehen sind. */
  const extraAttribution = $derived(departureList.some((d) => d.fromTimetable) ? t('embed.attributionOebbTimetable') : null)
  const message = $derived(
    errorKey ? t(errorKey) : !loaded ? t('embed.loading') : null,
  )
  const title = $derived(stationName ?? t('embed.departuresTitle'))

  /**
   * Störungen ändern sich langsam und die API cached sie 30 s — es genügt ein
   * Abruf pro Minute statt bei jedem Abfahrtszyklus (20 s).
   */
  const ALERTS_REFRESH_MS = 60_000
  let alertsAt: number | null = null
  /** Nach einem 429 auf den Störungen: bis dahin kein Störungsabruf — die Abfahrten laufen unabhängig weiter. */
  let alertsBlockedUntil = 0

  async function loadAlerts(): Promise<void> {
    const now = Date.now()
    if (stationId === null || now < alertsBlockedUntil || !isDue(alertsAt, now, ALERTS_REFRESH_MS)) return
    try {
      alerts = await fetchMonitorStationDisruptions(stationId)
      alertsAt = Date.now()
    } catch (e) {
      // Bei 429 bleiben die zuletzt gezeigten Hinweise stehen; sonst wie bisher leeren.
      if (isRateLimited(e)) alertsBlockedUntil = now + Math.min(MAX_BACKOFF_MS, Math.max(e.retryAfterMs ?? 0, ALERTS_REFRESH_MS))
      else alerts = []
    }
  }

  async function loadDepartures(): Promise<PollOutcome> {
    if (stationId === null) return
    try {
      const result = await fetchMonitorDepartures(stationId)
      if (result === null) {
        errorKey = 'embed.stationNotFound'
      } else {
        departures = result
        stationName = result.station.name
        errorKey = null
        updatedAt = new Date()
        refreshFailed = false
      }
    } catch (e) {
      // Ein kurzer Aussetzer soll nicht die zuletzt bekannten Abfahrten löschen —
      // sie bleiben stehen, die Fußzeile zeigt aber, dass sie nicht aktuell sind.
      if (isRateLimited(e)) {
        // Rate-Limit: keine Fehlermeldung, nur die Fußzeilenmarkierung; der Poller wartet länger.
        if (departures) refreshFailed = true
        return { rateLimited: true, retryAfterMs: e.retryAfterMs }
      }
      console.error('embed: fetchMonitorDepartures failed:', e)
      if (!departures) errorKey = e instanceof MonitorUnavailableError ? 'embed.liveUnavailable' : 'embed.error'
      else refreshFailed = true
    }
  }

  /**
   * Der Fahrplan ändert sich nicht: alle 5 Minuten die nächsten drei Stunden
   * genügt. Fehlt der Endpunkt oder die Haltestelle (404) oder schlägt der
   * Abruf fehl, bleibt die Tafel wie ohne Züge (bzw. mit den zuletzt geladenen).
   */
  const TRAINS_REFRESH_MS = 5 * 60_000
  let trainsAt: number | null = null

  async function loadTrains(): Promise<void> {
    const now = Date.now()
    if (stationId === null || !isTimetableStyle(options.style) || !isDue(trainsAt, now, TRAINS_REFRESH_MS)) return
    trainsAt = now
    try {
      const timetable = await fetchStationTimetable(stationId, { operator: 'oebb', duration_minutes: 180, limit: 40 })
      trains = timetable?.departures ?? []
    } catch {
      // Züge sind eine Ergänzung: ohne sie läuft die Tafel normal weiter.
    }
  }

  async function load(): Promise<PollOutcome> {
    // Nur ein 429 auf den Abfahrten verlängert den Takt; die Störungen haben ihre eigene Pause.
    const [, departuresOutcome] = await Promise.all([loadAlerts(), loadDepartures(), loadTrains()])
    // Erster Abruf im Rate-Limit: weiter „Lädt …“ statt einer leeren Tafel.
    if (departures || errorKey || !departuresOutcome) loaded = true
    return departuresOutcome
  }

  onMount(() => {
    const stopEnv = env.start()
    if (stationId === null) {
      errorKey = 'embed.stationNotFound'
      return stopEnv
    }
    // Stammdaten zuerst, damit der Name schon steht, falls die
    // Live-Schnittstelle der Wiener Linien gerade nicht antwortet.
    void fetchMonitorStation(stationId)
      .then((details) => {
        if (details && !stationName) stationName = details.station.name
      })
      .catch(() => {})
    const stopPolling = pollWhileVisible(load, REFRESH_MS)
    return () => {
      stopPolling()
      stopEnv()
    }
  })
</script>

<svelte:head>
  <title>{title} · {t('embed.departuresTitle')} · öffi</title>
</svelte:head>

<EmbedBoard
  style={options.style}
  kind="departures"
  {title}
  {rows}
  departures={departureList}
  maxRows={options.rows}
  {ticker}
  {message}
  clock={env.clock}
  {homeHref}
  licenseHref={LICENSE_HREF}
  {extraAttribution}
  titleLines={[]}
  dark={env.dark}
  housing={options.housing}
  side={options.side}
  ubahn={options.ubahn}
  {updatedAt}
  {refreshFailed}
  autoHeight={options.height === 'auto'}
/>
