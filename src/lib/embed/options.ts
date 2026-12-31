// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * URL-Vertrag der einbettbaren Anzeigen (`/embed/...`). Alle Optionen sind
 * Query-Parameter, damit ein `<iframe src>` ohne Skript auf der Gastseite
 * auskommt. Unbekannte oder ungültige Werte fallen still auf den Default
 * zurück — eine eingebettete Anzeige soll nie mit einer Fehlerseite enden,
 * nur weil jemand die URL von Hand angepasst hat.
 *
 * Bewusst ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei direkt
 * laden kann (reine Typimporte werden dabei entfernt).
 */
import type { ReadonlySearchParams } from '#lib/types/index.js'

export const EMBED_STYLES = ['oeffi', 'modern', 'tram', 'led', 'segment', 'mix', 'epaper', 'bahnhof', 'flughafen'] as const
export type EmbedStyle = (typeof EMBED_STYLES)[number]

/**
 * Stile der Störungsanzeige. Die Nachbildungen echter Wiener Anzeiger (Bim,
 * U-Bahn, Mix) zeigen Abfahrten wie ihr Vorbild; eine Meldungsliste passt
 * dort nicht hinein und ist für sie gesperrt.
 */
export const DISRUPTION_STYLES = ['oeffi', 'modern', 'epaper'] as const satisfies readonly EmbedStyle[]

/** Stil, mit dem eine Anzeige dieser Art tatsächlich erscheint: gesperrte Stile fallen auf öffi zurück. */
export function effectiveStyle(kind: EmbedKind, style: EmbedStyle): EmbedStyle {
  return kind === 'disruptions' && !(DISRUPTION_STYLES as readonly EmbedStyle[]).includes(style) ? 'oeffi' : style
}

/**
 * Stile nach dem Vorbild von Bahnhofs- und Flughafentafeln: eine Zeile je
 * Abfahrt mit Uhrzeit, feste dunkle Gestaltung wie das Vorbild (die
 * Farbschema-Option wirkt dort nicht).
 */
export const TIMETABLE_STYLES = ['bahnhof', 'flughafen'] as const satisfies readonly EmbedStyle[]

export function isTimetableStyle(style: EmbedStyle): boolean {
  return (TIMETABLE_STYLES as readonly EmbedStyle[]).includes(style)
}

/** Stile mit fester Farbgebung: Farbschema-Option wirkungslos. */
export function hasFixedTheme(style: EmbedStyle): boolean {
  return style === 'epaper' || isTimetableStyle(style)
}

export const EMBED_THEMES = ['auto', 'light', 'dark'] as const
export type EmbedTheme = (typeof EMBED_THEMES)[number]

/**
 * Generation des Bim-Anzeigers („Fahrgastinfoanzeige"): rotes Kastl (ab etwa
 * 2020) und dunkles am stahlblauen Mast (ab 2018, ID `blue`) mit LED-Matrix,
 * graues mit LCD (älter).
 */
export const EMBED_HOUSINGS = ['red', 'blue', 'grey'] as const
export type EmbedHousing = (typeof EMBED_HOUSINGS)[number]

/** U-Bahn-Hälfte des kombinierten Stils `mix`. */
export const EMBED_UBAHN_VARIANTS = ['led', 'segment'] as const
export type EmbedUbahnVariant = (typeof EMBED_UBAHN_VARIANTS)[number]

/**
 * „U-Bahn alt": Seite des aufgedruckten „Gleis 2" — je nach Blickrichtung
 * am Bahnsteig hängen die Anzeiger mit dem Aufdruck links oder rechts.
 */
export const EMBED_SIDES = ['left', 'right'] as const
export type EmbedSide = (typeof EMBED_SIDES)[number]

/**
 * `auto`: die Anzeige hat ihre natürliche Höhe und meldet sie per
 * postMessage an die Gastseite (static/embed.js passt den iframe an).
 * `fill`: füllt die vom iframe vorgegebene Höhe (ältere Einbettcodes).
 */
export const EMBED_HEIGHTS = ['fill', 'auto'] as const
export type EmbedHeight = (typeof EMBED_HEIGHTS)[number]

export type EmbedKind = 'departures' | 'disruptions'
export type EmbedLang = 'de-AT' | 'en'

export const MAX_EMBED_ROWS = 20

export interface EmbedOptions {
  style: EmbedStyle
  theme: EmbedTheme
  /** `null` = Sprache des Browsers (wie die Hauptseite). */
  lang: EmbedLang | null
  /** Nur diese Linien zeigen (Groß-/Kleinschreibung egal); leer = alle. */
  lines: string[]
  /** Höchstzahl an Zeilen; `null` = so viele, wie in die Höhe passen. */
  rows: number | null
  /** Störungshinweise der Haltestelle als Laufschrift/Infozeile. */
  alerts: boolean
  /** Aufzugsmeldungen in der Störungsanzeige mitzeigen. */
  elevators: boolean
  /** Nur Stil `tram` und `mix`. */
  housing: EmbedHousing
  /** Nur Stil `mix`. */
  ubahn: EmbedUbahnVariant
  /** Nur „U-Bahn alt" (Stil `segment`, oder `mix` mit `ubahn=segment`): Seite von „Gleis". */
  side: EmbedSide
  height: EmbedHeight
}

export const DEFAULT_EMBED_OPTIONS: EmbedOptions = {
  style: 'oeffi',
  theme: 'auto',
  lang: null,
  lines: [],
  rows: null,
  alerts: true,
  elevators: false,
  housing: 'red',
  ubahn: 'led',
  side: 'left',
  height: 'fill',
}

function oneOf<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback
}

function flag(value: string | null, fallback: boolean): boolean {
  if (value === '1' || value === 'true') return true
  if (value === '0' || value === 'false') return false
  return fallback
}

export function parseLines(value: string | null): string[] {
  if (!value) return []
  const seen = new Set<string>()
  for (const part of value.split(',')) {
    const line = part.trim().toUpperCase()
    if (/^[A-Z0-9]{1,6}$/.test(line)) seen.add(line)
  }
  return [...seen]
}

/**
 * Der frühere, frei erfundene Stil `lcd` ist entfallen; bereits eingebettete
 * Links zeigen stattdessen sein echtes Vorbild, die älteren U-Bahn-Anzeiger.
 */
function legacyStyle(style: string | null): string | null {
  return style === 'lcd' ? 'segment' : style
}

/**
 * `defaults`: Werte für fehlende oder ungültige Parameter — für die
 * Einbett-URL DEFAULT_EMBED_OPTIONS, im Konfigurator dessen Startwerte.
 */
export function parseEmbedOptions(params: ReadonlySearchParams, defaults: EmbedOptions = DEFAULT_EMBED_OPTIONS): EmbedOptions {
  const rowsRaw = Number(params.get('rows'))
  const lang = params.get('lang')
  return {
    style: oneOf(legacyStyle(params.get('style')), EMBED_STYLES, defaults.style),
    theme: oneOf(params.get('theme'), EMBED_THEMES, defaults.theme),
    lang: lang === 'en' ? 'en' : lang === 'de' ? 'de-AT' : defaults.lang,
    lines: params.get('lines') === null ? [...defaults.lines] : parseLines(params.get('lines')),
    rows: Number.isInteger(rowsRaw) && rowsRaw >= 1 ? Math.min(rowsRaw, MAX_EMBED_ROWS) : defaults.rows,
    alerts: flag(params.get('alerts'), defaults.alerts),
    elevators: flag(params.get('elevators'), defaults.elevators),
    housing: oneOf(params.get('housing'), EMBED_HOUSINGS, defaults.housing),
    ubahn: oneOf(params.get('ubahn'), EMBED_UBAHN_VARIANTS, defaults.ubahn),
    side: oneOf(params.get('side'), EMBED_SIDES, defaults.side),
    height: oneOf(params.get('height'), EMBED_HEIGHTS, defaults.height),
  }
}

/** Zeigt die Anzeige „U-Bahn alt" mit aufgedrucktem „Gleis" (nur dann zählt `side`)? */
export function usesSegmentPrint(options: Pick<EmbedOptions, 'style' | 'ubahn'>): boolean {
  return options.style === 'segment' || (options.style === 'mix' && options.ubahn === 'segment')
}

/** Query-String nur mit den vom Default abweichenden Optionen — kurze, lesbare Einbettcodes. */
export function embedQuery(input: EmbedOptions, kind: EmbedKind): string {
  const options = { ...input, style: effectiveStyle(kind, input.style) }
  const params = new URLSearchParams()
  if (options.style !== DEFAULT_EMBED_OPTIONS.style) params.set('style', options.style)
  // E-Paper, Bahnhof und Flughafen haben eine feste Farbgebung, das Farbschema bleibt dort aus dem Code.
  if (options.theme !== DEFAULT_EMBED_OPTIONS.theme && !hasFixedTheme(options.style)) params.set('theme', options.theme)
  if ((options.style === 'tram' || options.style === 'mix') && options.housing !== DEFAULT_EMBED_OPTIONS.housing) params.set('housing', options.housing)
  if (options.style === 'mix' && options.ubahn !== DEFAULT_EMBED_OPTIONS.ubahn) params.set('ubahn', options.ubahn)
  if (usesSegmentPrint(options) && options.side !== DEFAULT_EMBED_OPTIONS.side) params.set('side', options.side)
  if (options.height !== DEFAULT_EMBED_OPTIONS.height) params.set('height', options.height)
  if (options.lang) params.set('lang', options.lang === 'en' ? 'en' : 'de')
  if (options.lines.length > 0) params.set('lines', options.lines.join(','))
  if (options.rows !== null) params.set('rows', String(options.rows))
  if (kind === 'departures' && options.alerts !== DEFAULT_EMBED_OPTIONS.alerts) params.set('alerts', options.alerts ? '1' : '0')
  if (kind === 'disruptions' && options.elevators !== DEFAULT_EMBED_OPTIONS.elevators) params.set('elevators', options.elevators ? '1' : '0')
  const query = params.toString()
  // URLSearchParams kodiert das Komma in `lines` — für Menschen lesbarer ohne.
  return query ? '?' + query.replaceAll('%2C', ',') : ''
}

export function embedPath(kind: EmbedKind, stationId: number | null): string | null {
  if (kind === 'disruptions') return '/embed/stoerungen'
  return stationId !== null && Number.isSafeInteger(stationId) && stationId > 0
    ? `/embed/abfahrten/${stationId}`
    : null
}

/**
 * Abrufintervall der Abfahrten. E-Paper (`epaper`) nur jede Minute: Jede
 * Änderung lässt ein E-Ink-Display neu aufbauen, und Minutenangaben ändern
 * sich ohnehin höchstens einmal pro Minute.
 */
export function departuresRefreshMs(style: EmbedStyle): number {
  return style === 'epaper' ? 60_000 : 20_000
}

/** Empfohlene Startgröße je Stil (Breite × Höhe in px) — die Anzeige füllt jede Größe aus. */
export const EMBED_SIZES: Record<EmbedStyle, { width: number; height: number }> = {
  oeffi: { width: 420, height: 420 },
  modern: { width: 640, height: 360 },
  tram: { width: 560, height: 330 },
  led: { width: 640, height: 300 },
  segment: { width: 640, height: 300 },
  mix: { width: 640, height: 520 },
  // Übliche E-Ink-Displays sind 800 × 480 groß.
  epaper: { width: 800, height: 480 },
  bahnhof: { width: 800, height: 450 },
  flughafen: { width: 800, height: 420 },
}

function escapeAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

/**
 * Einbettcode: volle Breite, Höhe automatisch über static/embed.js; die
 * feste Höhe greift nur, falls die Gastseite das Skript nicht lädt.
 */
export function iframeSnippet(src: string, title: string, fallbackHeight: number, scriptSrc: string): string {
  return (
    `<iframe src="${escapeAttr(src)}" title="${escapeAttr(title)}" data-oeffi-embed ` +
    `style="width:100%;height:${fallbackHeight}px;border:0" loading="lazy"></iframe>\n` +
    `<script src="${escapeAttr(scriptSrc)}" async></script>`
  )
}

/**
 * Einbettcode ohne Skript (für Baukästen und Infobildschirme, die keine
 * Skripte erlauben): fester Rahmen, die Anzeige füllt ihn aus (`height=fill`).
 * Die Höhe so wählen, dass die Fußzeile mit den Vermerken sichtbar bleibt.
 */
export function iframeOnlySnippet(src: string, title: string, height: number): string {
  return (
    `<iframe src="${escapeAttr(src)}" title="${escapeAttr(title)}" ` +
    `style="width:100%;height:${height}px;border:0" loading="lazy"></iframe>`
  )
}
