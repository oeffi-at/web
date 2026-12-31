<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Vorschau des Konfigurators (/einbetten), solange keine Haltestelle gewählt
  ist: dieselbe Darstellung wie /embed/abfahrten/[station], aber mit
  Platzhalterdaten und „Haltestelle auswählen" als Titel und Laufschrift.
  Nicht einbettbar — hooks.server.ts und server.js erlauben das Einrahmen
  nur von öffi.at selbst (siehe #lib/embed/framing.ts).
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import { page } from '$app/state'
  import EmbedBoard from '#lib/components/embed/EmbedBoard.svelte'
  import { LICENSE_HREF } from '#lib/components/embed/board.js'
  import type { MonitorPlatform } from '#lib/api/monitor.js'
  import { parseEmbedOptions } from '#lib/embed/options.js'
  import { platformRows, departureRowsWithTrains, type TrainDepartureLike } from '#lib/embed/rows.js'
  import { EmbedEnvironment } from '#lib/embed/runtime.svelte.js'
  import { showsLine } from '#lib/embed/lineRules.js'
  import { classifyMonitorLineName } from '#lib/lineModes.js'
  import { t } from '#lib/i18n/index.js'

  const options = parseEmbedOptions(page.url.searchParams)
  const env = new EmbedEnvironment(options, options.style)

  /**
   * Platzhalter-Steige: je zwei U-Bahn-, Bim- und Buslinien, damit jeder Stil etwas zeigt.
   * Klimatisiert gemischt (alle / nur die nächste / unbekannt), damit die Vorschau die
   * Schneeflocke an der nächsten Abfahrt mit und ohne Klimaanlage zeigt.
   */
  function demoPlatforms(destination: string): MonitorPlatform[] {
    const now = Date.now()
    const at = (minutes: number) => new Date(now + minutes * 60_000).toISOString()
    type Klima = 'alle' | 'nächste' | 'unbekannt'
    const steig = (id: number, line: string, direction: string, label: string | null, minutes: number[], klima: Klima): MonitorPlatform => ({
      id,
      rbl: id,
      line_name: line,
      direction,
      platform_label: label,
      departures: minutes.map((m, i) => ({
        towards: destination,
        barrier_free: true,
        air_conditioned: klima === 'alle' || (klima === 'nächste' && i === 0) ? true : null,
        countdown: m,
        time_planned: at(m),
        // Eine Abfahrt ohne Echtzeit, damit Bahnhof und Flughafen „laut Fahrplan" zeigen.
        time_real: id === 6 && i === 1 ? null : at(m),
      })),
    })
    return [
      steig(1, 'U1', 'H', '1', [2, 7], 'alle'),
      steig(2, 'U1', 'R', '2', [4, 9], 'nächste'),
      steig(3, 'U4', 'H', '1', [3, 8], 'unbekannt'),
      steig(4, '1', 'H', null, [1, 11], 'alle'),
      steig(5, '71', 'R', null, [5, 15], 'nächste'),
      steig(6, '13A', 'H', null, [6, 14], 'unbekannt'),
    ]
  }

  /** Ein Zug laut Fahrplan, damit Bahnhof und Flughafen Zugnummer und „über“-Halte zeigen. */
  function demoTrains(destination: string, stop: string): TrainDepartureLike[] {
    const at = new Date(Math.ceil((Date.now() + 12 * 60_000) / 60_000) * 60_000)
    // time_planned wie von der API: Wiener Ortszeit mit Offset (die Anzeige liest HH:MM direkt).
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(at)
        .map((p) => [p.type, p.value]),
    )
    const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute)
    const offset = Math.round((wall - at.getTime()) / 3_600_000)
    const time = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00+${String(offset).padStart(2, '0')}:00`
    return [
      { time_planned: time, line: 'REX62', operator: 'oebb', towards: destination, platform: '3', train_number: 'REX 2012', via: [`${stop} 1`, `${stop} 2`, `${stop} 3`] },
    ]
  }

  const title = $derived(t('embed.pickStation'))
  const rows = $derived(
    platformRows(demoPlatforms(t('embed.demoDestination')), { lines: options.lines, alertLines: new Set(), href: null }).filter(
      (r) => showsLine(options.style, r.lines[0], classifyMonitorLineName),
    ),
  )
  const departures = $derived(
    departureRowsWithTrains(
      demoPlatforms(t('embed.demoDestination')),
      demoTrains(t('embed.demoDestination'), t('embed.demoStop')),
      Date.now(),
      { lines: options.lines, alertLines: new Set() },
    ).filter((d) => showsLine(options.style, d.line, classifyMonitorLineName)),
  )
  const ticker = $derived([{ text: t('embed.pickStation'), lines: [] }])

  onMount(() => env.start())
</script>

<svelte:head>
  <title>{title} · öffi</title>
</svelte:head>

<EmbedBoard
  style={options.style}
  kind="departures"
  {title}
  {rows}
  {departures}
  maxRows={options.rows}
  {ticker}
  message={null}
  clock={env.clock}
  homeHref="/einbetten"
  licenseHref={LICENSE_HREF}
  extraAttribution={departures.some((d) => d.fromTimetable) ? t('embed.attributionOebbTimetable') : null}
  titleLines={[]}
  dark={env.dark}
  housing={options.housing}
  side={options.side}
  ubahn={options.ubahn}
  updatedAt={null}
  refreshFailed={false}
  autoHeight={options.height === 'auto'}
/>
