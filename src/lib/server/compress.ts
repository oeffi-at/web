// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'

// Asynchron, damit das Komprimieren den Event-Loop nicht für andere Anfragen blockiert.
const brotliAsync = promisify(brotliCompress)
const gzipAsync = promisify(gzip)

/**
 * Komprimiert dynamisch gerenderte Antworten (HTML, `__data.json`, XML wie
 * `/sitemap.xml`, die unkomprimiert knapp 1 MB groß ist).
 *
 * Vorgerenderte Seiten und Assets liefert adapter-node vorkomprimiert aus
 * (`.br`/`.gz`). Dynamische Seiten komprimiert der Server hier selbst: die
 * serverseitig gerenderte Startseite (oeffi-api ADR-0051) hat unkomprimiert
 * rund 210 KB.
 */
const MIN_BYTES = 1024
const COMPRESSIBLE = /^(text\/html|application\/json|(application|text)\/([a-z]+\+)?xml)\b/

export function preferredEncoding(acceptEncoding: string | null): 'br' | 'gzip' | null {
  const accepted = (acceptEncoding ?? '')
    .split(',')
    .map((part) => part.trim().split(';'))
    .filter(([, q]) => !q || !/^q=0(\.0*)?$/.test(q.trim()))
    .map(([name]) => name.trim().toLowerCase())
  if (accepted.includes('br')) return 'br'
  if (accepted.includes('gzip')) return 'gzip'
  return null
}

export async function compressResponse(request: Request, response: Response): Promise<Response> {
  const type = response.headers.get('content-type') ?? ''
  if (
    request.method === 'HEAD' ||
    !response.body ||
    response.status === 204 ||
    response.status === 304 ||
    response.headers.has('content-encoding') ||
    !COMPRESSIBLE.test(type)
  ) {
    return response
  }
  const encoding = preferredEncoding(request.headers.get('accept-encoding'))
  const headers = new Headers(response.headers)
  headers.append('vary', 'Accept-Encoding')
  if (!encoding) return new Response(response.body, { status: response.status, statusText: response.statusText, headers })

  const raw = Buffer.from(await response.arrayBuffer())
  if (raw.length < MIN_BYTES) return new Response(raw, { status: response.status, statusText: response.statusText, headers })

  const body =
    encoding === 'br'
      ? await brotliAsync(raw, {
          params: { [constants.BROTLI_PARAM_QUALITY]: 5, [constants.BROTLI_PARAM_SIZE_HINT]: raw.length },
        })
      : await gzipAsync(raw, { level: 6 })
  headers.set('content-encoding', encoding)
  headers.set('content-length', String(body.length))
  return new Response(body, { status: response.status, statusText: response.statusText, headers })
}
