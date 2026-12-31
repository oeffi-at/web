// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Holt nach dem Umzug einmalig die unter der früheren Adresse gespeicherten
 * Daten (Ablauf und Gründe: docs/STAEDTE.md, „Umzug der gespeicherten Daten“).
 * Prüfen und Schreiben stehen in `./handover.ts`.
 *
 * Die frühere Adresse wird als unsichtbarer iframe geladen. Sie ist dieselbe
 * Site wie die neue (`wien.öffi.at` unter `öffi.at`), ihr Speicher im iframe
 * deshalb derselbe wie bei einem direkten Besuch.
 */
import { CITIES, CITY_PATHS, SITE, type CityKey } from './cities.ts'
import {
  HANDOVER_CLEARED_TYPE,
  HANDOVER_DONE_TYPE,
  HANDOVER_STATE_KEY,
  applyHandover,
  parseHandover,
  parseHandoverFragment,
  type HandoverState,
} from './handover.ts'

/** So lange darf die frühere Adresse brauchen; danach versucht es der nächste Besuch. */
const ANSWER_TIMEOUT_MS = 15_000
/** So lange wartet die Seite nach der Übernahme auf das Löschen unter der früheren Adresse. */
const CLEAR_TIMEOUT_MS = 1_500
/** Ein Versuch je Sitzung, damit eine nicht erreichbare frühere Adresse nicht jede Seite bremst. */
const TRIED_KEY = 'oeffi:umzug:versucht'

function state(): HandoverState | null {
  const value = localStorage.getItem(HANDOVER_STATE_KEY)
  return value === 'erledigt' || value === 'uebernommen' ? value : null
}

/** Die Seite neu laden, damit Linien, Haltestellen, Sprache und Darstellung die übernommenen Werte lesen. */
function finish(imported: number) {
  localStorage.setItem(HANDOVER_STATE_KEY, imported > 0 ? 'uebernommen' : 'erledigt')
  if (imported > 0) location.reload()
}

/**
 * `true`, wenn gerade Daten übernommen wurden und der Hinweis dazu aussteht.
 * Der Aufruf verbraucht den Hinweis.
 */
export function consumeHandoverNotice(): boolean {
  try {
    if (state() !== 'uebernommen') return false
    localStorage.setItem(HANDOVER_STATE_KEY, 'erledigt')
    return true
  } catch {
    return false
  }
}

/**
 * Startet die Übernahme für die Stadt, falls sie aussteht. Tut nichts, solange
 * die Stadt nicht im Pfad steht, außerhalb der Hauptadresse (lokale Vorschau)
 * und für Städte ohne frühere Adresse.
 */
export function startHandover(city: CityKey): void {
  const legacyOrigin: string | undefined = CITIES[city].legacyOrigin
  if (!CITY_PATHS || !legacyOrigin) return
  try {
    // Rückfall-Link der früheren Adresse: Einträge im Fragment.
    const fromFragment = parseHandoverFragment(location.hash, city)
    if (fromFragment) {
      history.replaceState(history.state, '', location.pathname + location.search)
      const result = applyHandover(localStorage, fromFragment, city)
      // Unvollständig (Speicher voll): nichts vermerken, der iframe-Weg bleibt offen.
      if (result.complete) finish(result.imported)
      else if (result.imported > 0) location.reload()
      return
    }
    if (location.origin !== SITE.originAscii || state() !== null || sessionStorage.getItem(TRIED_KEY)) return
    sessionStorage.setItem(TRIED_KEY, '1')
  } catch {
    // Speicher gesperrt: nichts zu übernehmen.
    return
  }

  const frame = document.createElement('iframe')
  frame.src = `${legacyOrigin}/umzug.html`
  frame.hidden = true
  frame.tabIndex = -1
  frame.setAttribute('aria-hidden', 'true')
  frame.title = ''

  let imported = 0
  let timer: ReturnType<typeof setTimeout>
  const stop = () => {
    clearTimeout(timer)
    window.removeEventListener('message', onMessage)
    frame.remove()
  }
  function onMessage(event: MessageEvent) {
    if (event.origin !== legacyOrigin || event.source !== frame.contentWindow) return
    if (event.data?.type === HANDOVER_CLEARED_TYPE) {
      stop()
      finish(imported)
      return
    }
    const entries = parseHandover(event.data, city)
    if (!entries) return
    clearTimeout(timer)
    try {
      const result = applyHandover(localStorage, entries, city)
      imported = result.imported
      if (result.complete && Object.keys(entries).length > 0) {
        // Angekommen: die frühere Adresse löscht ihre Fassung und meldet das zurück.
        frame.contentWindow?.postMessage({ type: HANDOVER_DONE_TYPE }, legacyOrigin)
        timer = setTimeout(() => { stop(); finish(imported) }, CLEAR_TIMEOUT_MS)
        return
      }
      stop()
      // Nichts zu holen: erledigt. Unvollständig: beim nächsten Besuch noch einmal.
      if (result.complete) finish(0)
      else if (imported > 0) location.reload()
    } catch {
      stop()
    }
  }
  window.addEventListener('message', onMessage)
  timer = setTimeout(stop, ANSWER_TIMEOUT_MS)
  document.body.append(frame)
}
