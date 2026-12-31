// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Overview } from '#lib/api/overview.js'

/**
 * Serverseitiger Abruf von GET /v1/overview für das Rendern der Startseite
 * (oeffi-api ADR-0051).
 *
 * - Die letzte Antwort bleibt `FRESH_MS` im Prozess; alle Besucher teilen
 *   sie. So fragt der Frontend-Server die API höchstens alle 10 s, egal wie
 *   viele Menschen die Seite öffnen (alle SSR-Abrufe kommen von einer IP).
 * - Danach fragt er mit `If-None-Match`; bei 304 bleibt die Antwort gültig.
 * - Ist die API nicht erreichbar, liefert er die letzte bekannte Antwort
 *   (`stale: true`), höchstens `MAX_STALE_MS` alt; sonst `null`, und die
 *   Seite lädt wie früher im Browser.
 * - Nach einem Fehlschlag fragt er `FRESH_MS` lang nicht erneut.
 * - Gleichzeitige Anfragen teilen sich einen laufenden Abruf.
 */
export const FRESH_MS = 10_000
export const MAX_STALE_MS = 30 * 60_000
const TIMEOUT_MS = 4_000

export interface ServerOverview {
  overview: Overview
  /** Wann die API diesen Stand zuletzt bestätigt hat (ms). */
  confirmedAt: number
  /** Die API war beim letzten Versuch nicht erreichbar. */
  stale: boolean
}

interface Entry {
  overview: Overview
  etag: string | null
  confirmedAt: number
}

export function createOverviewSource(options: { apiBase: string; now?: () => number }) {
  const now = options.now ?? Date.now
  const url = `${options.apiBase.replace(/\/$/, '')}/v1/overview`
  let entry: Entry | null = null
  let pending: Promise<ServerOverview | null> | null = null
  /**
   * Letzter Fehlschlag: `FRESH_MS` lang nicht erneut fragen. Sonst wartete bei
   * einer hängenden API jeder Aufruf der Startseite bis zum Timeout, obwohl
   * ein alter Stand bereitliegt (oder die API /v1/overview gar nicht kennt).
   */
  let failedAt: number | null = null

  async function refresh(fetchFn: typeof fetch): Promise<ServerOverview | null> {
    try {
      const response = await fetchFn(url, {
        headers: { accept: 'application/json', ...(entry?.etag ? { 'if-none-match': entry.etag } : {}) },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (response.status === 304 && entry) {
        entry = { ...entry, confirmedAt: now() }
      } else if (response.ok) {
        const body = (await response.json()) as { data: Overview }
        entry = { overview: body.data, etag: response.headers.get('etag'), confirmedAt: now() }
      } else {
        throw new Error(`GET /v1/overview: HTTP ${response.status}`)
      }
      failedAt = null
      return { overview: entry.overview, confirmedAt: entry.confirmedAt, stale: false }
    } catch (e) {
      console.error('overview fetch failed:', e)
      failedAt = now()
      return staleOrNull()
    }
  }

  function staleOrNull(): ServerOverview | null {
    if (entry && now() - entry.confirmedAt <= MAX_STALE_MS) {
      return { overview: entry.overview, confirmedAt: entry.confirmedAt, stale: true }
    }
    return null
  }

  return function getOverview(fetchFn: typeof fetch = fetch): Promise<ServerOverview | null> {
    if (entry && now() - entry.confirmedAt < FRESH_MS) {
      return Promise.resolve({ overview: entry.overview, confirmedAt: entry.confirmedAt, stale: false })
    }
    if (failedAt !== null && now() - failedAt < FRESH_MS) return Promise.resolve(staleOrNull())
    pending ??= refresh(fetchFn).finally(() => {
      pending = null
    })
    return pending
  }
}
