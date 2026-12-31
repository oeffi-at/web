// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Wartungen der öffentlichen Statusseite (status.öffi.at) für den
// Hinweis oben auf öffi.at.
//
// Quelle ist der öffentliche RSS-Feed `/rss.xml` der Statusseite. Er enthält
// Störungen und Wartungen der letzten 90 Tage sowie angekündigte Wartungen.
// Ein Wartungseintrag sieht so aus:
//
//   <item>
//     <title>[Maintenance] Wartungsarbeiten an der Schnittstelle</title>
//     <link>https://status.xn--ffi-rna.at/maintenances/1</link>
//     <guid isPermaLink="false">maintenance-1</guid>
//     <pubDate>Fri, 04 Dec 2026 21:00:00 GMT</pubDate>
//     <description><![CDATA[Status: READY
//   Scheduled: Fri, 04 Dec 2026 21:00:00 GMT → Sat, 05 Dec 2026 00:00:00 GMT
//   Affected: All monitors
//
//   Freitext der Wartung (Markdown)]]></description>
//   </item>
//
// Übernommen werden nur Wartungen, die gerade laufen oder in den nächsten
// Tagen beginnen. Störungen bleiben auf der Statusseite.
//
// Der Browser darf den Feed nicht direkt laden (kein CORS), deshalb holt ihn
// der Frontend-Server und gibt eine schlanke Form unter /statusseite.json
// weiter.
//
// Bewusst ohne `#lib`-Importe: node --test lädt die Datei direkt.

/** Wie weit im Voraus eine geplante Wartung angekündigt wird. */
export const ANNOUNCE_DAYS = 7

export interface StatusNotice {
  id: string
  /** Läuft die Wartung gerade oder ist sie angekündigt? */
  phase: 'active' | 'scheduled'
  title: string
  /** Klartext, Markdown-Auszeichnung entfernt. */
  text: string
  /** ISO-8601 (UTC). */
  start: string
  end: string | null
  /** Detailseite der Wartung auf der Statusseite. */
  url: string
}

const MAX_TITLE = 200
const MAX_TEXT = 1000
// Status einer Wartung: READY (geplant), ONGOING, COMPLETED, CANCELLED.
const HIDDEN_STATUS = new Set(['COMPLETED', 'CANCELLED'])

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

function decodeXml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')
}

function tag(xml: string, name: string): string {
  const match = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`))
  return match ? decodeXml(match[1]).trim() : ''
}

/**
 * Markdown der Statusseite als schlichter Text. Das Frontend rendert ohnehin nur
 * Text, nie HTML; hier fallen nur die gängigen Zeichen weg.
 */
export function markdownToPlainText(markdown: string): string {
  return markdown
    .replace(/\r\n?/g, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]{0,3}>[ \t]?/gm, '')
    .replace(/^[ \t]*[-*+][ \t]+/gm, '• ')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[^\w*])[*_]([^*_\n]+)[*_](?=[^\w*]|$)/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function toIso(value: string): string | null {
  const ms = Date.parse(value)
  return Number.isNaN(ms) ? null : new Date(ms).toISOString()
}

/** Kopfzeilen (`Status: …`, `Scheduled: … → …`) und Freitext trennen. */
function parseDescription(description: string) {
  const lines = description.replace(/\r\n?/g, '\n').split('\n')
  let status = ''
  let start: string | null = null
  let end: string | null = null
  let i = 0
  for (; i < lines.length; i++) {
    const line = lines[i].trim()
    if (line === '') break
    const header = line.match(/^(Status|Scheduled|Affected):\s*(.*)$/)
    if (!header) break
    if (header[1] === 'Status') status = header[2].trim().toUpperCase()
    if (header[1] === 'Scheduled') {
      const [from, to] = header[2].split(/\s*(?:→|->)\s*/)
      start = from ? toIso(from) : null
      end = to ? toIso(to) : null
    }
  }
  return { status, start, end, text: lines.slice(i).join('\n').trim() }
}

function sameOrigin(url: string, base: string): boolean {
  try {
    return new URL(url).origin === new URL(base).origin
  } catch {
    return false
  }
}

/**
 * RSS-Feed der Statusseite → Wartungshinweise für öffi.at. Laufende Wartungen
 * zuerst, dann angekündigte (früheste zuerst). Kaputte Einträge fallen weg.
 */
export function noticesFromFeed(xml: string, statusPageUrl: string, now: Date = new Date()): StatusNotice[] {
  if (typeof xml !== 'string') return []
  const nowMs = now.getTime()
  const horizon = nowMs + ANNOUNCE_DAYS * 86_400_000
  const notices: StatusNotice[] = []

  for (const [, item] of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)) {
    const guid = tag(item, 'guid')
    if (!/^maintenance-\d+$/.test(guid)) continue

    const parsed = parseDescription(tag(item, 'description'))
    if (HIDDEN_STATUS.has(parsed.status)) continue
    const start = parsed.start ?? toIso(tag(item, 'pubDate'))
    if (!start) continue
    const startMs = Date.parse(start)
    const endMs = parsed.end ? Date.parse(parsed.end) : null
    if (endMs !== null && endMs <= nowMs) continue
    if (startMs > horizon) continue

    const title = clip(tag(item, 'title').replace(/^\[[^\]]*\]\s*/, ''), MAX_TITLE)
    if (!title) continue
    const link = tag(item, 'link')

    notices.push({
      id: guid,
      phase: parsed.status === 'ONGOING' || startMs <= nowMs ? 'active' : 'scheduled',
      title,
      text: clip(markdownToPlainText(parsed.text), MAX_TEXT),
      start,
      end: parsed.end,
      url: sameOrigin(link, statusPageUrl) ? link : statusPageUrl,
    })
  }

  return notices.sort((a, b) => {
    if (a.phase !== b.phase) return a.phase === 'active' ? -1 : 1
    return a.start.localeCompare(b.start)
  })
}

export interface FetchStatusNoticesOptions {
  statusPageUrl: string
  fetchFn?: typeof fetch
  timeoutMs?: number
}

/**
 * Holt die Wartungen von der Statusseite. Wirft nie: ist sie nicht
 * erreichbar, gibt es keine Hinweise, und die Seite läuft normal weiter.
 */
export async function fetchStatusNotices({
  statusPageUrl,
  fetchFn = fetch,
  timeoutMs = 4000,
}: FetchStatusNoticesOptions): Promise<StatusNotice[]> {
  const url = new URL('rss.xml', statusPageUrl)
  try {
    const res = await fetchFn(url, {
      headers: { accept: 'application/rss+xml, application/xml;q=0.9' },
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok) {
      console.error(`status page notices: HTTP ${res.status} from ${url.host}`)
      return []
    }
    return noticesFromFeed(await res.text(), statusPageUrl)
  } catch (cause) {
    console.error('status page notices: fetch failed:', cause instanceof Error ? cause.message : cause)
    return []
  }
}
