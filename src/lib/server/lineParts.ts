// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Gleise und Fahrwege je Linie aus dem Liniennetz der API (`/v1/map`).
//
// Die API liefert nur das ganze Netz samt allen Haltestellen (rund 340 KB
// komprimiert). Eine Karte zeigt wenige Linien, deshalb holt der
// Frontend-Server das Netz und gibt unter /strecken.json nur weiter, was sie
// braucht: die gefragten Linien und für deren Lücken (vor allem Umleitungen)
// einmal alle Bim-Gleise (rund 10 KB) oder Busstraßen (rund 30 KB).
//
// Bewusst ohne `#lib`-Importe: node --test lädt die Datei direkt.
import type { LineParts } from '../linePath.ts'

/** So viele Linien beantwortet ein Aufruf höchstens. */
export const MAX_LINES = 40

export type TrackKind = 'tram' | 'bus'

export interface LineNetwork {
  lines: Map<string, { parts: LineParts; kind: TrackKind | null }>
  shared: Record<TrackKind, LineParts>
}

export interface LinePartsResponse {
  lines: Record<string, { parts: LineParts; kind: TrackKind | null }>
  shared: Partial<Record<TrackKind, LineParts>>
}

/**
 * Die Badner Bahn fährt in Wien auf Bim-Gleisen. Regionalbusse bleiben ohne
 * gemeinsame Straßen: ihr Netz ist groß und ihre Linien sind vollständig.
 */
const KIND_BY_MODE: Record<string, TrackKind> = { tram: 'tram', badner_bahn: 'tram', bus: 'bus', nightline: 'bus' }

/** Strecken je Linienname; Unbrauchbares entfällt. */
export function readNetwork(body: unknown): LineNetwork {
  const features = (body as { data?: { network?: { features?: unknown } } } | null)?.data?.network?.features
  const lines: LineNetwork['lines'] = new Map()
  const shared = { tram: new Map<string, LineParts[number]>(), bus: new Map<string, LineParts[number]>() }
  for (const f of Array.isArray(features) ? features : []) {
    const name = f?.properties?.name
    if (typeof name !== 'string' || f?.geometry?.type !== 'MultiLineString' || !Array.isArray(f.geometry.coordinates)) continue
    const parts: LineParts = f.geometry.coordinates
    const kind = KIND_BY_MODE[f.properties.mode] ?? null
    lines.set(name, { parts, kind })
    // Gemeinsam befahrene Teilstücke stehen bei jeder Linie gleich im Netz.
    if (kind) for (const part of parts) shared[kind].set(part.join(), part)
  }
  return { lines, shared: { tram: [...shared.tram.values()], bus: [...shared.bus.values()] } }
}

/** Nur die gefragten Linien; unbekannte fehlen in der Antwort. */
export function pickLines(network: LineNetwork, names: readonly string[]): LinePartsResponse {
  const out: LinePartsResponse = { lines: {}, shared: {} }
  for (const name of names.slice(0, MAX_LINES)) {
    const line = network.lines.get(name)
    if (!line) continue
    out.lines[name] = line
    if (line.kind) out.shared[line.kind] = network.shared[line.kind]
  }
  return out
}

/** So lange gilt das Netz. Es ändert sich nur mit dem Import der API. */
export const FRESH_MS = 60 * 60_000
/** Nach einem Fehlschlag fragt der Server so lange nicht erneut. */
export const RETRY_MS = 60_000
/** So alt darf das letzte Netz höchstens sein, wenn die API ausfällt. */
export const MAX_STALE_MS = 24 * 60 * 60_000
const TIMEOUT_MS = 10_000

/**
 * Das Netz der API, für alle Anfragen geteilt. Ist sie nicht erreichbar oder
 * hat sie noch kein Netz, gilt das letzte bekannte weiter, sonst `null`.
 */
export function createNetworkSource(options: { apiBase: string; now?: () => number; fetchFn?: typeof fetch }) {
  const now = options.now ?? Date.now
  const fetchFn = options.fetchFn ?? fetch
  const url = `${options.apiBase.replace(/\/$/, '')}/v1/map`
  let entry: { network: LineNetwork; loadedAt: number } | null = null
  let pending: Promise<LineNetwork | null> | null = null
  let nextTryAt = 0

  async function refresh(): Promise<LineNetwork | null> {
    try {
      const res = await fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
      if (!res.ok) throw new Error(`GET /v1/map: HTTP ${res.status}`)
      const network = readNetwork(await res.json())
      if (network.lines.size === 0) throw new Error('GET /v1/map: keine Linien')
      entry = { network, loadedAt: now() }
      nextTryAt = now() + FRESH_MS
    } catch (e) {
      console.error('Liniennetz nicht abrufbar:', e)
      nextTryAt = now() + RETRY_MS
    }
    return known()
  }

  function known(): LineNetwork | null {
    return entry && now() - entry.loadedAt <= MAX_STALE_MS ? entry.network : null
  }

  return function getNetwork(): Promise<LineNetwork | null> {
    if (now() < nextTryAt) return Promise.resolve(known())
    pending ??= refresh().finally(() => {
      pending = null
    })
    return pending
  }
}
