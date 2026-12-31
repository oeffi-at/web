// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Welche Linien zu welchem Einbett-Stil passen. Die Wiener Anzeiger zeigen
 * nie U-Bahn und Bim/Bus gemeinsam: der U-Bahn-Bahnsteiganzeiger kennt nur
 * U-Bahn-Züge, der Bim-Haltestellenanzeiger nur Bim und Bus. Wer beides
 * will, nimmt den kombinierten Stil `mix`.
 *
 * Ohne `#lib`-Laufzeitimporte (Svelte-Icons in lineModes.ts sind unter
 * `node --test` nicht ladbar): Aufrufer übergeben die Klassifikation, wie
 * bei lineOrder.ts#sortLinesByType.
 */
import { isTimetableStyle, type EmbedStyle } from './options.ts'

export type LineBucket = 'u_bahn' | 'tram' | 'bus' | 'rail'
/** `ubahn` = U-Bahn, `surface` = alles, was an einer Haltestelle hält (Bim, Bus, Bahn). */
export type LineGroup = 'ubahn' | 'surface'
export type BucketOf = (line: string) => LineBucket | null

export function lineGroup(bucket: LineBucket | null): LineGroup {
  return bucket === 'u_bahn' ? 'ubahn' : 'surface'
}

export function groupsOf(lines: readonly string[], bucketOf: BucketOf): Set<LineGroup> {
  return new Set(lines.map((l) => lineGroup(bucketOf(l))))
}

/** Stile, die nur eine Liniengruppe zeigen können. */
export const STYLE_GROUP: Partial<Record<EmbedStyle, LineGroup>> = {
  tram: 'surface',
  led: 'ubahn',
  segment: 'ubahn',
}

/**
 * Verfügbare Stile. `strict`: der Nutzer hat Linien ausgewählt — dann muss
 * der Stil genau zu diesen passen. Ohne Auswahl zeigen Bim- und U-Bahn-Stil
 * einfach nur „ihre" Linien der Haltestelle; leere Gruppen (noch keine
 * Daten, oder Störungen ohne Filter) schränken nichts ein.
 */
export function stylesFor(groups: ReadonlySet<LineGroup>, strict: boolean, all: readonly EmbedStyle[]): EmbedStyle[] {
  const u = groups.has('ubahn')
  const s = groups.has('surface')
  const unknown = groups.size === 0
  return all.filter((style) => {
    if (style === 'oeffi' || style === 'modern' || style === 'epaper' || isTimetableStyle(style)) return true
    if (unknown) return true
    if (style === 'mix') return u && s
    const group = STYLE_GROUP[style]
    if (strict) return groups.size === 1 && groups.has(group!)
    return groups.has(group!)
  })
}

export type LineIssue =
  | { line: string; code: 'unknown' }
  | { line: string; code: 'notAtStation' }
  | { line: string; code: 'needsUbahn' }
  | { line: string; code: 'needsSurface' }

/**
 * Prüft die ausgewählten Linien. `known`: Linien, die es gibt (bei
 * Abfahrten: die dieser Haltestelle, dann `notAtStation`); `null` = keine
 * Daten, nicht prüfen.
 */
export function validateLines(
  lines: readonly string[],
  ctx: { known: ReadonlySet<string> | null; atStation: boolean; bucketOf: BucketOf },
  style: EmbedStyle,
): LineIssue[] {
  const issues: LineIssue[] = []
  const required = STYLE_GROUP[style]
  for (const line of lines) {
    if (ctx.known && !ctx.known.has(line)) {
      issues.push({ line, code: ctx.atStation ? 'notAtStation' : 'unknown' })
      continue
    }
    const group = lineGroup(ctx.bucketOf(line))
    if (required && group !== required) issues.push({ line, code: required === 'ubahn' ? 'needsUbahn' : 'needsSurface' })
  }
  return issues
}

/** Welche Zeilen ein Stil zeigt (für Embeds aus handgebauten URLs). */
export function showsLine(style: EmbedStyle, line: string, bucketOf: BucketOf): boolean {
  const required = STYLE_GROUP[style]
  return !required || lineGroup(bucketOf(line)) === required
}
