// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Zeitangabe für Wartungshinweise von der Statusseite, immer in Wiener Zeit
// (die Wartung betrifft den Dienst in Wien, nicht die Zeitzone des Geräts).
// Ohne `#lib`-Importe, damit node --test die Datei direkt laden kann.

export interface NoticeTimeLabels {
  /** z. B. 'heute', 'today' */
  today: string
  tomorrow: string
  /** Platzhalter {{start}} und {{end}} */
  range: string
  /** Platzhalter {{end}} */
  until: string
  /** Platzhalter {{start}} */
  from: string
}

const ZONE = 'Europe/Vienna'

function dayKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '')
}

/**
 * „heute, 22:00“, „morgen, 01:00“ oder „Mo., 08.12., 22:00“ — relativ zu `now`.
 */
export function formatNoticeMoment(date: Date, now: Date, locale: string, labels: Pick<NoticeTimeLabels, 'today' | 'tomorrow'>): string {
  const time = new Intl.DateTimeFormat(locale, { timeZone: ZONE, hour: '2-digit', minute: '2-digit' }).format(date)
  const key = dayKey(date)
  if (key === dayKey(now)) return `${labels.today}, ${time}`
  if (key === dayKey(new Date(now.getTime() + 86_400_000))) return `${labels.tomorrow}, ${time}`
  const day = new Intl.DateTimeFormat(locale, { timeZone: ZONE, weekday: 'short', day: '2-digit', month: '2-digit' }).format(date)
  return `${day}, ${time}`
}

/**
 * Zeitraum einer Wartung. Laufende Wartungen nennen nur das Ende, geplante
 * Beginn und Ende; endet sie am selben Tag, steht beim Ende nur die Uhrzeit.
 * Ohne verwertbare Zeiten: leerer String.
 */
export function formatNoticeWindow(
  notice: { phase: 'active' | 'scheduled'; start: string | null; end: string | null },
  now: Date,
  locale: string,
  labels: NoticeTimeLabels,
): string {
  const start = notice.start ? new Date(notice.start) : null
  const end = notice.end ? new Date(notice.end) : null
  const valid = (d: Date | null): d is Date => d !== null && !Number.isNaN(d.getTime())

  if (notice.phase === 'active') {
    return valid(end) ? fill(labels.until, { end: formatNoticeMoment(end, now, locale, labels) }) : ''
  }
  if (!valid(start)) return ''
  const startText = formatNoticeMoment(start, now, locale, labels)
  if (!valid(end)) return fill(labels.from, { start: startText })
  const endText = dayKey(end) === dayKey(start)
    ? new Intl.DateTimeFormat(locale, { timeZone: ZONE, hour: '2-digit', minute: '2-digit' }).format(end)
    : formatNoticeMoment(end, now, locale, labels)
  return fill(labels.range, { start: startText, end: endText })
}
