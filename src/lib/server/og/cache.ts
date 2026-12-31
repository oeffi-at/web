// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Kleiner In-Memory-LRU für gerenderte Share-Bilder. Schlüssel enthält die
 * Version des Inhalts (z. B. `last_changed_at`), eine geänderte Meldung
 * bekommt also automatisch ein neues Bild. Das Frontend hat keinen eigenen
 * Redis-Zugang (ADR-0021 betrifft die oeffi-api); Bilder sind klein
 * (~20–60 kB), die Obergrenze hält den Speicher des Node-Prozesses begrenzt.
 */
export class OgCache {
  readonly #max: number
  readonly #entries = new Map<string, Uint8Array>()

  constructor(max = 200) {
    this.#max = max
  }

  get(key: string): Uint8Array | undefined {
    const hit = this.#entries.get(key)
    if (hit) {
      // Als zuletzt benutzt ans Ende stellen.
      this.#entries.delete(key)
      this.#entries.set(key, hit)
    }
    return hit
  }

  set(key: string, value: Uint8Array): void {
    this.#entries.delete(key)
    this.#entries.set(key, value)
    while (this.#entries.size > this.#max) {
      const oldest = this.#entries.keys().next().value
      if (oldest === undefined) break
      this.#entries.delete(oldest)
    }
  }

  get size(): number {
    return this.#entries.size
  }
}
