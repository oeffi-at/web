// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Share-Bilder (og:image, 1200×630) als satori-Elementbaum — reine
 * Funktionen ohne Laufzeitimporte, damit `node --test` sie direkt laden kann.
 * Gerendert wird in render.ts (satori → SVG → resvg-wasm → PNG).
 *
 * Gestaltung: dunkler Grund, WL-roter Akzentbalken, Linien-Badges in den
 * Linienfarben (#lib/lineColor), Symbol des Meldungstyps (Lucide-Pfade, ISC),
 * öffi.at-Vermerk und Quellenvermerk der Daten in der Fußzeile (wie in den
 * Einbettungen, siehe /lizenzen).
 */

export const OG_WIDTH = 1200
export const OG_HEIGHT = 630

/** Maximal sichtbare Linien-Badges; der Rest wird als „+N" zusammengefasst. */
export const MAX_BADGES = 8

const BG = '#0b0f14'
const FG = '#ffffff'
const MUTED = '#9aa4b1'
const BRAND_RED = '#e60012'

export interface OgLine {
  name: string
  color: string
  /** Schrift auf `color`; fehlt sie, weiß. */
  textColor?: string
}

export interface DisruptionCardInput {
  title: string
  /** Meldungstyp, z. B. „Störung", „Bauarbeiten", „Aufzug". */
  typeLabel: string
  /** Kategorie der Datenquelle, z. B. „Rettungseinsatz"; `null` = keine eigene Zeile. */
  categoryLabel: string | null
  /** Akzentfarbe des Meldungstyps (Dark-Theme-Ton aus layout.css). */
  accent: string
  /** SVG-Pfade (`d`) des Typ-Symbols, 24×24-Raster. */
  iconPaths: string[]
  /** „Aktiv", „Beendet", „Geplant". */
  statusLabel: string
  lines: OgLine[]
  /** Quellenvermerk, z. B. „Datenquelle: Stadt Wien – data.wien.gv.at". */
  attribution: string
  /** öffi.at-Wortmarke als Data-URI (dunkle Variante); `null` = Textmarke. */
  logo: string | null
}

export interface StationCardInput {
  name: string
  /** Kleine Zeile über dem Namen, z. B. „Haltestelle · Live-Abfahrten". */
  kicker: string
  lines: OgLine[]
  attribution: string
  logo: string | null
}

/** Satori-Knoten (React-Element-Form ohne React). */
export interface OgNode {
  type: string
  props: { style?: Record<string, string | number>; children?: OgChild | OgChild[]; [key: string]: unknown }
}
type OgChild = OgNode | string

function el(type: string, style: Record<string, string | number>, children?: OgChild | OgChild[], extra: Record<string, unknown> = {}): OgNode {
  return { type, props: { style, children, ...extra } }
}

/** Schriftgröße des Titels nach Länge, damit lange Meldungen in drei Zeilen passen. */
export function titleFontSize(title: string): number {
  if (title.length > 110) return 44
  if (title.length > 70) return 52
  return 62
}

/** Sichtbare Badges + Anzahl der weggelassenen Linien. */
export function visibleLines(lines: OgLine[], max = MAX_BADGES): { shown: OgLine[]; hidden: number } {
  return { shown: lines.slice(0, max), hidden: Math.max(0, lines.length - max) }
}

function badges(lines: OgLine[], size: 'md' | 'lg'): OgNode | null {
  if (lines.length === 0) return null
  const { shown, hidden } = visibleLines(lines)
  const h = size === 'lg' ? 64 : 52
  const fs = size === 'lg' ? 32 : 26
  const items: OgChild[] = shown.map((l) =>
    el('div', {
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: h, minWidth: h, padding: '0 14px', borderRadius: 8,
      background: l.color, color: l.textColor ?? '#ffffff', fontSize: fs, fontWeight: 700,
    }, l.name),
  )
  if (hidden > 0) items.push(el('div', { display: 'flex', alignItems: 'center', height: h, color: MUTED, fontSize: fs, fontWeight: 700 }, `+${hidden}`))
  return el('div', { display: 'flex', flexWrap: 'wrap', gap: 12 }, items)
}

function icon(paths: string[], color: string, size: number): OgNode {
  return el('svg', { width: size, height: size }, paths.map((d) => ({
    type: 'path',
    props: { d, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
  })), { width: size, height: size, viewBox: '0 0 24 24' })
}

/** Rahmen: Akzentbalken oben, Inhalt, Fußzeile mit Marke und Quellenvermerk. */
function frame(accent: string, content: OgChild[], attribution: string, logo: string | null): OgNode {
  return el('div', {
    width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
    background: BG, color: FG, fontFamily: 'Inter',
  }, [
    el('div', { display: 'flex', height: 14, background: accent }),
    el('div', { display: 'flex', flexDirection: 'column', flexGrow: 1, padding: '48px 64px 0', gap: 28 }, content),
    el('div', {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 64px', height: 96, borderTop: '1px solid #1f2731',
    }, [
      logo
        // Wortmarke 816×285 (src/lib/assets/logo-wordmark-dark.svg).
        ? el('img', { height: 56, width: 160 }, undefined, { src: logo, width: 160, height: 56 })
        : el('span', { color: FG, fontSize: 36, fontWeight: 700 }, 'öffi.at'),
      el('span', { color: MUTED, fontSize: 20 }, attribution),
    ]),
  ])
}

export function disruptionCard(input: DisruptionCardInput): OgNode {
  const head = el('div', { display: 'flex', alignItems: 'center', gap: 16 }, [
    icon(input.iconPaths, input.accent, 44),
    el('span', { color: input.accent, fontSize: 30, fontWeight: 700 }, input.typeLabel),
    ...(input.categoryLabel && input.categoryLabel !== input.typeLabel
      ? [el('span', { color: MUTED, fontSize: 30 }, `· ${input.categoryLabel}`)]
      : []),
    el('span', {
      marginLeft: 'auto', padding: '6px 16px', borderRadius: 999,
      border: `2px solid ${MUTED}`, color: MUTED, fontSize: 22, fontWeight: 700,
    }, input.statusLabel),
  ])
  const title = el('div', {
    display: 'block', fontSize: titleFontSize(input.title), fontWeight: 700,
    lineHeight: 1.15, lineClamp: 3,
  }, input.title)
  const content: OgChild[] = [head, title]
  const b = badges(input.lines, 'md')
  if (b) content.push(el('div', { display: 'flex', marginTop: 'auto', paddingBottom: 36 }, [b]))
  return frame(input.accent, content, input.attribution, input.logo)
}

export function stationCard(input: StationCardInput): OgNode {
  const content: OgChild[] = [
    el('span', { color: MUTED, fontSize: 30, fontWeight: 700 }, input.kicker),
    el('div', { display: 'block', fontSize: titleFontSize(input.name) + 10, fontWeight: 700, lineHeight: 1.1, lineClamp: 2 }, input.name),
  ]
  const b = badges(input.lines, 'lg')
  if (b) content.push(el('div', { display: 'flex', marginTop: 'auto', paddingBottom: 36 }, [b]))
  return frame(BRAND_RED, content, input.attribution, input.logo)
}
