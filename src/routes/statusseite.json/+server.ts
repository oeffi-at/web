// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { RequestHandler } from './$types'
import { json } from '@sveltejs/kit'
import { STATUS_PAGE_URL } from '#lib/statusPage.js'
import { memoizeAsync } from '#lib/server/memo.js'
import { fetchStatusNotices } from '#lib/server/statusPageNotices.js'

// Wartungen von status.öffi.at (RSS-Feed) für den Hinweis im
// Seitenkopf. Der Feed erlaubt keinen Abruf aus dem Browser (kein CORS),
// deshalb holt der Frontend-Server die Daten und gibt sie hier weiter.
export const prerender = false

// Eine Minute im Prozess: alle Besucher teilen sich einen Abruf des Feeds.
// Fehlschläge liefert fetchStatusNotices als [] und werden ebenfalls eine
// Minute gehalten, damit ein Ausfall der Statusseite nicht jede Anfrage
// verzögert.
const CACHE_SECONDS = 60
const getNotices = memoizeAsync(() => fetchStatusNotices({ statusPageUrl: STATUS_PAGE_URL }), {
  ttlMs: CACHE_SECONDS * 1000,
})

export const GET: RequestHandler = async () => {
  const notices = await getNotices()
  return json(
    { notices },
    { headers: { 'Cache-Control': `public, max-age=${CACHE_SECONDS}` } },
  )
}
