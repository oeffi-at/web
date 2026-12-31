// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser-Speicher je Stadt (Plan „Mehrere Städte“, docs/STAEDTE.md).
 * Gemerkte Linien, Lieblingshaltestellen und Verlauf gehören zu einer Stadt
 * und liegen unter `oeffi:<stadt>:…`. Sprache, Darstellung, Homescreen-Hinweis
 * und Bestätigungen gelten für alle Städte und behalten ihre Schlüssel.
 *
 * Bis 2026-12 lagen die Stadtdaten ohne Stadt im Schlüssel
 * (`oeffi:meine-linien`). `migrateCityStorage` übernimmt sie einmalig für die
 * Standardstadt. Ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei
 * direkt lädt.
 */
import { DEFAULT_CITY, type CityKey } from './site/cities.ts'

/** Stadtbezogene Einträge: Name im neuen Schlüssel → bisheriger Schlüssel ohne Stadt. */
const LEGACY_KEYS = {
  'meine-linien': 'oeffi:meine-linien',
  'monitor:favorites': 'oeffi:monitor:favorites',
  'monitor:recent': 'oeffi:monitor:recent',
  'monitor:idScheme': 'oeffi:monitor:idScheme',
} as const

export type CityStorageName = keyof typeof LEGACY_KEYS

export function cityStorageKey(name: CityStorageName, city: CityKey = DEFAULT_CITY): string {
  return `oeffi:${city}:${name}`
}

type MigrationStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Übernimmt die bisherigen Einträge unter die Schlüssel der Stadt. Je Eintrag:
 * erst schreiben, dann zurücklesen, erst danach den alten Schlüssel löschen.
 * Bricht der Browser mittendrin ab (Speicher voll, Tab geschlossen), bleibt
 * der alte Eintrag stehen und der nächste Start setzt fort. Gibt es den neuen
 * Schlüssel schon, gewinnt er: Der alte Eintrag ist dann ein Rest einer
 * früheren Übernahme. Gibt die Zahl der übernommenen Einträge zurück.
 */
export function migrateCityStorage(storage: MigrationStorage | undefined = globalThis.localStorage, city: CityKey = DEFAULT_CITY): number {
  let moved = 0
  for (const name of Object.keys(LEGACY_KEYS) as CityStorageName[]) {
    try {
      const legacyKey = LEGACY_KEYS[name]
      const value = storage?.getItem(legacyKey)
      if (!storage || value === null || value === undefined) continue
      const key = cityStorageKey(name, city)
      if (storage.getItem(key) === null) {
        storage.setItem(key, value)
        if (storage.getItem(key) !== value) continue
        moved++
      }
      storage.removeItem(legacyKey)
    } catch {
      // Privacy-Modus oder voller Speicher: alter Eintrag bleibt, nächster Start versucht es wieder.
    }
  }
  return moved
}

// Vor dem ersten Lesen: Jedes Modul, das einen Stadt-Schlüssel braucht,
// importiert diese Datei und stößt damit die Übernahme an. Im Server-Rendering
// und unter `node --test` gibt es kein localStorage, dort passiert nichts.
try {
  if (typeof localStorage !== 'undefined') migrateCityStorage(localStorage)
} catch {
  // Zugriff auf localStorage gesperrt: nichts zu übernehmen.
}
