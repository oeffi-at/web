// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { BoardAlert, BoardDeparture, BoardRow } from '#lib/embed/rows.js'
import type { EmbedHousing, EmbedKind, EmbedSide } from '#lib/embed/options.js'

/** Gemeinsame Eingabe aller Einbett-Stile — die Stile unterscheiden sich nur in der Darstellung. */
export interface BoardProps {
  kind: EmbedKind
  title: string
  rows: BoardRow[]
  /**
   * Eine Zeile je Abfahrt mit Uhrzeit (nur Abfahrtsanzeige; Stile `bahnhof`,
   * `flughafen`). Die Störungsanzeige übergibt `[]`.
   */
  departures: BoardDeparture[]
  /** Höchstzahl Zeilen (`rows`-Parameter); `null` = so viele, wie passen. */
  maxRows: number | null
  /** Störungshinweise für Laufschrift/Infozeile. */
  ticker: BoardAlert[]
  /** `null` = Daten da; sonst ein bereits übersetzter Zustandstext (Laden, Fehler, leer). */
  message: string | null
  /** Uhrzeit Wien, „HH:MM". */
  clock: string
  /** Zielseite auf öffi.at (relativer Pfad) für Kopf und Fußzeile. */
  homeHref: string
  /** Lizenz- und Nutzungsseite auf öffi.at (relativer Pfad) für die Fußzeile. */
  licenseHref: string
  /** Zusätzlicher Quellenvermerk neben dem der Stadt Wien, z. B. ÖBB; `null` = keiner. */
  extraAttribution: string | null
  /**
   * Linienfilter der Störungsanzeige, klein unter dem Titel statt im Titeltext
   * (viele Linien sprengen sonst die Titelzeile). Leer = kein Filter.
   */
  titleLines: string[]
  dark: boolean
  /** Zeitpunkt des letzten erfolgreichen Abrufs, `null` = noch keiner. */
  updatedAt: Date | null
  /** Die letzte Aktualisierung schlug fehl; angezeigt wird der ältere Stand. */
  refreshFailed: boolean
  /** height=auto: natürliche Höhe statt iframe-Höhe füllen (siehe options.ts). */
  autoHeight: boolean
  housing: EmbedHousing
  /**
   * Nur „U-Bahn alt" (BoardUBahn mit `variant: 'segment'`, auch in BoardMix):
   * Seite des aufgedruckten „Gleis". Alle anderen Stile ignorieren den Wert.
   */
  side: EmbedSide
}

/** Wechselt periodisch die angezeigte Seite, wenn mehr Einträge als Platz da sind. */
/** Natürliche Höhe (height=auto) ohne `rows`: so viele Zeilen. */
export const AUTO_ROWS = 8

/**
 * Wie viele Abfahrtszeilen eine Tafel zeigt: bei natürlicher Höhe `maxRows`
 * (sonst AUTO_ROWS), sonst so viele, wie in die Liste passen (mindestens eine),
 * höchstens `maxRows`.
 */
export function boardRowCount(autoHeight: boolean, maxRows: number | null | undefined, listHeight: number, rowHeight: number): number {
  const capacity = autoHeight ? (maxRows ?? AUTO_ROWS) : Math.max(1, Math.floor(listHeight / Math.max(rowHeight, 1)))
  return Math.min(capacity, maxRows ?? Infinity)
}

export const PAGE_INTERVAL_MS = 8_000

/**
 * Seitentakt aus der Wanduhr statt aus einem Timer je Anzeige: Alle Anzeigen
 * einer Seite (beide Hälften von „Wiener Mix", mehrere Einbettungen
 * nebeneinander) blättern gleichzeitig, und ein Neuladen der Daten oder ein
 * Neuaufbau der Komponente setzt den Takt nicht zurück.
 */
export function pageBeatAt(now: number): number {
  return Math.floor(now / PAGE_INTERVAL_MS)
}

/** Millisekunden bis zum nächsten Seitenwechsel. */
export function msToNextBeat(now: number): number {
  return PAGE_INTERVAL_MS - (now % PAGE_INTERVAL_MS)
}

/**
 * Höchstens so viele Linien-Badges nebeneinander; eine Meldung zu mehr Linien
 * bricht in weitere Badge-Zeilen um und wird entsprechend höher. Die Anzeigen
 * laufen ohne Bedienung — jede betroffene Linie muss sichtbar sein.
 */
export const BADGES_PER_LINE = 3

export function badgeLineCount(lines: readonly string[]): number {
  return Math.max(1, Math.ceil(lines.length / BADGES_PER_LINE))
}

/**
 * Teilt Zeilen unterschiedlicher Höhe in Seiten: so viele, wie in `capacity`
 * passen, höchstens `maxRows`; jede Seite hat mindestens eine Zeile, auch
 * wenn diese allein schon zu hoch ist.
 */
export function pageRows<T>(rows: readonly T[], heightOf: (row: T) => number, capacity: number, maxRows: number | null): T[][] {
  const pages: T[][] = []
  let current: T[] = []
  let used = 0
  for (const row of rows) {
    const height = heightOf(row)
    if (current.length > 0 && (used + height > capacity || current.length >= (maxRows ?? Infinity))) {
      pages.push(current)
      current = []
      used = 0
    }
    current.push(row)
    used += height
  }
  if (current.length > 0) pages.push(current)
  return pages.length > 0 ? pages : [[]]
}

/** E-Paper: Zeilenhöhe inkl. 1 px Trennlinie und Platz für „+ n weitere" (BoardEpaper.svelte). */
export const EPAPER_ROW_SLOT = 58
export const EPAPER_MORE_SLOT = 36

/**
 * E-Paper blättert nicht: Wie viele Zeilen passen in `listHeight` px? Passt
 * nicht alles, bekommt „+ n weitere" seinen eigenen Platz, notfalls auf
 * Kosten der letzten Zeile (auch bis 0 Zeilen).
 */
export function epaperRowCount(total: number, listHeight: number, maxRows: number | null): number {
  return epaperFit(Array.from({ length: total }, () => EPAPER_ROW_SLOT), listHeight, maxRows)
}

/** Zusätzliche Höhe je weiterer Badge-Zeile im E-Paper-Stil (BoardEpaper.svelte). */
export const EPAPER_BADGE_LINE = 28

/** Wie epaperRowCount, für Zeilen unterschiedlicher Höhe (Meldungen zu vielen Linien). */
export function epaperFit(heights: readonly number[], listHeight: number, maxRows: number | null): number {
  const limit = Math.min(heights.length, maxRows ?? Infinity)
  const fitting = (space: number) => {
    let used = 0
    let count = 0
    for (const height of heights.slice(0, limit)) {
      if (used + height > space) break
      used += height
      count++
    }
    return count
  }
  const all = fitting(listHeight)
  if (all === heights.length) return all
  return fitting(listHeight - EPAPER_MORE_SLOT)
}

/** Ziel des Lizenz-Links in jeder Einbett-Fußzeile (Nutzungsbedingungen, siehe /lizenzen). */
export const LICENSE_HREF = '/lizenzen#einbettungen'
