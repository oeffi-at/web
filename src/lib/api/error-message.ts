// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { ApiError } from './api-error.ts'

/**
 * Bildet einen beliebigen geworfenen Wert auf einen i18n-Schlüssel ab.
 *
 * Einziger Zweck: die Anzeige von technischen Rohtexten verhindern. Vorher
 * rendered jede Fehlerstelle `e.message` — also Strings wie
 * "API error: 503 Service Unavailable" oder den Browser-Text "Failed to
 * fetch" — mitten in der deutschen Oberfläche, und suggerierte damit, die API
 * sei nicht erreichbar. Der Aufrufer übergibt stattdessen den fachlich
 * passenden Schlüssel ("Beim Abruf der Störungsdaten ist ein Fehler
 * aufgetreten"), der hier bis auf einen Sonderfall unverändert zurückkommt.
 *
 * Bewusst rein (keine `t()`-Bindung, keine Seiteneffekte), damit sie ohne
 * Svelte-Runtime unter `node --test` prüfbar ist — die Übersetzung passiert
 * am Aufrufort mit `t(apiErrorKey(e, '...'))`.
 */
export function apiErrorKey(error: unknown, fallbackKey: string): string {
  // 429 ist der einzige Fall, in dem der Grund für die Nutzerin handlungs-
  // relevant ist: kurz warten hilft, neu laden nicht. Betrifft in der Praxis
  // den Abfahrtsmonitor (oeffi-api monitor.route.ts).
  if (error instanceof ApiError && error.status === 429) {
    return 'errors.rateLimited'
  }
  return fallbackKey
}
