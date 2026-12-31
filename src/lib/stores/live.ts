// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { writable } from 'svelte/store'
import { fetchContext } from '#lib/api/context.js'
import { apiErrorKey } from '#lib/api/error-message.js'
import type { ContextResponse } from '#lib/types/index.js'

/**
 * Ersetzt das frühere globale 30s-Full-Polling: statt alle Meldungen neu zu
 * laden, wird nur der kleine /context-Endpoint gepollt. Erst wenn sich dessen
 * `revision` ändert, lädt der Aufrufer die eigentlichen (schwereren) Daten
 * nach. Pausiert automatisch, wenn der Tab nicht sichtbar ist.
 */

export const context      = writable<ContextResponse | null>(null)
/** i18n-Schluessel, kein fertiger Text — siehe stores/disruptions.ts. */
export const contextError = writable<string | null>(null)

const DEFAULT_INTERVAL_MS = 30_000

export function startLivePolling(
  onRevisionChanged: (ctx: ContextResponse) => void,
  intervalMs = DEFAULT_INTERVAL_MS
): () => void {
  let timer: ReturnType<typeof setInterval> | null = null
  let lastRevision: string | null = null
  let stopped = false

  async function tick() {
    if (stopped || (typeof document !== 'undefined' && document.hidden)) return
    try {
      const ctx = await fetchContext()
      context.set(ctx)
      contextError.set(null)
      if (lastRevision !== null && ctx.revision !== lastRevision) {
        onRevisionChanged(ctx)
      }
      lastRevision = ctx.revision
    } catch (e) {
      console.error('context poll failed:', e)
      contextError.set(apiErrorKey(e, 'errors.disruptionsLoadFailed'))
    }
  }

  function onVisibilityChange() {
    if (!document.hidden) void tick()
  }

  void tick()
  timer = setInterval(tick, intervalMs)
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange)
  }

  return () => {
    stopped = true
    if (timer) clearInterval(timer)
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }
}
