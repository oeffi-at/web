// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Meldungstitel beginnen oft mit ihren Linien („5, 12: Albertgasse"). Wo
 * die Linien schon als Badges davor stehen (Anzeiger, Meldungslisten), fällt
 * das Präfix weg — aber nur, wenn alle genannten Linien zur Zeile gehören, damit kein
 * Hinweis auf eine andere Linie verloren geht.
 */
export function stripLinePrefix(text: string, lines: readonly string[]): string {
  const match = /^\s*([A-Za-z0-9]{1,6}(?:\s*,\s*[A-Za-z0-9]{1,6})*)\s*:\s*(\S[\s\S]*)$/.exec(text)
  if (!match) return text
  const own = new Set(lines.map((l) => l.toUpperCase()))
  const named = match[1].split(',').map((part) => part.trim().toUpperCase())
  return named.every((line) => own.has(line)) ? match[2] : text
}
