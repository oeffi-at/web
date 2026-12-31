// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Export/Import der Einstellungen (Task E2, erweitert für das lokale Konto):
 * gemerkte Linien, Lieblingshaltestellen, Sprache,
 * Hell-/Dunkelmodus und auf Wunsch der Haltestellen-Verlauf, als Datei oder
 * als kurzer Text-Code. Keine Sync-ID, kein Server. Das Format trägt eine Version:
 * - 1: nur Linien und Haltestellen.
 * - 2: dazu Sprache, Design und auf Wunsch der Verlauf.
 * - 3: Linien, Haltestellen und Verlauf stehen je Stadt unter `cities`
 *   (Plan „Mehrere Städte“, docs/STAEDTE.md); Sprache und Design gelten für alle.
 * Ältere Dateien und Codes werden weiter gelesen und gelten für Wien.
 * Ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei direkt lädt.
 */
import { normalizeMyLines } from './myLines.ts'
import { DEFAULT_CITY, type CityKey } from './site/cities.ts'

export const SETTINGS_FORMAT = 'wien.öffi.at/einstellungen'
export const SETTINGS_VERSION = 3
const CODE_PATTERN = /^OEFFI(\d+)\./
const MAX_STATIONS = 50
/** Länge des Haltestellen-Verlaufs; gilt auch für monitorHistory.ts. */
export const MAX_RECENT = 10
/** Ein Code oder eine Datei über dieser Größe ist sicher keine Einstellungsdatei. */
const MAX_INPUT_CHARS = 20_000

export const PROFILE_LOCALES = ['de-AT', 'en'] as const
export const THEME_MODES = ['light', 'dark', 'system'] as const
export type ProfileLocale = (typeof PROFILE_LOCALES)[number]
export type ThemeMode = (typeof THEME_MODES)[number]

export interface StationRef {
  id: number
  name: string
  municipality: string
}

export interface RecentStationRef extends StationRef {
  viewedAt: string
}

/**
 * Felder, die fehlen (`undefined`), lässt ein Import unangetastet. So ändert
 * eine Datei aus Version 1 weder Sprache noch Design noch Verlauf.
 * `null` bei Sprache/Design heißt: auf diesem Gerät nie gewählt.
 */
export interface Settings {
  myLines: string[]
  favoriteStations: StationRef[]
  recentStations?: RecentStationRef[]
  locale?: ProfileLocale | null
  theme?: ThemeMode | null
}

/** Was in einer Sicherung zu einer Stadt gehört. */
export interface CitySettingsSection {
  myLines: string[]
  favoriteStations: StationRef[]
  recentStations?: RecentStationRef[]
}

export interface SettingsFile {
  format: typeof SETTINGS_FORMAT
  version: number
  exportedAt: string
  locale: ProfileLocale | null
  theme: ThemeMode | null
  /** Schlüssel ist die Stadt aus src/lib/site/cities.ts (`wien`). */
  cities: Record<string, CitySettingsSection>
}

export type ParseResult = { ok: true; settings: Settings } | { ok: false; error: 'empty' | 'tooLarge' | 'invalid' | 'newerVersion' }

export function normalizeStations(value: unknown, max: number = MAX_STATIONS): StationRef[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<number>()
  const out: StationRef[] = []
  for (const s of value) {
    if (!s || typeof s !== 'object') continue
    const { id, name, municipality } = s as Record<string, unknown>
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 || seen.has(id)) continue
    if (typeof name !== 'string' || name.trim() === '' || name.length > 120) continue
    seen.add(id)
    out.push({ id, name: name.trim(), municipality: typeof municipality === 'string' ? municipality.slice(0, 80) : '' })
  }
  return out.slice(0, max)
}

/** Wie normalizeStations, behält aber den Zeitpunkt (ISO); Einträge ohne gültigen Zeitpunkt fallen weg. */
export function normalizeRecent(value: unknown): RecentStationRef[] {
  if (!Array.isArray(value)) return []
  const out: RecentStationRef[] = []
  for (const entry of value) {
    if (out.length >= MAX_RECENT) break
    if (!entry || typeof entry !== 'object') continue
    const at = (entry as Record<string, unknown>).viewedAt
    if (typeof at !== 'string' || at.length > 40 || Number.isNaN(Date.parse(at))) continue
    const [station] = normalizeStations([entry])
    if (!station || out.some((s) => s.id === station.id)) continue
    out.push({ ...station, viewedAt: at })
  }
  return out
}

function pickEnum<T extends readonly string[]>(values: T, value: unknown): T[number] | null {
  return (values as readonly unknown[]).includes(value) ? (value as T[number]) : null
}

export function normalizeLocale(value: unknown): ProfileLocale | null {
  return pickEnum(PROFILE_LOCALES, value)
}

export function normalizeTheme(value: unknown): ThemeMode | null {
  return pickEnum(THEME_MODES, value)
}

/** Der Verlauf kommt nur mit, wenn `settings.recentStations` gesetzt ist (Häkchen auf der Seite). */
export function buildSettingsFile(settings: Settings, now: Date = new Date(), city: CityKey = DEFAULT_CITY): SettingsFile {
  const section: CitySettingsSection = {
    myLines: normalizeMyLines(settings.myLines),
    favoriteStations: normalizeStations(settings.favoriteStations),
  }
  if (settings.recentStations) section.recentStations = normalizeRecent(settings.recentStations)
  return {
    format: SETTINGS_FORMAT,
    version: SETTINGS_VERSION,
    exportedAt: now.toISOString(),
    locale: normalizeLocale(settings.locale),
    theme: normalizeTheme(settings.theme),
    cities: { [city]: section },
  }
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(code: string): string {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)))
}

/** Kurzer Text-Code zum Kopieren, ohne Zeitstempel des Exports. */
export function encodeSettingsCode(settings: Settings, city: CityKey = DEFAULT_CITY): string {
  const file = buildSettingsFile(settings, undefined, city)
  const section = file.cities[city]
  const cityData: Record<string, unknown> = { l: section.myLines, s: section.favoriteStations.map((s) => [s.id, s.name, s.municipality]) }
  if (section.recentStations) cityData.r = section.recentStations.map((s) => [s.id, s.name, s.municipality, s.viewedAt])
  const data: Record<string, unknown> = { v: file.version, c: { [city]: cityData } }
  if (file.locale) data.lo = file.locale
  if (file.theme) data.th = file.theme
  return `OEFFI${file.version}.` + toBase64Url(JSON.stringify(data))
}

/** Abschnitt einer Stadt aus `cities` (Datei) bzw. `c` (Code), oder `null`, wenn er fehlt. */
function citySection(value: unknown, city: CityKey): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || !Object.hasOwn(value, city)) return null
  const section = (value as Record<string, unknown>)[city]
  return section && typeof section === 'object' && !Array.isArray(section) ? (section as Record<string, unknown>) : null
}

/** Nur Version 2 trägt Sprache und Design; bei Version 1 bleiben die Felder undefined. */
function settingsFrom(version: number, raw: { myLines: unknown; favoriteStations: unknown; recentStations: unknown; locale: unknown; theme: unknown }): Settings {
  const settings: Settings = { myLines: normalizeMyLines(raw.myLines), favoriteStations: normalizeStations(raw.favoriteStations) }
  if (version >= 2) {
    settings.locale = normalizeLocale(raw.locale)
    settings.theme = normalizeTheme(raw.theme)
    if (Array.isArray(raw.recentStations)) settings.recentStations = normalizeRecent(raw.recentStations)
  }
  return settings
}

/**
 * Der Code speichert Haltestellen platzsparend als Arrays (`[id, name, gemeinde]`).
 * Macht daraus Objekte mit den genannten Feldern; was kein Array ist, wird
 * `null` und fällt danach in normalizeStations/normalizeRecent weg.
 */
function tupleObjects(value: unknown, fields: readonly string[]): unknown[] | undefined {
  if (!Array.isArray(value)) return undefined
  return value.map((entry) => (Array.isArray(entry) ? Object.fromEntries(fields.map((field, i) => [field, entry[i]])) : null))
}

/**
 * Liest eine Einstellungsdatei (JSON) oder einen Text-Code. Überschreibt
 * nichts; das macht erst der Aufrufer. Ab Version 3 kommt der Abschnitt der
 * gewünschten Stadt zurück; fehlt er, ist die Sicherung für diese Stadt
 * nicht brauchbar (`invalid`), statt die Listen still zu leeren.
 */
export function parseSettings(input: string, city: CityKey = DEFAULT_CITY): ParseResult {
  const text = input.trim()
  if (text === '') return { ok: false, error: 'empty' }
  if (text.length > MAX_INPUT_CHARS) return { ok: false, error: 'tooLarge' }
  try {
    const codeMatch = CODE_PATTERN.exec(text)
    if (codeMatch) {
      // Vorab am Präfix: ein Code aus einer neueren Version hat womöglich gar kein lesbares JSON.
      if (Number(codeMatch[1]) > SETTINGS_VERSION) return { ok: false, error: 'newerVersion' }
      const data = JSON.parse(fromBase64Url(text.slice(codeMatch[0].length))) as Record<string, unknown>
      if (typeof data.v !== 'number' || data.v < 1) return { ok: false, error: 'invalid' }
      if (data.v > SETTINGS_VERSION) return { ok: false, error: 'newerVersion' }
      const lists = data.v >= 3 ? citySection(data.c, city) : data
      if (!lists) return { ok: false, error: 'invalid' }
      return {
        ok: true,
        settings: settingsFrom(data.v, {
          myLines: lists.l,
          favoriteStations: tupleObjects(lists.s, ['id', 'name', 'municipality']) ?? [],
          recentStations: tupleObjects(lists.r, ['id', 'name', 'municipality', 'viewedAt']),
          locale: data.lo,
          theme: data.th,
        }),
      }
    }
    const data = JSON.parse(text) as Record<string, unknown> | null
    if (!data || data.format !== SETTINGS_FORMAT || typeof data.version !== 'number' || data.version < 1) return { ok: false, error: 'invalid' }
    if (data.version > SETTINGS_VERSION) return { ok: false, error: 'newerVersion' }
    const lists = data.version >= 3 ? citySection(data.cities, city) : data
    if (!lists) return { ok: false, error: 'invalid' }
    return { ok: true, settings: settingsFrom(data.version, { myLines: lists.myLines, favoriteStations: lists.favoriteStations, recentStations: lists.recentStations, locale: data.locale, theme: data.theme }) }
  } catch {
    return { ok: false, error: 'invalid' }
  }
}
