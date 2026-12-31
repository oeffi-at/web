// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Löscht alle im Browser gespeicherten oeffi-Daten (siehe datenschutz/+page.svx,
 * Abschnitt "Lokale Speicherung im Browser") — macht die dortige Zusage
 * überprüfbar. Präfixbasiert statt einer festen Schlüsselliste: jedes künftige
 * Feature, das dem bestehenden `oeffi:`-Muster folgt (siehe monitorHistory.ts,
 * DisruptionConfirmationCta.svelte), wird automatisch erfasst, ohne dass diese
 * Funktion bei jedem neuen Schlüssel angepasst werden müsste.
 *
 * mode-watcher (Hell-/Dunkelmodus) hält sich nicht an dieses Präfix und wird
 * deshalb explizit mitgelöscht.
 *
 * try/catch um jeden Zugriff: localStorage kann im Privacy-Modus werfen
 * (gleiches Muster wie im ganzen restlichen Repo).
 */

const OEFFI_PREFIX = 'oeffi:'
const EXTRA_KEYS = ['mode-watcher-mode', 'mode-watcher-theme']

export function clearLocalData(): void {
  try {
    if (typeof localStorage === 'undefined') return
    const toRemove: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && (key.startsWith(OEFFI_PREFIX) || EXTRA_KEYS.includes(key))) {
        toRemove.push(key)
      }
    }
    for (const key of toRemove) localStorage.removeItem(key)
  } catch {
    // localStorage kann in restriktiven Kontexten (Privacy Mode) werfen —
    // dann ist ohnehin nichts gespeichert, das gelöscht werden müsste.
  }
}
