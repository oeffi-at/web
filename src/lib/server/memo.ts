// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

export interface MemoOptions<T> {
  /** So lange gilt ein abgelegter Wert. */
  ttlMs: number
  /** Entscheidet, ob ein erzeugter Wert abgelegt wird. Default: immer. */
  shouldCache?: (value: T) => boolean
  now?: () => number
}

/**
 * Hält das Ergebnis einer teuren, für alle Anfragen gleichen Abfrage für
 * `ttlMs` im Serverprozess. Für Routen wie /sitemap.xml: ihr `Cache-Control`
 * entlastet nur, wenn ein Cache davor steht — der Node-Prozess selbst baute
 * die Antwort sonst bei jedem Crawler-Aufruf neu.
 *
 * - Gleichzeitige Aufrufe teilen sich einen laufenden Abruf.
 * - Ein Fehlschlag wird nie abgelegt; der nächste Aufruf versucht es neu.
 * - `shouldCache` verhindert, dass ein unvollständiges Ergebnis (Backend
 *   kurz nicht erreichbar) für die ganze TTL stehen bleibt.
 *
 * Nur für Werte ohne Bezug zur einzelnen Anfrage — der Wert wird zwischen
 * allen Anfragen geteilt.
 */
export function memoizeAsync<T>(produce: () => Promise<T>, options: MemoOptions<T>): () => Promise<T> {
  const now = options.now ?? Date.now
  let cached: { value: T; expiresAt: number } | null = null
  let pending: Promise<T> | null = null

  return () => {
    if (cached && now() < cached.expiresAt) return Promise.resolve(cached.value)
    if (pending) return pending

    const run = produce()
      .then((value) => {
        cached = !options.shouldCache || options.shouldCache(value) ? { value, expiresAt: now() + options.ttlMs } : null
        return value
      })
      .finally(() => {
        pending = null
      })
    pending = run
    return run
  }
}
