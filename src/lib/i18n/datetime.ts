// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { getLocale } from './state.svelte'
import { t } from './state.svelte'

export type UpdateStatus = 'ok' | 'stale' | 'error'

type TimeInput = string | Date | null | undefined

function toDate(ts: TimeInput): Date | null {
  if (!ts) return null
  const d = typeof ts === 'string' ? new Date(ts) : ts
  return Number.isNaN(d.getTime()) ? null : d
}

/** ISO-8601-Zeitstempel → lokalisiertes Datum + Uhrzeit via Intl.DateTimeFormat. */
export function formatDateTime(ts: TimeInput): string {
  const d = toDate(ts)
  if (!d) return '–'
  return new Intl.DateTimeFormat(getLocale(), {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(d)
}

/** ISO-8601-Zeitstempel → lokalisiertes Datum (ohne Uhrzeit). */
export function formatDate(ts: TimeInput): string {
  const d = toDate(ts)
  if (!d) return '–'
  return new Intl.DateTimeFormat(getLocale(), {
    day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(d)
}

/** ISO-8601-Zeitstempel → lokalisierte relative Zeit via Intl.RelativeTimeFormat. */
export function formatRelative(ts: TimeInput): string {
  const d = toDate(ts)
  if (!d) return '–'
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000)
  // Ein reines Datum ohne Hinweis, dass es in der Zukunft liegt, las sich
  // wie ein (falscher) Zeitpunkt in der Vergangenheit — betrifft vor allem
  // Aufzugsmeldungen, deren `start_time` der nächste geplante Wartungs-
  // termin ist, nicht der Beginn der aktuellen Störung.
  if (diffSec < 0) return t('datetime.upcoming', { date: formatDate(d) })
  if (diffSec < 60) return t('datetime.justNow')

  const rtf = new Intl.RelativeTimeFormat(getLocale(), { numeric: 'auto' })
  if (diffSec < 3600)   return rtf.format(-Math.floor(diffSec / 60), 'minute')
  if (diffSec < 86400)  return rtf.format(-Math.floor(diffSec / 3600), 'hour')
  if (diffSec < 604800) return rtf.format(-Math.floor(diffSec / 86400), 'day')
  return formatDate(d)
}

/** Datenstand-Zeile: absolute Zeit + relative Zeit in Klammern. */
/**
 * Kurzform für die Statuszeile der Startseite: am selben Tag nur die Uhrzeit,
 * sonst Datum und Uhrzeit, jeweils ohne Sekunden, dazu die relative Angabe.
 */
export function formatUpdateTime(ts: TimeInput): string {
  const d = toDate(ts)
  if (!d) return '–'
  const sameDay = d.toDateString() === new Date().toDateString()
  const abs = new Intl.DateTimeFormat(getLocale(), {
    ...(sameDay ? {} : { day: '2-digit', month: '2-digit' }),
    hour: '2-digit', minute: '2-digit',
  }).format(d)
  return `${abs} (${formatRelative(d)})`
}

export function formatUpdateTimestamp(ts: TimeInput): string {
  const d = toDate(ts)
  if (!d) return '–'
  const abs = new Intl.DateTimeFormat(getLocale(), {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(d)
  return `${abs} (${formatRelative(d)})`
}
