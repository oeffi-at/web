// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Zeichensatz und Aufteilung der Fallblattanzeige (Stil `flughafen`).
 * Ein Klappmodul kennt nur einen festen Zeichenvorrat; alles andere wird
 * darauf abgebildet. Rein und ohne `#lib`-Laufzeitimporte, damit
 * `node --test` die Datei direkt laden kann.
 */

/** Zeichenvorrat eines Klappmoduls (Leerzeichen zuerst = leere Klappe). */
export const FLAP_CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789.,-/:()+*'

const ALLOWED = new Set(FLAP_CHARS)
const DIGITS = '0123456789'

/**
 * Auf den Zeichenvorrat abbilden: Versalien, ß → SS, Akzente weg (é → E),
 * Umlaute bleiben, unbekannte Zeichen werden zu Leerzeichen, mehrere
 * Leerzeichen zu einem.
 */
export function normalizeFlap(text: string): string {
  const upper = text.toLocaleUpperCase('de-AT').replaceAll('ß', 'SS').replaceAll('ẞ', 'SS')
  let out = ''
  for (const char of upper) {
    if (ALLOWED.has(char)) {
      out += char
      continue
    }
    // Akzente entfernen (É → E), Umlaute sind oben schon erlaubt.
    const base = char.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    out += base.length === 1 && ALLOWED.has(base) ? base : ' '
  }
  return out.replace(/ {2,}/g, ' ').trim()
}

/**
 * Zeichen, die ein Klappmodul von `from` nach `to` anzeigt — wie an einer
 * echten Tafel läuft es vorwärts durch den Zeichenvorrat und hält an, sobald
 * das Ziel erreicht ist (Ziffern nur durch Ziffern). Kurze Wege sind daher
 * früh fertig, lange laufen weiter. Der volle Weg wird nicht abgekürzt
 * (Spezifikation 4.5); `max` begrenzt ihn nur auf Wunsch, dann beginnt der
 * Weg `max` Zeichen vor dem Ziel. Endet immer mit `to`; leer, wenn nichts zu tun ist.
 */
export function flapSequence(from: string, to: string, max = Infinity): string[] {
  if (from === to) return []
  // Ziffern laufen nur durch Ziffern, wie die Zeitmodule echter Tafeln.
  const ring = DIGITS.includes(from) && DIGITS.includes(to) ? DIGITS : FLAP_CHARS
  const end = ring.indexOf(to)
  if (end < 0) return [to]
  const n = ring.length
  const begin = ring.indexOf(from)
  const distance = begin < 0 ? n : (end - begin + n) % n
  const count = Math.max(1, Math.min(distance, max))
  return Array.from({ length: count }, (_, i) => ring[(((end - count + 1 + i) % n) + n) % n])
}

/*
 * Klappmechanik nach docs/split-flap-referenz.md (Abschnitt 4.3/4.6):
 * Fall oben 110 ms, Aufschlag unten 110 ms direkt danach, 60 ms harte Rastung, kein Prellen.
 */
/** Fall der oberen Hälfte (0° → −90°) in ms. */
export const FLAP_FALL_MS = 110
/** Aufschlag der unteren Hälfte (90° → 0°) in ms, beginnt exakt am Ende des Falls. */
export const FLAP_LAND_MS = 110
/** Rastung nach dem Aufschlag in ms, bevor die nächste Klappe fällt. */
export const FLAP_SETTLE_MS = 60
/** Takt eines Moduls: eine Klappe samt Rastung. */
export const FLAP_MS = FLAP_FALL_MS + FLAP_LAND_MS + FLAP_SETTLE_MS
/** Startversatz je Spalte von links nach rechts (mechanisches Ripple). */
export const FLAP_COLUMN_STAGGER_MS = 15
/** Gemeinsame Kurve für Fall und Aufschlag: beschleunigt, harter Stopp. */
export const FLAP_EASING = 'cubic-bezier(0.4, 0, 1, 0.45)'

/**
 * Schnelllauf (ein voller Umlauf mit 13 s wäre viel zu lang):
 * Zwischenzeichen rattern im kurzen Takt FLAP_FAST_MS durch, nur die letzten
 * FLAP_FULL_STEPS Klappen vor dem Ziel laufen im vollen Takt, damit man das
 * Ankommen sieht. Der Weg bleibt vollständig; lange Wege enden weiterhin
 * später als kurze, die Tafel beruhigt sich nach und nach.
 */
export const FLAP_FAST_MS = 40
/** Klappen vor dem Ziel im vollen Takt. */
export const FLAP_FULL_STEPS = 2

export interface FlapStepTiming {
  /** Fall der oberen Klappe in ms. */
  fall: number
  /** Aufschlag der unteren Klappe in ms (direkt nach dem Fall). */
  land: number
  /** Ganzer Schritt samt Rastung in ms. */
  step: number
}

/** Zeitablauf eines Klappschritts, wenn danach noch `remaining` Klappen bis zum Ziel fehlen (einschließlich dieser). */
export function flapStepTiming(remaining: number): FlapStepTiming {
  if (remaining <= FLAP_FULL_STEPS) return { fall: FLAP_FALL_MS, land: FLAP_LAND_MS, step: FLAP_MS }
  const fall = Math.round(FLAP_FAST_MS * 0.45)
  return { fall, land: fall, step: FLAP_FAST_MS }
}

/** Gesamtdauer eines Laufs über `steps` Klappen in ms. */
export function flapRunDuration(steps: number): number {
  let total = 0
  for (let remaining = steps; remaining > 0; remaining--) total += flapStepTiming(remaining).step
  return total
}

/** Genau `cells` Felder: abgebildet, abgeschnitten und links- bzw. rechtsbündig aufgefüllt. */
export function flapText(text: string, cells: number, align: 'left' | 'right' = 'left'): string {
  const value = [...normalizeFlap(text)].slice(0, Math.max(0, cells)).join('')
  return align === 'right' ? value.padStart(cells, ' ') : value.padEnd(cells, ' ')
}

/** Uhrzeit „HH:MM" wie auf den Flughafentafeln vierstellig ohne Doppelpunkt („2208"). */
export function flapTime(time: string): string {
  return time.replace(':', '')
}

/**
 * Bricht einen Hinweis wortweise in Zeilen zu höchstens `cells` Feldern um
 * (überlange Wörter werden geteilt). Die Hinweiszeile der Tafel zeigt diese
 * Zeilen nacheinander im Seitentakt.
 */
export function flapLines(text: string, cells: number): string[] {
  if (cells <= 0) return []
  const lines: string[] = []
  let current = ''
  for (let word of normalizeFlap(text).split(' ')) {
    if (!word) continue
    while ([...word].length > cells) {
      if (current) {
        lines.push(current)
        current = ''
      }
      lines.push([...word].slice(0, cells).join(''))
      word = [...word].slice(cells).join('')
    }
    if (!word) continue
    const candidate = current ? `${current} ${word}` : word
    if ([...candidate].length <= cells) current = candidate
    else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}

/** Feldzahl je Spalte der Flughafentafel. `remark = 0`: Spalte entfällt (schmale Einbettung). */
export interface FlapLayout {
  line: number
  time: number
  remark: number
  gate: number
  destination: number
  /** Alle Felder einer Zeile inklusive je eines Leerfelds zwischen den Spalten. */
  total: number
}

/**
 * Aufteilung nach Breite: Breite Tafeln haben 40 Felder je Zeile mit
 * Hinweisspalte, schmale (unter 560 px) 26 Felder ohne sie — die Felder
 * wachsen mit der Breite, statt dass immer mehr dazukommen.
 *
 * `lineChars`: längster Linienname der Tafel. Breite Tafeln geben der
 * Linienspalte dann bis zu 5 Felder (ÖBB-Linien wie „REX62“), auf Kosten
 * des Ziels; sonst bleibt sie bei 3 Feldern (reicht für „WLB“, „13A“).
 */
export function flapLayout(width: number, lineChars = 3): FlapLayout {
  const wide = width >= 560
  const total = wide ? 40 : 26
  const line = wide ? Math.min(5, Math.max(3, lineChars)) : 3
  const time = 4
  const remark = wide ? 7 : 0
  const gate = wide ? 3 : 2
  const columns = wide ? 5 : 4
  const destination = total - line - time - remark - gate - (columns - 1)
  return { line, time, remark, gate, destination, total }
}
