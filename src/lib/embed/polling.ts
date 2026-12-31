// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { ApiError } from '../api/api-error.ts'

/**
 * Abruf-Takt der Embeds: Jitter, Backoff bei HTTP 429 und der Poller selbst.
 * Bewusst ohne Svelte-/SvelteKit-Importe, damit `node --test` ihn prüfen kann.
 */

/** ±Streuung des Normalintervalls (Anteil), damit parallele Embeds nicht im Gleichtakt abrufen. */
export const JITTER_RATIO = 0.1
/** Erster Abruf nach dem Laden: zufälliger Versatz von 0 bis zu diesem Anteil des Intervalls. */
export const START_SPREAD_RATIO = 0.5
/** Obergrenze für die Wartezeit nach einem 429 (auch bei größerem `Retry-After`). */
export const MAX_BACKOFF_MS = 5 * 60_000

/** Zufallswert in [0, 1) — austauschbar für Tests. */
export type Random = () => number

/** `ms` ± `ratio`, gleichverteilt: Ergebnis liegt in [ms·(1−ratio), ms·(1+ratio)). */
export function jittered(ms: number, ratio: number = JITTER_RATIO, random: Random = Math.random): number {
  return Math.round(ms * (1 - ratio + 2 * ratio * random()))
}

/** Zufälliger Startversatz in [0, interval·START_SPREAD_RATIO). */
export function startDelay(intervalMs: number, random: Random = Math.random): number {
  return Math.floor(intervalMs * START_SPREAD_RATIO * random())
}

/**
 * Wartezeit nach dem `failures`-ten 429 in Folge (ab 1): Intervall·2^failures,
 * mindestens `Retry-After`, höchstens `MAX_BACKOFF_MS`. Jitter kommt obendrauf,
 * bleibt aber unter der Obergrenze.
 */
export function backoffDelay(
  intervalMs: number,
  failures: number,
  retryAfterMs: number | null = null,
  random: Random = Math.random,
): number {
  const exponential = intervalMs * 2 ** Math.min(Math.max(failures, 1), 16)
  const base = Math.min(MAX_BACKOFF_MS, Math.max(exponential, retryAfterMs ?? 0))
  return Math.min(MAX_BACKOFF_MS, jittered(base, JITTER_RATIO, random))
}

/** Antwort mit HTTP 429 (Rate-Limit der API)? */
export function isRateLimited(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 429
}

/** Seltener abgerufene Teildaten: fällig, sobald `everyMs` (abzüglich Jitter-Toleranz) seit dem letzten Abruf um sind. */
export function isDue(lastAt: number | null, now: number, everyMs: number): boolean {
  return lastAt === null || now - lastAt >= everyMs * (1 - JITTER_RATIO)
}

/** Ergebnis eines Abrufs: bei Rate-Limit verlängert der Poller das Intervall. */
export type PollOutcome = { rateLimited: true; retryAfterMs?: number | null } | void

export interface PollerEnv {
  setTimeout: (fn: () => void, ms: number) => unknown
  clearTimeout: (id: unknown) => void
  isHidden: () => boolean
  /** Meldet Sichtbarkeitswechsel; gibt die Abmeldefunktion zurück. */
  onVisibilityChange: (fn: () => void) => () => void
  random: Random
}

/** Erster Abruf: höchstens so viel Versatz, damit die Anzeige nicht spürbar später erscheint. */
const MAX_START_DELAY_MS = 2_000

/**
 * Ruft `load` nach kurzem Zufallsversatz und dann im jittrigen Intervall ab.
 * Im versteckten Tab ruft nichts ab (der Timer läuft nur weiter, ohne zu laden);
 * beim Sichtbarwerden wird nach kurzem Zufallsversatz nachgeladen. Bei
 * `rateLimited` wächst die Pause exponentiell (mindestens `Retry-After`,
 * höchstens `MAX_BACKOFF_MS`) und fällt nach dem ersten erfolgreichen Abruf auf
 * das Normalintervall zurück.
 */
export function startPoller(
  load: () => Promise<PollOutcome> | PollOutcome,
  intervalMs: number,
  env: PollerEnv,
): () => void {
  let stopped = false
  let timer: unknown = null
  let running = false
  let failures = 0
  let retryAfter: number | null = null

  const schedule = (ms: number) => {
    if (stopped) return
    if (timer !== null) env.clearTimeout(timer)
    timer = env.setTimeout(tick, ms)
  }

  const nextDelay = () =>
    failures > 0
      ? backoffDelay(intervalMs, failures, retryAfter, env.random)
      : jittered(intervalMs, JITTER_RATIO, env.random)

  async function tick() {
    if (stopped) return
    if (!env.isHidden() && !running) {
      running = true
      try {
        const outcome = await load()
        if (outcome && outcome.rateLimited) {
          failures += 1
          retryAfter = outcome.retryAfterMs ?? null
        } else {
          failures = 0
          retryAfter = null
        }
      } catch {
        // `load` fängt seine Fehler selbst ab; ein Ausreißer soll den Takt nicht beenden.
      } finally {
        running = false
      }
    }
    schedule(nextDelay())
  }

  const stopVisibility = env.onVisibilityChange(() => {
    // Während eines Backoffs nicht vorzeitig abrufen — sonst liefe das Rate-Limit erneut voll.
    if (stopped || running || failures > 0 || env.isHidden()) return
    schedule(startDelay(Math.min(intervalMs, 5_000), env.random))
  })

  schedule(startDelay(Math.min(intervalMs, MAX_START_DELAY_MS * 2), env.random))
  return () => {
    stopped = true
    if (timer !== null) env.clearTimeout(timer)
    stopVisibility()
  }
}
