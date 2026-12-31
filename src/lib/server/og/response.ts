// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/** PNG-Antwort für Share-Bilder; Crawler und Browser dürfen `maxAge` Sekunden zwischenspeichern. */
export function pngResponse(png: Uint8Array, maxAge: number): Response {
  return new Response(png as BodyInit, {
    headers: {
      'content-type': 'image/png',
      'content-length': String(png.byteLength),
      'cache-control': `public, max-age=${maxAge}`,
    },
  })
}

/** Render-Budget erschöpft (budget.ts): später erneut versuchen, nichts zwischenspeichern. */
export function busyResponse(retryAfterSeconds: number): Response {
  return new Response('Share-Bild gerade nicht verfügbar, bitte später erneut versuchen.', {
    status: 503,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'retry-after': String(retryAfterSeconds),
      'cache-control': 'no-store',
    },
  })
}
