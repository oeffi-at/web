// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/** Zeilenmodell für DotMatrixPanel.svelte — Koordinaten in Punkten, nicht Pixeln. */
export type MatrixTone = 'on' | 'dim'
/**
 * `led`: gelbe LED-Matrix der aktuellen U-Bahn-Anzeiger, `tram`: gelbe
 * Matrix der Bim-Anzeiger, `segment`: ältere U-Bahn-Anzeiger mit einem
 * eigenen graugrünen Rechteckfeld je Zeichen, `lcd`: graue Bim-Anzeiger mit
 * gelben LCD-Segmenten auf dunklem Grund.
 */
export type MatrixVariant = 'led' | 'tram' | 'segment' | 'lcd'

export interface MatrixCell {
  text: string
  /** Linke Kante in Punkten. */
  x: number
  /** Verfügbare Breite in Punkten (Text wird daran abgeschnitten). */
  w: number
  align?: 'left' | 'right' | 'center'
  tone?: MatrixTone
  /** Blinkt (z. B. „*" = Fahrzeug fährt ein). */
  blink?: boolean
  /** 2 = doppelt hohe/breite Zeichen (Liniennummer, Minuten), ragt in die Folgezeile. */
  scale?: 1 | 2
  /** Vertikaler Versatz in Punkten gegenüber der Zeilenoberkante. */
  dy?: number
  /**
   * Springt im Takt zwischen `x` und `x + dx` hin und her — der „*" der
   * U-Bahn-Anzeiger, wenn der Zug einfährt (wandert zwischen den letzten
   * zwei Zeichenfeldern).
   */
  alternate?: { dx: number }
}

/** Senkrechte Linie aus Punkten (Trennstrich zwischen Linie und Ziel). */
export interface MatrixBar {
  x: number
  /** Höhe in Punkten ab Zeilenoberkante. */
  h: number
  tone?: MatrixTone
}

export interface MatrixRow {
  cells: MatrixCell[]
  /** Laufschrift über die ganze Breite statt fester Zellen. */
  ticker?: string
  bars?: MatrixBar[]
  /** Trennfuge zwischen zwei Anzeigemodulen über dieser Zeile. */
  divider?: boolean
}

/** Glyphenhöhe (7 + 2 Unterlänge) plus 2 Punkte Zeilenabstand. */
export const MATRIX_ROW_PITCH = 11

/** Takt des wandernden Sterns in ms. */
export const ALTERNATE_MS = 600

/**
 * Position einer `alternate`-Zelle zum Zeitpunkt `now`. Ohne Bewegung
 * (`reducedMotion`) steht sie fest auf dem zweiten Feld.
 */
export function alternateX(now: number, x: number, dx: number, reducedMotion = false): number {
  if (reducedMotion) return x + dx
  return Math.floor(now / ALTERNATE_MS) % 2 === 0 ? x : x + dx
}

/** Höhe einer U-Bahn-Anzeige in Punkten: zwei Zeilen plus Rand (BoardUBahn.svelte). */
export const UBAHN_UNIT_DOTS = 22
/** „U-Bahn alt": Breite des Druckfelds samt Abstand, in Anzeigenhöhen (siehe `.print` in BoardUBahn.svelte). */
export const SEGMENT_PRINT_UNITS = 1.12
/** „U-Bahn alt": Zeichenfelder je Zeile — wie die echten U3-Anzeiger, unabhängig von der iframe-Breite. */
export const SEGMENT_FIELDS = 20
/** Breite eines Zeichenfelds in Punkten (= MONO_CELL in dotFont.ts; hier ohne Import, damit node --test die Datei lädt). */
const SEGMENT_FIELD_DOTS = 6

/**
 * Punktabstand der Anzeiger „U-Bahn alt" aus der Bildschirmbreite allein.
 *
 * Das aufgedruckte „Gleis"-Feld skaliert mit der Höhe der Anzeige, die
 * Höhe wiederum mit dem Punktabstand. Rechnete das Panel den Abstand aus
 * der verbleibenden Breite, schaukelte sich das gegenseitig auf (größere
 * Punkte → breiteres Druckfeld → schmalere Matrix → kleinere Punkte …); bei
 * manchen Breiten blieb die Leinwand dann höher als ihr Feld und wurde oben
 * angeschnitten. Geschlossen gerechnet: Druckfeld (`printUnits` × Höhe) plus
 * genau SEGMENT_FIELDS Zeichenfelder füllen `innerWidth`.
 *
 * Der Abstand ist deshalb nicht ganzzahlig: Die Felder wachsen mit der
 * Breite, statt dass mehr Felder hinzukommen — der echte Anzeiger hat
 * immer 20 je Zeile. Ein halber Prozent Luft fängt Rundungen im Layout ab,
 * damit das Raster nie auf 19 Felder abrundet.
 */
export function segmentPitch(innerWidth: number, unitDots: number, printUnits: number, fields = SEGMENT_FIELDS): number {
  if (!(innerWidth > 0)) return 0
  return (innerWidth / (fields * SEGMENT_FIELD_DOTS + printUnits * unitDots)) * 0.995
}
