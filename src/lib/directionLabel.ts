// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

export interface DirectionLabelText {
  /** Wording around the terminus, e.g. t('line.directionTowards', { to }). */
  towards: (terminus: string) => string
  /** Numbered replacement when the backend provides neither terminus nor label. */
  fallback: (n: number) => string
}

/**
 * Anzeigetext einer Fahrtrichtung. Fahrgäste orientieren sich an der
 * Endstation („Richtung Kagran"), deshalb zuerst `to` — laut oeffi-api
 * ADR-0025 die letzte Station der primären Variante. Danach das
 * Backend-`label` ("Von → Nach"), zuletzt ein nummerierter Ersatz. Der rohe
 * Richtungscode taugt nie als Anzeige: seit oeffi-api ADR-0033 ist er
 * "1"/"2" oder leer (vorher "H"/"R"), also ein opaker Schlüssel.
 */
export function directionDisplayLabel(
  direction: { label: string | null; to?: string | null },
  index: number,
  text: DirectionLabelText,
): string {
  const terminus = direction.to?.trim()
  if (terminus) return text.towards(terminus)
  return direction.label ?? text.fallback(index + 1)
}
