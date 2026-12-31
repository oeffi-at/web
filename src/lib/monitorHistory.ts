// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * "Zuletzt gesucht" + "Favorisierte Haltestellen" (Mockup 2) — beides neu,
 * es gab vorher keine Haltestellen-Historie/-Favoriten irgendwo im Frontend.
 * Rein clientseitig in localStorage, kein Backend-Feld nötig (analog zum
 * bestehenden `oeffi:confirmed:${id}`-Muster in DisruptionConfirmationCta.svelte).
 * try/catch um jeden Zugriff: localStorage kann im Privacy-Modus werfen.
 */
import { CURRENT_ID_SCHEME, FAVORITES_KEY, ID_SCHEME_KEY, RECENT_KEY } from './localProfile.ts'
import { MAX_RECENT, type RecentStationRef, type StationRef } from './settingsTransfer.ts'

/** Dieselben Formen wie im lokalen Konto (settingsTransfer.ts), nur unter den hier gewohnten Namen. */
export type MonitorStationRef = StationRef
export type RecentSearch = RecentStationRef // viewedAt: ISO-Zeitstempel


function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Verlauf/Favoriten bleiben dann nur für die aktuelle Sitzung im Speicher.
  }
}

export function getRecentSearches(): RecentSearch[] {
  return readJson<RecentSearch[]>(RECENT_KEY, [])
}

/** Neueste zuerst, dedupliziert nach Haltestellen-ID, auf MAX_RECENT gedeckelt. */
export function addRecentSearch(station: MonitorStationRef): RecentSearch[] {
  const existing = getRecentSearches().filter(s => s.id !== station.id)
  const next = [{ ...station, viewedAt: new Date().toISOString() }, ...existing].slice(0, MAX_RECENT)
  writeJson(RECENT_KEY, next)
  return next
}

export function getFavorites(): MonitorStationRef[] {
  return readJson<MonitorStationRef[]>(FAVORITES_KEY, [])
}

export function isFavorite(id: number, favorites: MonitorStationRef[]): boolean {
  return favorites.some(f => f.id === id)
}

/** Toggled Favorit und gibt die neue Liste zurück (zum direkten Zuweisen an $state). */
export function toggleFavorite(station: MonitorStationRef, favorites: MonitorStationRef[]): MonitorStationRef[] {
  const next = isFavorite(station.id, favorites)
    ? favorites.filter(f => f.id !== station.id)
    : [...favorites, station]
  writeJson(FAVORITES_KEY, next)
  return next
}

export function removeFavorite(id: number, favorites: MonitorStationRef[]): MonitorStationRef[] {
  const next = favorites.filter(f => f.id !== id)
  writeJson(FAVORITES_KEY, next)
  return next
}

// ── ID-Schema-Migration (oeffi-api ADR-0033) ────────────────────────────
// `monitor_stations.id` war die Wiener-Linien-HALTESTELLEN_ID und ist jetzt
// die DIVA. Gespeicherte Favoriten/Verlaufseinträge tragen noch die alte ID
// — sie würden auf eine ANDERE Station zeigen oder ins Leere laufen. Einmalig
// pro Browser wird jeder Eintrag über Name + Gemeinde neu aufgelöst; was sich
// nicht eindeutig auflösen lässt, wird verworfen statt eine falsche Station
// zu behalten.

const ID_SCHEME = CURRENT_ID_SCHEME

/** Liefert die aktuelle Station zu Name + Gemeinde oder `null`. */
export type StationResolver = (ref: MonitorStationRef) => Promise<MonitorStationRef | null>

function markIdSchemeCurrent(): void {
  try {
    localStorage.setItem(ID_SCHEME_KEY, ID_SCHEME)
  } catch {
    // Dann läuft die Migration beim nächsten Aufruf erneut — idempotent.
  }
}

function idSchemeCurrent(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(ID_SCHEME_KEY) === ID_SCHEME
  } catch {
    return false
  }
}

/**
 * Löst gespeicherte Favoriten und Verlauf gegen das aktuelle ID-Schema auf.
 * Ein Resolver-Fehler (z. B. Netz weg) bricht ab, ohne etwas zu verändern und
 * ohne die Marke zu setzen — der nächste Seitenaufruf versucht es erneut.
 */
export async function migrateStoredStationIds(resolve: StationResolver): Promise<void> {
  if (idSchemeCurrent()) return
  const recent = getRecentSearches()
  const favorites = getFavorites()
  if (recent.length === 0 && favorites.length === 0) {
    markIdSchemeCurrent()
    return
  }
  try {
    const cache = new Map<string, MonitorStationRef | null>()
    const lookup = async (ref: MonitorStationRef) => {
      const key = `${ref.name}\u0000${ref.municipality}`
      if (!cache.has(key)) cache.set(key, await resolve(ref))
      return cache.get(key) ?? null
    }
    const nextFavorites: MonitorStationRef[] = []
    for (const f of favorites) {
      const r = await lookup(f)
      if (r && !nextFavorites.some((x) => x.id === r.id)) nextFavorites.push(r)
    }
    const nextRecent: RecentSearch[] = []
    for (const s of recent) {
      const r = await lookup(s)
      if (r && !nextRecent.some((x) => x.id === r.id)) nextRecent.push({ ...r, viewedAt: s.viewedAt })
    }
    writeJson(FAVORITES_KEY, nextFavorites)
    writeJson(RECENT_KEY, nextRecent)
    markIdSchemeCurrent()
  } catch {
    // Später erneut versuchen; bis dahin bleiben die alten Einträge unverändert.
  }
}
