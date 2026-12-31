// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { StatusNotice } from '#lib/server/statusPageNotices.js'

export type { StatusNotice }

/**
 * Wartungen und Meldungen von status.öffi.at, über den eigenen Server
 * (src/routes/statusseite.json). Liefert bei jedem Fehler [] — ein fehlender
 * Hinweis darf die Seite nicht stören.
 */
export async function fetchStatusNotices(fetchFn: typeof fetch = fetch): Promise<StatusNotice[]> {
  try {
    const res = await fetchFn('/statusseite.json', { headers: { accept: 'application/json' } })
    if (!res.ok) return []
    const body = await res.json()
    return Array.isArray(body?.notices) ? body.notices : []
  } catch {
    return []
  }
}
