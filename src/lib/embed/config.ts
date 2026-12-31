// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Zustand des Konfigurators `/einbetten` als teilbare URL, dazu die
 * Vorlagen (Presets) und die zwei Varianten des Einbettcodes.
 *
 * Konfigurator-URL (`/einbetten?…`):
 *   - `kind=disruptions` (fehlt = Abfahrten), `station=<id>` (nur Abfahrten)
 *   - dieselben Optionsnamen wie die Einbett-URL (`style`, `theme`, `lang`,
 *     `lines`, `rows`, `alerts`, `elevators`, `housing`, `ubahn`, `side`;
 *     siehe options.ts) — fehlt eine, gilt der Konfigurator-Standard
 *   - `code=iframe` (fehlt = iframe + embed.js)
 *   - `preset=<id>` setzt eine Vorlage; ausdrückliche Parameter gehen vor
 *
 * Bewusst ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei direkt
 * laden kann.
 */
import {
  DEFAULT_EMBED_OPTIONS,
  effectiveStyle,
  parseEmbedOptions,
  usesSegmentPrint,
  type EmbedKind,
  type EmbedOptions,
} from './options.ts'
import type { ReadonlySearchParams } from '#lib/types/index.js'

/**
 * `script`: iframe + static/embed.js, Höhe passt sich dem Inhalt an.
 * `iframe`: nur der iframe mit fester Höhe, die Anzeige füllt sie aus — für
 * Baukästen und Infobildschirme, die keine Skripte erlauben.
 */
export const EMBED_CODE_VARIANTS = ['script', 'iframe'] as const
export type EmbedCodeVariant = (typeof EMBED_CODE_VARIANTS)[number]

/** Startwerte des Konfigurators: wie die Einbett-URL, aber Stil „Wiener Mix". */
export const BUILDER_DEFAULTS: EmbedOptions = { ...DEFAULT_EMBED_OPTIONS, style: 'mix', height: 'auto' }

export const EMBED_PRESET_IDS = ['verein', 'hotel', 'artikel', 'display'] as const
export type EmbedPresetId = (typeof EMBED_PRESET_IDS)[number]

export interface EmbedPreset {
  kind: EmbedKind
  code: EmbedCodeVariant
  /** Abweichungen von BUILDER_DEFAULTS. */
  options: Partial<EmbedOptions>
}

/**
 * Vorlagen für typische Einsätze. Sie setzen nur Darstellung und Umfang —
 * die Haltestelle bleibt, wie sie gewählt ist.
 */
export const EMBED_PRESETS: Record<EmbedPresetId, EmbedPreset> = {
  // Vereinswebsite: unauffällig im Seitenlayout, wenige Zeilen, Höhe passt sich an.
  verein: { kind: 'departures', code: 'script', options: { style: 'oeffi', rows: 4 } },
  // Hotel/Empfang: Bildschirm wie am Bahnsteig, Sprache wie der Browser der Gäste.
  hotel: { kind: 'departures', code: 'script', options: { style: 'modern', theme: 'dark', rows: 6 } },
  // Zeitungsartikel: aktuelle Störungen, hell wie der Artikeltext.
  artikel: { kind: 'disruptions', code: 'script', options: { style: 'oeffi', theme: 'light', rows: 5 } },
  // Desktop-Infodisplay: fester Rahmen, den die Anzeige ausfüllt, ohne Skript.
  display: { kind: 'departures', code: 'iframe', options: { style: 'mix', theme: 'dark' } },
}

export interface BuilderConfig {
  kind: EmbedKind
  stationId: number | null
  options: EmbedOptions
  code: EmbedCodeVariant
}

export function isPresetId(value: string | null): value is EmbedPresetId {
  return value !== null && (EMBED_PRESET_IDS as readonly string[]).includes(value)
}

/** Vorlage auf die Startwerte anwenden (nicht auf den aktuellen Stand: sonst blieben Reste stehen). */
export function presetConfig(id: EmbedPresetId, stationId: number | null): BuilderConfig {
  const preset = EMBED_PRESETS[id]
  return {
    kind: preset.kind,
    stationId: preset.kind === 'departures' ? stationId : null,
    options: { ...BUILDER_DEFAULTS, ...preset.options, height: preset.code === 'iframe' ? 'fill' : 'auto' },
    code: preset.code,
  }
}

/** Liest die Konfigurator-URL; ungültige Werte fallen still auf den Standard zurück. */
export function parseBuilderConfig(params: ReadonlySearchParams): BuilderConfig {
  const presetId = params.get('preset')
  const stationRaw = Number(params.get('station'))
  const stationId = params.get('station') !== null && Number.isSafeInteger(stationRaw) && stationRaw > 0 ? stationRaw : null
  const base = isPresetId(presetId) ? presetConfig(presetId, stationId) : null

  const kindParam = params.get('kind')
  const kind: EmbedKind = kindParam === 'disruptions' ? 'disruptions' : kindParam === 'departures' ? 'departures' : (base?.kind ?? 'departures')
  const codeParam = params.get('code')
  const code: EmbedCodeVariant = codeParam === 'iframe' ? 'iframe' : codeParam === 'script' ? 'script' : (base?.code ?? 'script')

  // Fehlende oder ungültige Parameter: Wert der Vorlage bzw. des Konfigurator-Standards.
  const options = parseEmbedOptions(params, base?.options ?? BUILDER_DEFAULTS)
  options.height = code === 'iframe' ? 'fill' : 'auto'
  // Bim-, U-Bahn- und Mix-Stil gibt es nur für Abfahrten.
  options.style = effectiveStyle(kind, options.style)
  return { kind, stationId: kind === 'departures' ? stationId : null, options, code }
}

/** Query-String der Konfigurator-URL, nur mit Abweichungen vom Standard (Gegenstück zu parseBuilderConfig). */
export function builderQuery(config: BuilderConfig): string {
  const { kind, options: o } = config
  const d = BUILDER_DEFAULTS
  const params = new URLSearchParams()
  if (kind === 'disruptions') params.set('kind', 'disruptions')
  else if (config.stationId !== null) params.set('station', String(config.stationId))
  if (o.style !== d.style) params.set('style', o.style)
  if (o.theme !== d.theme) params.set('theme', o.theme)
  if (o.lang) params.set('lang', o.lang === 'en' ? 'en' : 'de')
  if (o.lines.length > 0) params.set('lines', o.lines.join(','))
  if (o.rows !== null) params.set('rows', String(o.rows))
  if (kind === 'departures' && o.alerts !== d.alerts) params.set('alerts', o.alerts ? '1' : '0')
  if (kind === 'disruptions' && o.elevators !== d.elevators) params.set('elevators', o.elevators ? '1' : '0')
  if ((o.style === 'tram' || o.style === 'mix') && o.housing !== d.housing) params.set('housing', o.housing)
  if (o.style === 'mix' && o.ubahn !== d.ubahn) params.set('ubahn', o.ubahn)
  if (usesSegmentPrint(o) && o.side !== d.side) params.set('side', o.side)
  if (config.code !== 'script') params.set('code', config.code)
  const query = params.toString()
  return query ? '?' + query.replaceAll('%2C', ',') : ''
}
