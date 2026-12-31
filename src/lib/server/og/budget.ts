// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Render-Budget für die Share-Bilder. Jede
 * neue ID kostet ein Rendering (satori + resvg-wasm). Ein prozessweites Budget
 * begrenzt diese Arbeit, ohne IP-Adressen vorzuhalten (vgl. Datenschutzerklärung):
 *
 * - höchstens `maxConcurrent` Renderings gleichzeitig,
 * - höchstens `maxPerWindow` Renderings je Zeitfenster.
 *
 * Ist das Budget aufgebraucht, antworten die Endpunkte mit 503 und
 * Retry-After; Crawler versuchen es später erneut. Bereits gecachte Bilder
 * werden davon nicht berührt.
 */
export class RenderBudget {
  readonly #maxPerWindow: number
  readonly #windowMs: number
  readonly #maxConcurrent: number
  readonly #now: () => number
  #windowStart = 0
  #used = 0
  #running = 0

  constructor(options: { maxPerWindow?: number; windowMs?: number; maxConcurrent?: number; now?: () => number } = {}) {
    this.#maxPerWindow = options.maxPerWindow ?? 120
    this.#windowMs = options.windowMs ?? 60_000
    this.#maxConcurrent = options.maxConcurrent ?? 2
    this.#now = options.now ?? Date.now
  }

  /** Reserviert ein Rendering; liefert die Freigabe oder `null`, wenn das Budget erschöpft ist. */
  tryAcquire(): (() => void) | null {
    const now = this.#now()
    if (now - this.#windowStart >= this.#windowMs) {
      this.#windowStart = now
      this.#used = 0
    }
    if (this.#running >= this.#maxConcurrent || this.#used >= this.#maxPerWindow) return null
    this.#running++
    this.#used++
    let released = false
    return () => {
      if (released) return
      released = true
      this.#running--
    }
  }

  /** Sekunden bis zum nächsten Zeitfenster (für Retry-After), mindestens 1. */
  retryAfterSeconds(): number {
    return Math.max(1, Math.ceil((this.#windowStart + this.#windowMs - this.#now()) / 1000))
  }
}

/** Ein gemeinsames Budget für beide Endpunkte (/og/stoerung, /og/haltestelle). */
export const ogRenderBudget = new RenderBudget()
