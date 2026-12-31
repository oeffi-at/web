// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Übernahme der im Browser gespeicherten Daten von der früheren Adresse einer
 * Stadt (`wien.öffi.at`) nach dem Umzug auf `öffi.at/<stadt>` (Plan „Mehrere
 * Städte“, T16; docs/STAEDTE.md). Die Gegenseite ist `server/umzug-page.js`:
 * sie läuft unter der früheren Adresse und schickt ihre Einträge hierher.
 *
 * Diese Datei prüft und übernimmt nur; iframe, Nachrichten und Neuladen
 * stehen in `./handoverClient.ts`. Ohne `$app`-Importe, damit `node --test`
 * die Datei direkt lädt.
 */
import { cityStorageKey, type CityStorageName } from '../cityStorage.ts'
import type { CityKey } from './cities.ts'

export const HANDOVER_TYPE = 'oeffi:umzug'
export const HANDOVER_DONE_TYPE = 'oeffi:umzug:erledigt'
export const HANDOVER_CLEARED_TYPE = 'oeffi:umzug:geloescht'

/**
 * Merker unter der neuen Adresse: `erledigt`, sobald die frühere Adresse
 * geantwortet hat; `uebernommen`, solange der Hinweis dazu noch aussteht.
 */
export const HANDOVER_STATE_KEY = 'oeffi:umzug'
export type HandoverState = 'erledigt' | 'uebernommen'

const CITY_NAMES: readonly CityStorageName[] = ['meine-linien', 'monitor:favorites', 'monitor:recent', 'monitor:idScheme']
/** Sprache, Darstellung, letzte Sicherung, Homescreen-Hinweis: gelten für alle Städte. */
const GLOBAL_KEYS = ['oeffi:locale', 'mode-watcher-mode', 'oeffi:profile:lastBackup', 'oeffi:install-hint'] as const

/** Größter Eintrag, der übernommen wird (Zeichen), wie `HANDOVER_MAX_VALUE` der Gegenseite. */
export const HANDOVER_MAX_VALUE = 20_000

/** Schlüssel eines Stadt-Eintrags, bevor die Stadt im Schlüssel stand (`oeffi:meine-linien`). */
function legacyKey(name: CityStorageName): string {
  return `oeffi:${name}`
}

/** Alle Schlüssel, die die frühere Adresse schicken darf; alles andere wird verworfen. */
export function handoverKeys(city: CityKey): string[] {
  return [...CITY_NAMES.flatMap((name) => [cityStorageKey(name, city), legacyKey(name)]), ...GLOBAL_KEYS]
}

/**
 * Einträge einer Nachricht der früheren Adresse, oder `null`, wenn die
 * Nachricht nicht die erwartete Form hat. Unbekannte Schlüssel, Werte, die
 * kein Text sind, und übergroße Werte fallen weg. Die Herkunft der Nachricht
 * prüft der Aufrufer (`event.origin`), nicht diese Funktion.
 */
export function parseHandover(data: unknown, city: CityKey): Record<string, string> | null {
  if (!data || typeof data !== 'object') return null
  const message = data as { type?: unknown; version?: unknown; entries?: unknown }
  if (message.type !== HANDOVER_TYPE || message.version !== 1) return null
  if (!message.entries || typeof message.entries !== 'object' || Array.isArray(message.entries)) return null
  const allowed = new Set(handoverKeys(city))
  const entries: Record<string, string> = {}
  for (const [key, value] of Object.entries(message.entries)) {
    if (allowed.has(key) && typeof value === 'string' && value.length <= HANDOVER_MAX_VALUE) entries[key] = value
  }
  return entries
}

type HandoverStorage = Pick<Storage, 'getItem' | 'setItem'>

export interface HandoverResult {
  /** Zahl der geschriebenen Einträge. */
  imported: number
  /**
   * Alle Einträge sind angekommen (geschrieben und zurückgelesen) oder waren
   * hier schon vorhanden. Nur dann darf die frühere Adresse ihre Fassung löschen.
   */
  complete: boolean
}

/**
 * Schreibt die Einträge unter die Schlüssel der Stadt.
 *
 * Stadt-Einträge (Linien, Haltestellen): nur, wenn hier noch nichts steht;
 * was unter der neuen Adresse schon gemerkt wurde, bleibt. Hat die frühere
 * Adresse einen Eintrag in beiden Schlüsselformen, gilt der mit Stadt.
 * Allgemeine Einträge (Sprache, Darstellung) überschreiben: beim ersten
 * Besuch stehen hier nur Vorgaben.
 */
export function applyHandover(storage: HandoverStorage, entries: Record<string, string>, city: CityKey): HandoverResult {
  let imported = 0
  let complete = true
  const write = (key: string, value: string, overwrite: boolean) => {
    try {
      const current = storage.getItem(key)
      if (current === value || (current !== null && !overwrite)) return
      storage.setItem(key, value)
      if (storage.getItem(key) === value) imported++
      else complete = false
    } catch {
      // Speicher voll oder gesperrt: die frühere Adresse behält ihre Fassung.
      complete = false
    }
  }
  for (const name of CITY_NAMES) {
    const value = entries[cityStorageKey(name, city)] ?? entries[legacyKey(name)]
    if (value !== undefined) write(cityStorageKey(name, city), value, false)
  }
  for (const key of GLOBAL_KEYS) {
    if (entries[key] !== undefined) write(key, entries[key], true)
  }
  return { imported, complete }
}

/** Einträge aus dem Fragment `#umzug=…` (Rückfall-Link der früheren Adresse), sonst `null`. */
export function parseHandoverFragment(hash: string, city: CityKey): Record<string, string> | null {
  if (!hash.startsWith('#umzug=')) return null
  try {
    return parseHandover(JSON.parse(decodeURIComponent(hash.slice('#umzug='.length))), city)
  } catch {
    return null
  }
}
