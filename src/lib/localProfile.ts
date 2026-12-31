// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Das lokale Konto: alle Einstellungen, die öffi für eine
 * Person speichert, liegen nur in diesem Browser. Dieses Modul kennt jeden
 * dazugehörigen Schlüssel und liest bzw. schreibt sie als Ganzes, damit
 * Einstellungsseite, Export/Import und Abfahrtsmonitor nicht je eigene
 * Schlüssel-Konstanten pflegen.
 *
 * Bewusst nicht Teil des Profils: `oeffi:install-hint` (gehört zum Gerät) und
 * `oeffi:confirmed:{id}` (kurzlebig, je Störung). „Lokale Daten löschen“
 * (localData.ts) erfasst sie trotzdem über das Präfix.
 *
 * Sprache und Design werden hier nur in den Speicher geschrieben. Damit sie
 * sofort gelten, ruft die Seite danach `setLocale` bzw. `setMode` auf.
 * Ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei direkt lädt.
 */
import { cityStorageKey } from './cityStorage.ts'
import { normalizeMyLines, readMyLines, writeMyLines } from './myLines.ts'
import { normalizeLocale, normalizeRecent, normalizeStations, normalizeTheme, type Settings } from './settingsTransfer.ts'

// Stadtbezogen (cityStorage.ts), hier für die Standardstadt.
export const FAVORITES_KEY = cityStorageKey('monitor:favorites')
export const RECENT_KEY = cityStorageKey('monitor:recent')
export const ID_SCHEME_KEY = cityStorageKey('monitor:idScheme')
/** Aktuelles Schema der Haltestellen-IDs (DIVA, oeffi-api ADR-0033). */
export const CURRENT_ID_SCHEME = 'diva-1'
export const LOCALE_KEY = 'oeffi:locale'
/** Schlüssel von mode-watcher (Standardwert, siehe +layout.svelte). */
export const THEME_KEY = 'mode-watcher-mode'
/** Zeitpunkt (ISO) der letzten Sicherung als Datei, Code oder Link. */
export const LAST_BACKUP_KEY = 'oeffi:profile:lastBackup'
/** Präfix der Merker „Störung schon bestätigt“ (DisruptionConfirmationCta.svelte); nicht Teil des Profils, nur zum Anzeigen gezählt. */
export const CONFIRMED_PREFIX = 'oeffi:confirmed:'

type ReadStorage = Pick<Storage, 'getItem'>
type WriteStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function readJson(storage: ReadStorage | undefined, key: string): unknown {
  try {
    const raw = storage?.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function readString(storage: ReadStorage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null
  } catch {
    return null
  }
}

/** Das ganze Profil dieses Browsers, inklusive Verlauf. */
export function readProfile(storage: ReadStorage | undefined = globalThis.localStorage): Required<Settings> {
  return {
    myLines: readMyLines(storage),
    favoriteStations: normalizeStations(readJson(storage, FAVORITES_KEY)),
    recentStations: normalizeRecent(readJson(storage, RECENT_KEY)),
    locale: normalizeLocale(readString(storage, LOCALE_KEY)),
    theme: normalizeTheme(readString(storage, THEME_KEY)),
  }
}

/**
 * Schreibt eingelesene Einstellungen. Fehlende Felder (`undefined`) und
 * `null` bei Sprache/Design lassen den Bestand stehen. Linien und
 * Lieblingshaltestellen werden ersetzt.
 */
export function writeProfile(settings: Settings, storage: WriteStorage | undefined = globalThis.localStorage): void {
  writeMyLines(settings.myLines, storage)
  try {
    if (!storage) return
    storage.setItem(FAVORITES_KEY, JSON.stringify(normalizeStations(settings.favoriteStations)))
    // Sicherungen gibt es erst seit 2026-12-05, also nach der DIVA-Umstellung
    // (2026-11-06): auch v1-Dateien enthalten schon DIVA-IDs. Ohne die Marke würde
    // die Migration in monitorHistory.ts sie noch einmal umschlüsseln.
    storage.setItem(ID_SCHEME_KEY, CURRENT_ID_SCHEME)
    if (settings.recentStations) storage.setItem(RECENT_KEY, JSON.stringify(normalizeRecent(settings.recentStations)))
    const locale = normalizeLocale(settings.locale)
    if (locale) storage.setItem(LOCALE_KEY, locale)
    const theme = normalizeTheme(settings.theme)
    if (theme) storage.setItem(THEME_KEY, theme)
  } catch {
    // Privacy-Modus: dann gelten die Einstellungen nur für diese Sitzung.
  }
}

/** Wie viele Störungen auf diesem Gerät schon bestätigt wurden (nur zum Anzeigen). */
export function countConfirmed(storage: Pick<Storage, 'length' | 'key'> | undefined = globalThis.localStorage): number {
  try {
    if (!storage) return 0
    let count = 0
    for (let i = 0; i < storage.length; i++) {
      if (storage.key(i)?.startsWith(CONFIRMED_PREFIX)) count++
    }
    return count
  } catch {
    return 0
  }
}

export function clearRecent(storage: Pick<Storage, 'removeItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.removeItem(RECENT_KEY)
  } catch {
    // Privacy-Modus: nichts gespeichert, nichts zu löschen.
  }
}

/**
 * „Zusammenführen“ beim Einlesen: Bestehendes bleibt, Neues kommt dazu
 * (ohne Doppelte). Sprache und Darstellung kommen nur mit, wenn auf diesem
 * Gerät noch keine gewählt ist. Den Verlauf vereinigt es nach Zeitpunkt,
 * neueste zuerst; ohne Verlauf in der Sicherung bleibt er unberührt.
 */
export function mergeSettings(current: Required<Settings>, incoming: Settings): Settings {
  const merged: Settings = {
    myLines: normalizeMyLines([...current.myLines, ...incoming.myLines]),
    favoriteStations: normalizeStations([...current.favoriteStations, ...incoming.favoriteStations]),
    locale: current.locale ?? incoming.locale ?? null,
    theme: current.theme ?? incoming.theme ?? null,
  }
  if (incoming.recentStations) {
    const all = [...current.recentStations, ...incoming.recentStations].sort((a, b) => Date.parse(b.viewedAt) - Date.parse(a.viewedAt))
    merged.recentStations = normalizeRecent(all)
  }
  return merged
}

export function markBackedUp(now: Date = new Date(), storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(LAST_BACKUP_KEY, now.toISOString())
  } catch {
    // Privacy-Modus: dann gibt es eben keine Erinnerung.
  }
}

export function readLastBackup(storage: ReadStorage | undefined = globalThis.localStorage): Date | null {
  const raw = readString(storage, LAST_BACKUP_KEY)
  const time = raw ? Date.parse(raw) : NaN
  return Number.isNaN(time) ? null : new Date(time)
}

/** `true`/`false` je nach Antwort des Browsers, `null`, wenn er die Storage-API nicht kennt. */
export type PersistState = boolean | null

type StorageManagerLike = { persisted?: () => Promise<boolean>; persist?: () => Promise<boolean> }

function storageManager(): StorageManagerLike | undefined {
  return typeof navigator === 'undefined' ? undefined : (navigator.storage as StorageManagerLike | undefined)
}

export async function isStoragePersisted(manager: StorageManagerLike | undefined = storageManager()): Promise<PersistState> {
  try {
    return manager?.persisted ? await manager.persisted() : null
  } catch {
    return null
  }
}

/**
 * Bittet den Browser, die Daten nicht von sich aus zu löschen (etwa Safari
 * nach 7 Tagen ohne Besuch). Chrome entscheidet ohne Rückfrage, Firefox
 * fragt nach. Wird beim ersten Merken und per Knopf aufgerufen.
 */
export async function requestPersistentStorage(manager: StorageManagerLike | undefined = storageManager()): Promise<PersistState> {
  try {
    if (!manager?.persist) return null
    if (manager.persisted && (await manager.persisted())) return true
    return await manager.persist()
  } catch {
    return null
  }
}
