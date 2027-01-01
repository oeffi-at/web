// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Bildet API-Daten auf die Eingaben der Share-Bilder (card.ts) ab — mit
 * denselben Regeln wie die Oberfläche: Meldungstyp (#lib/noticeTypes),
 * Lebenszyklus (#lib/disruptionLifecycle), Linienfarben (#lib/lineColor).
 * Texte immer Deutsch (tMeta), wie og:title/og:description.
 */
import type { Disruption } from '#lib/types/index.js'
import type { MonitorStationDetails } from '#lib/api/monitor.js'
import { noticeType, type NoticeType } from '#lib/noticeTypes.js'
import { displayStatus } from '#lib/disruptionLifecycle.js'
import { localizeDisruption } from '#lib/disruptionLocalization.js'
import { impactLines } from '#lib/embed/rows.js'
import { lineColor, lineTextColor } from '#lib/lineColor.js'
import { sortLinesByType } from '#lib/lineOrder.js'
import { classifyMonitorLineName, isNightLine } from '#lib/lineModes.js'
import { DARK } from '#lib/tokens.js'
import { tMeta } from '#lib/i18n/index.js'
import type { DisruptionCardInput, OgLine, StationCardInput } from './card.js'

/**
 * Dark-Theme-Töne der Meldungstypen (design/tokens/color.dark.json), Symbole wie
 * NOTICE_GROUP_META (#lib/noticeGroups) als Lucide-Pfade (ISC) — rect/circle
 * dort hier als gleichwertige Pfade, weil der Bildbaum nur `path` zeichnet.
 */
export const NOTICE_TYPE_STYLE: Record<NoticeType, { accent: string; iconPaths: string[] }> = {
  acute: {
    accent: DARK.destructive,
    iconPaths: ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', 'M12 9v4', 'M12 17h.01'],
  },
  construction: {
    accent: DARK['notice-construction'],
    iconPaths: [
      'M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5', 'M14 6a6 6 0 0 1 6 6v3', 'M4 15v-3a6 6 0 0 1 6-6',
      'M3 15h18a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1z',
    ],
  },
  elevator: {
    accent: DARK['notice-elevator'],
    iconPaths: ['m18 10 2-2 2 2', 'm18 14 2 2 2-2', 'M2 19h14', 'M4 19V7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v12', 'M9 5v14'],
  },
  stop_change: {
    accent: DARK['notice-stop-change'],
    iconPaths: [
      'M19.752 11.901A7.78 7.78 0 0 0 20 10a8 8 0 0 0-16 0c0 4.993 5.539 10.193 7.399 11.799a1 1 0 0 0 1.202 0 19 19 0 0 0 .09-.077',
      'M9 10a3 3 0 1 0 6 0a3 3 0 1 0-6 0', 'm21.5 15.5-5 5', 'm21.5 20.5-5-5',
    ],
  },
  planned: {
    accent: DARK['notice-planned'],
    iconPaths: [
      'M16 14v2.2l1.6 1', 'M16 2v3', 'M21 7.338V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2h2.338', 'M3 9h5.859', 'M8 2v3',
      'M10 16a6 6 0 1 0 12 0a6 6 0 1 0-12 0',
    ],
  },
}

const ATTRIBUTION_WL = 'Datenquelle: Stadt Wien – data.wien.gv.at'
const ATTRIBUTION_OEBB = 'Quelle: ÖBB (unsereoebb.at)'

/** Einheitliche Reihenfolge wie Linienschalter und Karte (U-Bahn, Bahn, Bim, Bus, Nacht). */
function toLines(names: string[]): OgLine[] {
  return sortLinesByType(names, classifyMonitorLineName, isNightLine).map((name) => ({ name, color: lineColor(name), textColor: lineTextColor(name) }))
}

export function disruptionCardInput(d: Disruption, logo: string | null, now: number = Date.now()): DisruptionCardInput {
  const type = noticeType(d, now)
  const style = NOTICE_TYPE_STYLE[type]
  const status = displayStatus(d, now)
  const lines = impactLines(d.impacts)
  return {
    title: localizeDisruption(d, 'de-AT').title,
    typeLabel: tMeta(`noticeTypeLabel.${type}`),
    categoryLabel: d.category?.title ?? null,
    accent: style.accent,
    iconPaths: style.iconPaths,
    statusLabel: tMeta(`status.${status}`),
    // ÖBB-Meldungen ohne Linienangabe zeigen das ÖBB-Kürzel wie die Listen.
    lines: lines.length > 0 ? toLines(lines) : d.provider === 'oebb' ? [{ name: 'ÖBB', color: '#e2001a' }] : [],
    attribution: d.provider === 'oebb' ? ATTRIBUTION_OEBB : ATTRIBUTION_WL,
    logo,
  }
}

export function stationCardInput(details: MonitorStationDetails, logo: string | null): StationCardInput {
  return {
    name: details.station.name,
    kicker: 'Haltestelle · Live-Abfahrten',
    lines: toLines(details.platforms.map((p) => p.line_name)),
    attribution: ATTRIBUTION_WL,
    logo,
  }
}
