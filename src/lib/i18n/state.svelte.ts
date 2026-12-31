// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import de from './de-AT'
import en from './en'
import { isCrawler } from './crawler'

export type Locale = 'de-AT' | 'en'
export const SUPPORTED_LOCALES: Locale[] = ['de-AT', 'en']

const dictionaries = { 'de-AT': de, en } as const

const STORAGE_KEY = 'oeffi:locale'

function detectInitialLocale(): Locale {
  // Crawler rendern mit en-US, sollen aber den kanonischen deutschen Inhalt
  // indexieren (Issue #88, siehe crawler.ts) — auch vor localStorage, falls
  // eine Rendering-Farm Storage einer früheren Sitzung mitbringt.
  if (typeof navigator !== 'undefined' && isCrawler(navigator.userAgent)) return 'de-AT'
  try {
    const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
    if (stored === 'de-AT' || stored === 'en') return stored
  } catch {
    // localStorage kann in restriktiven Kontexten (Privacy Mode) werfen
  }
  // Bewusst nur die bevorzugte Sprache (`navigator.language`), nicht die
  // ganze Liste `navigator.languages`: Englisch nur, wenn es an erster
  // Stelle steht.
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('en')) {
    return 'en'
  }
  return 'de-AT'
}

let localeState = $state<Locale>('de-AT')

export function getLocale(): Locale {
  return localeState
}

/**
 * `persist: false` für eingebettete Anzeigen (`/embed/...`): deren Sprache
 * kommt aus der iframe-URL und darf die gespeicherte Wahl auf öffi.at
 * selbst nicht überschreiben.
 */
export function setLocale(next: Locale, { persist = true }: { persist?: boolean } = {}) {
  localeState = next
  if (persist) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // ignorieren – Sprache bleibt für diese Session aktiv
    }
  }
  if (typeof document !== 'undefined') document.documentElement.lang = next
}

/** Einmalig beim App-Start (Client) aufrufen: liest persistierte/Browser-Sprache. */
export function initLocale() {
  setLocale(detectInitialLocale())
}

/** Wie initLocale(), aber mit fest vorgegebener Sprache und ohne zu speichern (Einbettungen). */
export function initEmbedLocale(forced: Locale | null) {
  setLocale(forced ?? detectInitialLocale(), { persist: false })
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lookup(path: string, dict: any): unknown {
  return path.split('.').reduce<any>((acc, key) => (acc && typeof acc === 'object' ? acc[key] : undefined), dict)
}

function translate(locale: Locale, path: string, params?: Record<string, string | number>): string {
  const primary = lookup(path, dictionaries[locale])
  const fallback = lookup(path, dictionaries['de-AT'])
  let str = typeof primary === 'string' ? primary : typeof fallback === 'string' ? fallback : path

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      str = str.replaceAll(`{{${key}}}`, String(value))
    }
  }
  return str
}

/** Übersetzt einen Punkt-Pfad, z.B. t('filter.applyCount', { count: 3 }). */
export function t(path: string, params?: Record<string, string | number>): string {
  return translate(localeState, path, params)
}

/**
 * Wie t(), aber immer Deutsch — für <title>, Description und Open Graph
 * (MetaTags). Die Seiten haben keine eigenen englischen URLs; schaltet
 * initLocale() im Browser auf Englisch um (navigator.language, auch beim
 * en-US-Googlebot), dürfen die indexierten Metadaten nicht mitwechseln.
 */
export function tMeta(path: string, params?: Record<string, string | number>): string {
  return translate('de-AT', path, params)
}
