// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import DOMPurify from 'dompurify'
import { PUBLIC_API_BASE } from '$app/env/public'

type Purifier = ReturnType<typeof DOMPurify>

let mediaOrigin: string | null = null
try {
  mediaOrigin = new URL(PUBLIC_API_BASE).origin
} catch {
  mediaOrigin = null
}

const hooked = new WeakSet<Purifier>()

/** Hängt die beiden Feed-spezifischen Hooks an eine DOMPurify-Instanz — je
    Instanz genau einmal (Browser-Default-Export und Server-Instanz sind
    verschieden, brauchen aber dieselben Hooks). */
function installHooks(purifier: Purifier) {
  if (hooked.has(purifier)) return
  hooked.add(purifier)
  // Bilder aus WL/ÖBB-HTML nur vom eigenen API-Host zulassen – keine
  // ungeplanten Remote Images/Third-Party-Requests über eingebettetes HTML.
  purifier.addHook('uponSanitizeAttribute', (node, data) => {
    if (data.attrName !== 'src' || node.nodeName !== 'IMG') return
    if (!mediaOrigin) {
      data.keepAttr = false
      return
    }
    try {
      const url = new URL(data.attrValue, mediaOrigin)
      data.keepAttr = url.origin === mediaOrigin
      // oeffi-api liefert src relativ (MEDIA_URL_PREFIX='/v1/media/', siehe
      // dessen env.ts) – domainunabhängig gespeichert, damit ein
      // API-Domainwechsel kein Daten-Rewrite braucht. Der Browser löst das
      // aber gegen die aktuelle Seiten-Origin auf (hier: das Frontend), wo
      // es nichts gibt. Erst hier, nach der Origin-Prüfung oben, auf die
      // absolute API-URL schreiben.
      if (data.keepAttr) {
        data.attrValue = url.href
      }
    } catch {
      data.keepAttr = false
    }
  })
  // externe Links aus Feed-HTML dürfen kein window.opener bekommen
  purifier.addHook('afterSanitizeAttributes', node => {
    if (node.tagName === 'A' && node.getAttribute('target') === '_blank') {
      node.setAttribute('rel', 'noopener noreferrer')
    }
  })
}

/**
 * Serverseitige DOMPurify-Instanz, gesetzt von src/hooks.server.ts.
 *
 * Sie entsteht bewusst dort und nicht hier: `jsdom` darf in keinem Modul
 * auftauchen, das der Client-Build erreichen kann, und dieses hier wird von
 * Komponenten importiert. Über die Injektion aus einer `.server`-Datei bleibt
 * der Import serverseitig, ohne sich auf Tree-Shaking eines
 * `if (!browser)`-Zweigs oder auf Top-Level-`await` zu verlassen.
 *
 * Ohne Server-Instanz liefert sanitizeHtml wie früher einen leeren String —
 * dann verhält sich alles wie vor dieser Änderung, statt zu brechen.
 */
let serverPurifier: Purifier | null = null

export function setServerPurifier(purifier: Purifier) {
  installHooks(purifier)
  serverPurifier = purifier
}

/**
 * Sanitisiert HTML aus WL/ÖBB-Feeds vor `{@html}` — im Browser wie auf dem
 * Server, mit derselben Allowlist und denselben Hooks. Serverseitig leerte
 * diese Funktion das HTML früher komplett, wodurch die einzige dynamisch
 * gerenderte Route (/stoerung/[id]) News-Meldungen ohne Textkörper auslieferte:
 * die Hydration repariert `{@html}` nicht, sie übernimmt das leere Server-DOM.
 */
export function sanitizeHtml(html: string, { allowImages = true }: { allowImages?: boolean } = {}): string {
  const purifier = typeof window === 'undefined' ? serverPurifier : DOMPurify
  if (!purifier) return ''
  installHooks(purifier)
  return purifier.sanitize(html, {
    ALLOWED_TAGS: allowImages
      ? ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'a', 'img', 'span']
      : ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'a', 'span'],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'rel', 'target'],
    ALLOW_DATA_ATTR: false,
  })
}
