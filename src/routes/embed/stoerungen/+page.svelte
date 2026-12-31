<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Einbettbare Störungsanzeige (aktuelle Meldungen, optional nur bestimmte
  Linien) — siehe /einbetten und #lib/embed/options.ts.
-->
<script lang="ts">
  import { cityHref, cityName } from '#lib/site/current.js'
  import { onMount } from 'svelte'
  import { page } from '$app/state'
  import EmbedBoard from '#lib/components/embed/EmbedBoard.svelte'
  import { LICENSE_HREF } from '#lib/components/embed/board.js'
  import { fetchActiveDisruptions } from '#lib/api/overview.js'
  import type { Disruption } from '#lib/types/index.js'
  import { effectiveStyle, parseEmbedOptions } from '#lib/embed/options.js'
  import { impactLines, matchesLineFilter, NOTICE_ROW_FIELDS, stripLinePrefix, type BoardRow } from '#lib/embed/rows.js'
  import { EmbedEnvironment, pollWhileVisible } from '#lib/embed/runtime.svelte.js'
  import { isRateLimited, type PollOutcome } from '#lib/embed/polling.js'
  import { displayStatus } from '#lib/disruptionLifecycle.js'
  import { localizeDisruption } from '#lib/disruptionLocalization.js'
  import { groupByNoticeType } from '#lib/noticeGroups.js'
  import { noticeType } from '#lib/noticeTypes.js'
  import { t, getLocale } from '#lib/i18n/index.js'

  const REFRESH_MS = 60_000

  // Bim-, U-Bahn- und Mix-Stil gibt es nur für Abfahrten (DISRUPTION_STYLES).
  const options = parseEmbedOptions(page.url.searchParams)
  const style = effectiveStyle('disruptions', options.style)
  const env = new EmbedEnvironment(options, style)

  let disruptions = $state<Disruption[]>([])
  let errorKey = $state<string | null>(null)
  let loaded = $state(false)
  let updatedAt = $state<Date | null>(null)
  let refreshFailed = $state(false)

  const current = $derived(
    disruptions.filter(
      (d) =>
        displayStatus(d) === 'active' &&
        (options.elevators || d.kind !== 'elevator') &&
        (options.lines.length === 0 || d.impacts.some((i) => i.line && matchesLineFilter(i.line, options.lines))),
    ),
  )
  // Quellenvermerk ÖBB, sobald eine ihrer Meldungen angezeigt wird (siehe /lizenzen).
  const extraAttribution = $derived(current.some((d) => d.provider === 'oebb') ? t('embed.attributionOebb') : null)

  const rows = $derived.by((): BoardRow[] => {
    // Akute Störungen zuerst, Aufzüge zuletzt — dieselbe Reihenfolge wie die Startseite.
    return groupByNoticeType(current, noticeType)
      .flatMap((g) => g.items)
      .map((d) => {
        const title = localizeDisruption(d, getLocale()).title
        const status = d.kind === 'elevator' ? d.kind_meta?.status : null
        const lines = impactLines(d.impacts)
        // Die Linien stehen schon als Badges davor („2: Verkehrsunfall" → „Verkehrsunfall").
        const text = stripLinePrefix(title, lines)
        return {
          key: d.id,
          lines,
          text: status ? `${text} — ${status}` : text,
          ...NOTICE_ROW_FIELDS,
          // Jede Zeile ist eine Meldung — ein Warnsymbol daran wäre doppelt.
          alert: false,
          href: cityHref(`/stoerung/${d.id}`),
        }
      })
  })

  // Der Linienfilter steht klein unter dem Titel (titleLines), nicht im Titeltext.
  const title = $derived(options.lines.length === 0 ? t('embed.disruptionsTitle', { city: cityName() }) : t('embed.disruptionsTitleFiltered'))
  const message = $derived(errorKey ? t(errorKey) : !loaded ? t('embed.loading') : null)

  async function load(): Promise<PollOutcome> {
    try {
      // Ein Abruf von /v1/overview; ohne Änderung beantwortet die API die
      // Nachfrage des Browsers mit 304 (ADR-0051).
      disruptions = await fetchActiveDisruptions()
      errorKey = null
      updatedAt = new Date()
      refreshFailed = false
    } catch (e) {
      if (isRateLimited(e)) {
        // Rate-Limit: Daten stehen lassen, keine Fehlermeldung, Poller wartet länger.
        if (updatedAt) refreshFailed = true
        return { rateLimited: true, retryAfterMs: e.retryAfterMs }
      }
      console.error('embed: fetchActiveDisruptions failed:', e)
      if (disruptions.length === 0 && !updatedAt) errorKey = 'embed.error'
      else refreshFailed = true
    } finally {
      loaded = true
    }
  }

  onMount(() => {
    const stopEnv = env.start()
    const stopPolling = pollWhileVisible(load, REFRESH_MS)
    return () => {
      stopPolling()
      stopEnv()
    }
  })
</script>

<svelte:head>
  <title>{title} · öffi</title>
</svelte:head>

<EmbedBoard
  {style}
  kind="disruptions"
  {title}
  {rows}
  departures={[]}
  maxRows={options.rows}
  ticker={[]}
  {message}
  clock={env.clock}
  homeHref={cityHref('/')}
  licenseHref={LICENSE_HREF}
  {extraAttribution}
  titleLines={options.lines}
  dark={env.dark}
  housing={options.housing}
  side={options.side}
  ubahn={options.ubahn}
  {updatedAt}
  {refreshFailed}
  autoHeight={options.height === 'auto'}
/>
