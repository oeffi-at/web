// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Line } from '#lib/types/index.js'
import type { Component } from 'svelte'
import TrainFrontTunnel from '@lucide/svelte/icons/train-front-tunnel'
import TramFront from '@lucide/svelte/icons/tram-front'
import Bus from '@lucide/svelte/icons/bus'
import TrainFront from '@lucide/svelte/icons/train-front'

/**
 * Bucketing der 8 Wiener-Linien-Modes (`Line.mode.slug`, siehe
 * oeffi-api/.../20260816130000_wiener_linien_core_schema.ts) auf die 4
 * UI-Piktogramme (U-Bahn/Tram/Bus/Bahn) — von Karte, Aktuell und
 * Abfahrtsmonitor gemeinsam genutzt.
 */
export type ModeBucket = 'u_bahn' | 'tram' | 'bus' | 'rail'

export const MODE_SLUGS_BY_BUCKET: Record<ModeBucket, string[]> = {
  u_bahn: ['u_bahn'],
  // Badner Bahn: Überlandstraßenbahn (Regiotram), daher bei der Bim.
  tram: ['tram', 'badner_bahn'],
  bus: ['bus', 'regionalbus', 'nightline'],
  rail: ['oebb', 's_bahn'],
}

const BUCKET_BY_SLUG: Record<string, ModeBucket> = Object.fromEntries(
  Object.entries(MODE_SLUGS_BY_BUCKET).flatMap(([bucket, slugs]) =>
    slugs.map((slug) => [slug, bucket as ModeBucket]),
  ),
)

export function modeBucket(slug: string | null | undefined): ModeBucket | null {
  return slug ? (BUCKET_BY_SLUG[slug] ?? null) : null
}

/** Piktogramm je Bucket — gemeinsam für ModeIcon.svelte und die
    Fahrzeugtyp-Filter-Pills (FilterPills.svelte-Items), damit die Zuordnung
    Icon↔Bucket nur an einer Stelle steht. */
export const MODE_ICON: Record<ModeBucket, Component> = {
  u_bahn: TrainFrontTunnel,
  tram: TramFront,
  bus: Bus,
  rail: TrainFront,
}

/** Name → Bucket, aus der kanonischen `/v1/lines`-Liste. */
export function lineModeMap(lines: Line[]): Map<string, ModeBucket> {
  const map = new Map<string, ModeBucket>()
  for (const line of lines) {
    const bucket = modeBucket(line.mode?.slug)
    if (bucket) map.set(line.name, bucket)
  }
  return map
}

/** Schreibweisen der Badner Bahn: kanonisch "WLB", "LB"/"BB" aus älteren Daten. */
const BADNER_BAHN_NAMES = new Set(['WLB', 'LB', 'BB'])

/**
 * Fallback-Klassifikation für Abfahrtsmonitor-Steige, deren `line_name` nicht
 * exakt in `/v1/lines` vorkommt (real beobachtet: Badner Bahn hieß dort
 * "BB" bzw. "LB" statt "WLB" — seit oeffi-api ADR-0048 überall "WLB" —,
 * Nightline-Nummern sind rein numerisch mit N-Präfix).
 * Bewusst nur als Fallback verwendet — die reguläre `lineModeMap`-Lookup
 * (kanonische Linien-Referenzdaten) hat immer Vorrang.
 */
export function classifyMonitorLineName(name: string): ModeBucket | null {
  if (/^U\d+$/.test(name)) return 'u_bahn'
  if (/^S\d+$/.test(name)) return 'rail'
  if (BADNER_BAHN_NAMES.has(name)) return 'tram'
  if (/^N\d+$/.test(name)) return 'bus'
  if (/^\d+[A-Z]$/.test(name)) return 'bus'
  if (/^([1-9]\d?|[A-Z])$/.test(name)) return 'tram'
  return null
}

/**
 * Reiner Namens-Fakt (kein Fahrplanwissen nötig/vorhanden — die App hat
 * keine Kalender-/GTFS-Daten, siehe noDepartures's Kommentar in
 * de-AT.ts/en.ts): Wiener-Linien-Nachtlinien sind rein numerisch mit
 * N-Präfix benannt (bereits als Fallback-Regel in classifyMonitorLineName
 * oben genutzt, hier als eigener, semantisch benannter Check für die
 * Nachtlinien-Kennzeichnung in /linien und im Abfahrtsmonitor).
 */
export function isNightLine(name: string): boolean {
  return /^N\d+$/.test(name)
}
