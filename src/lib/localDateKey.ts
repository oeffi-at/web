// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Datum → `yyyy-mm-dd` in der LOKALEN Zeitzone des Browsers — bewusst kein
 * `Date#toISOString().slice(0, 10)` (das ist UTC und kann nahe Mitternacht
 * auf den falschen Kalendertag fallen). Gemeinsame Repräsentation für
 * `appState.dateFrom`/`dateTo` (app.svelte.ts) und den Zeitraum-Filter
 * (filterDisruptions.ts), damit beide Seiten exakt denselben Tag meinen.
 */
export function localDateKey(d: Date): string {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
