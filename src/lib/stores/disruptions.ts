// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { writable } from 'svelte/store'
import { fetchActiveDisruptions } from '#lib/api/overview.js'
import { apiErrorKey } from '#lib/api/error-message.js'
import type { Disruption } from '#lib/types/index.js'

export const disruptions = writable<Disruption[]>([])
export const loading     = writable(false)
/**
 * Ob schon ein Ladeversuch abgeschlossen ist (erfolgreich oder nicht). Die
 * Startseite ist vorgerendert: ohne diese Unterscheidung zeigte das HTML bis
 * zum ersten Abruf „Keine Meldungen aktuell.“ statt des Ladeplatzhalters.
 */
export const loadedOnce  = writable(false)
/**
 * Haelt einen i18n-Schluessel, keinen fertigen Text — so bleibt die Meldung
 * beim Sprachwechsel richtig, und es kann gar kein technischer Rohtext
 * hineingeraten.
 */
export const error       = writable<string | null>(null)

export async function loadDisruptions(fetchFn: typeof fetch = fetch) {
  loading.set(true)
  error.set(null)
  try {
    disruptions.set(await fetchActiveDisruptions(fetchFn))
  } catch (e) {
    console.error('loadDisruptions failed:', e)
    error.set(apiErrorKey(e, 'errors.disruptionsLoadFailed'))
  } finally {
    loading.set(false)
    loadedOnce.set(true)
  }
}

/** Übernimmt die serverseitig gerenderte Liste, ohne sie erneut zu laden. */
export function seedDisruptions(list: Disruption[]) {
  disruptions.set(list)
  error.set(null)
  loadedOnce.set(true)
}
