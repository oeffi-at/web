// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { JSDOM } from 'jsdom'
import DOMPurify from 'dompurify'
import type { Handle } from '@sveltejs/kit/hooks'
import { building, dev } from '$app/env'
import { setServerPurifier } from '#lib/sanitize.js'
import { allowFraming, isEmbedPath, isEmbedPreviewPath } from '#lib/embed/framing.js'
import { compressResponse } from '#lib/server/compress.js'
import { readOperator } from '#lib/server/operator.js'

// Der gebaute Server startet nicht ohne Betreiberangaben: Ein Impressum ohne
// Namen soll nie online gehen.
if (!building && !dev) readOperator()

// DOMPurify braucht ein DOM. Im Browser bindet es sich selbst an `window`,
// auf dem Server bekommt es hier ein jsdom-Fenster — sonst lieferte
// sanitizeHtml serverseitig einen leeren String, und /stoerung/[id] (die
// einzige dynamisch gerenderte Route) zeigte News-Meldungen ohne Textkörper.
//
// Die Instanz entsteht hier statt in sanitize.ts, damit `jsdom` in keinem
// Modul steht, das der Client-Build erreicht: hooks.server.ts ist per
// SvelteKit-Konvention serverseitig und wird beim Serverstart wie beim
// Prerendering geladen.
//
// Ein einziges Fenster für alle Anfragen ist unbedenklich: sanitize() ist
// synchron und Node einfädig, zwischen Requests kann sich nichts verschränken.
setServerPurifier(DOMPurify(new JSDOM('').window))

/**
 * Einbettbare Anzeigen (/embed/...) dürfen — anders als jede andere Seite —
 * in fremden Seiten als iframe erscheinen; siehe #lib/embed/framing.ts.
 */
export const handle: Handle = async ({ event, resolve }) => {
  const response = await resolve(event)
  if (isEmbedPath(event.url.pathname)) {
    const csp = response.headers.get('content-security-policy')
    // Die Konfigurator-Vorschau (Platzhalterdaten) darf nur öffi.at selbst einrahmen.
    const scope = isEmbedPreviewPath(event.url.pathname) ? 'self' : 'any'
    if (csp) response.headers.set('content-security-policy', allowFraming(csp, scope))
    response.headers.set('x-robots-tag', 'noindex')
  }
  // Beim Vorrendern nie: adapter-node legt daraus selbst .br/.gz-Dateien an.
  return building ? response : compressResponse(event.request, response)
}
