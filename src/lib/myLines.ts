// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * „Meine Linien“ (Task E1): gemerkte Linien, nur im Browser (localStorage,
 * je Stadt unter `oeffi:<stadt>:meine-linien`, siehe cityStorage.ts; mit
 * `oeffi:`-Präfix, daher von „Lokale Daten löschen“ erfasst).
 * Keine Cookies, nichts geht an den Server. Ohne `#lib`-Laufzeitimporte,
 * damit `node --test` die Datei direkt lädt.
 */
import { cityStorageKey } from './cityStorage.ts'

/** Schlüssel der Standardstadt; eine zweite Stadt bekommt ihren über `cityStorageKey`. */
export const MY_LINES_KEY = cityStorageKey('meine-linien')
/** Obergrenze gegen versehentlich riesige Importe. */
export const MY_LINES_MAX = 40
const NAME_PATTERN = /^[0-9A-Za-zÄÖÜäöü][0-9A-Za-zÄÖÜäöü/ -]{0,19}$/

/** Gültige, eindeutige Liniennamen in Anzeigereihenfolge (wie /linien). Unbrauchbares fällt still weg. */
export function normalizeMyLines(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const names = value.filter((v): v is string => typeof v === 'string').map((v) => v.trim()).filter((v) => NAME_PATTERN.test(v))
  return [...new Set(names)].sort((a, b) => a.localeCompare(b, 'de', { numeric: true })).slice(0, MY_LINES_MAX)
}

export function readMyLines(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): string[] {
  try {
    const raw = storage?.getItem(MY_LINES_KEY)
    return raw ? normalizeMyLines(JSON.parse(raw)) : []
  } catch {
    return [] // Privacy-Modus oder kaputter Wert
  }
}

export function writeMyLines(lines: readonly string[], storage: Pick<Storage, 'setItem' | 'removeItem'> | undefined = globalThis.localStorage): string[] {
  const next = normalizeMyLines(lines)
  try {
    if (next.length === 0) storage?.removeItem(MY_LINES_KEY)
    else storage?.setItem(MY_LINES_KEY, JSON.stringify(next))
  } catch {
    // Dann gilt die Auswahl nur für diese Sitzung.
  }
  return next
}

/** Merkt eine Linie oder entfernt sie wieder; gibt die neue Liste zurück. */
export function toggleMyLine(lines: readonly string[], name: string): string[] {
  return lines.includes(name) ? lines.filter((l) => l !== name) : normalizeMyLines([...lines, name])
}

/** Betrifft die Meldung mindestens eine gemerkte Linie? */
export function affectsMyLines(d: { impacts: ReadonlyArray<{ line: string | null }> }, mine: ReadonlySet<string>): boolean {
  return d.impacts.some((i) => i.line !== null && mine.has(i.line))
}
