// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Synthetische oeffi-api für die Browser-QA (scripts/browser-qa.mjs): ein
// echter HTTP-Server auf eigener Origin, wie die produktive API. Browser und
// SSR des Frontend-Servers rufen ihn über das Netz auf; nichts wird im
// Prozess gepatcht oder im Browser abgefangen.
//
// Fehlerfälle werden hier eingeschaltet, nicht per Playwright-Route, damit
// Browser und SSR denselben Ausfall sehen wie bei einer echten Störung:
//   POST /__qa/fail?prefix=/v1/&status=503  → alle Pfade mit diesem Präfix scheitern
//   POST /__qa/reset                        → Normalbetrieb
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { apiResponse } from './qa-api-data.mjs'

/** @param {number} port */
export async function startQaApi(port) {
  /** @type {{ prefix: string, status: number } | null} */
  let failure = null
  /** Antwortstatus je Abruf von /v1/overview (Playwright meldet eine Revalidierung als 200 aus dem Cache). */
  /** @type {number[]} */
  const overviewStatuses = []
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`)
    const cors = { 'Access-Control-Allow-Origin': '*' }
    if (req.method === 'POST' && url.pathname === '/__qa/fail') {
      failure = { prefix: url.searchParams.get('prefix') ?? '/v1/', status: Number(url.searchParams.get('status') ?? 503) }
      return res.writeHead(204).end()
    }
    if (req.method === 'POST' && url.pathname === '/__qa/reset') {
      failure = null
      return res.writeHead(204).end()
    }
    if (req.method === 'OPTIONS') return res.writeHead(204, { ...cors, 'Access-Control-Allow-Headers': '*' }).end()
    if (!url.pathname.startsWith('/v1/')) return res.writeHead(404, cors).end()
    if (failure && url.pathname.startsWith(failure.prefix)) {
      return res.writeHead(failure.status, { ...cors, 'Content-Type': 'application/json' }).end('{}')
    }
    const body = apiResponse(url)
    if (url.pathname === '/v1/overview') {
      // Wie die API (ADR-0051): schwaches ETag ohne server_time, 304 bei passendem If-None-Match.
      const stable = { ...body.data, context: { ...body.data.context, server_time: '' } }
      const etag = `W/"${createHash('sha256').update(JSON.stringify(stable)).digest('base64url').slice(0, 27)}"`
      const caching = { ...cors, ETag: etag, 'Cache-Control': 'public, max-age=0, must-revalidate', 'Access-Control-Expose-Headers': 'ETag' }
      const unchanged = req.headers['if-none-match'] === etag
      overviewStatuses.push(unchanged ? 304 : 200)
      if (unchanged) return res.writeHead(304, caching).end()
      return res.writeHead(200, { ...caching, 'Content-Type': 'application/json' }).end(JSON.stringify(body))
    }
    res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }).end(JSON.stringify(body))
  })
  // Nur lokal erreichbar: die offenen CORS-Header sind nur fürs Testen gedacht.
  await new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve(undefined)))
  const base = `http://127.0.0.1:${port}`
  return {
    origin: base,
    overviewStatuses,
    /** @param {string} prefix @param {number} [status] */
    fail: (prefix, status = 503) => fetch(`${base}/__qa/fail?prefix=${encodeURIComponent(prefix)}&status=${status}`, { method: 'POST' }),
    reset: () => fetch(`${base}/__qa/reset`, { method: 'POST' }),
    close: () => new Promise(resolve => server.close(() => resolve(undefined))),
  }
}
