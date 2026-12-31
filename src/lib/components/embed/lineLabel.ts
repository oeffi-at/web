// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { textWidth } from '#lib/embed/dotFont.js'
import type { MatrixCell } from './matrix'

/**
 * Liniennummer in doppelter Größe, wie auf den Wiener Anzeigern. Ein
 * Buchstabe hinter Ziffern („69A", „13A") steht klein und unten bündig
 * daneben — so passen Buslinien in dieselbe Spalte wie „D" oder „71".
 */
export function lineLabelCells(
  label: string,
  x: number,
  w: number,
  dy: number,
  align: 'left' | 'right' | 'center' = 'left',
): MatrixCell[] {
  const match = /^(\d+)([A-Z])$/.exec(label)
  const big = match ? match[1] : label
  const small = match ? match[2] : ''
  const bigW = textWidth(big) * 2
  const smallW = small ? textWidth(small) + 1 : 0
  // Passt die große Nummer nicht (z. B. „N25"), lieber einfach hoch und
  // vollständig als groß und abgeschnitten — eine falsche Linie wäre schlimmer.
  if (bigW + smallW > w) {
    const plainW = Math.min(w, textWidth(label))
    const plainX = align === 'right' ? x + w - plainW : align === 'center' ? x + Math.floor((w - plainW) / 2) : x
    return [{ text: label, x: plainX, w, dy: dy + 4 }]
  }
  const total = bigW + smallW
  const left = align === 'right' ? x + w - total : align === 'center' ? x + Math.floor((w - total) / 2) : x
  const cells: MatrixCell[] = [{ text: big, x: left, w: bigW, scale: 2, dy }]
  // Unten bündig: große Versalien enden bei dy + 14, kleine haben 7 Zeilen.
  if (small) cells.push({ text: small, x: left + bigW + 1, w: smallW, dy: dy + 7 })
  return cells
}
