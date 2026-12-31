// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Single source of truth for a line's display color (Wien transit colors),
 * used by LineBadge.svelte and, since PR5.1, the line-route page's own
 * schematic diagram/header badge directly. Extracted so both consumers use
 * the exact same table — no second, parallel color table (PR5.1 §H: the
 * "U4 renders red" bug was caused by exactly that, a second, wrong color
 * source — oeffi-api's `route.line.color`, which resolves through
 * `modes.color_default`, one shared value per transport MODE, not per
 * line).
 */
import { LINE } from './tokens.ts'

/** Farben wie im GTFS-Fahrplan der Wiener Linien. Werte: design/tokens/base.json. */
const COLOR_MAP: Record<string, string> = {
  U1: LINE.u1,
  U2: LINE.u2,
  U3: LINE.u3,
  U4: LINE.u4,
  U6: LINE.u6,
  WLB: LINE.wlb,
  // Badner Bahn unter ihrem früheren Monitor-Namen (oeffi-api ADR-0048).
  LB: LINE.wlb,
}

export function lineColor(line: string): string {
  if (COLOR_MAP[line]) return COLOR_MAP[line]
  if (/^N/.test(line)) return LINE.bus // Night bus
  if (/^U/.test(line)) return COLOR_MAP.U1 // U-Bahn fallback
  if (/^\d{1,2}$|^[DO]$|^U2Z$/.test(line)) return LINE.tram // Tram
  return LINE.bus // Bus
}

/** Schriftfarbe auf der Linienfarbe, wie bei den Wiener Linien: weiß, Nachtbusse gelb. */
export function lineTextColor(line: string): string {
  return /^N\d+$/.test(line) ? LINE['night-text'] : LINE.text
}
