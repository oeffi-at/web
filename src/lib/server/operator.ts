// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Angaben zum Betreiber für Impressum, Datenschutzerklärung und „Problem
 * melden“. Sie kommen aus Umgebungsvariablen und werden beim Aufruf gelesen,
 * nicht beim Bauen: Derselbe Build passt für jeden Betreiber.
 *
 * Ohne `$app`-Import, damit `node --test` die Datei direkt lädt.
 */
export interface Operator {
  name: string
  location: string
  /** In zwei Teilen, damit die Adresse nie zusammengesetzt im HTML steht. */
  contact: { user: string; domain: string }
}

const VARIABLES = ['OPERATOR_NAME', 'OPERATOR_LOCATION', 'OPERATOR_EMAIL'] as const

const EXAMPLE: Record<(typeof VARIABLES)[number], string> = {
  OPERATOR_NAME: 'Erika Mustermann',
  OPERATOR_LOCATION: 'Musterstadt, Österreich',
  OPERATOR_EMAIL: 'kontakt@example.org',
}

/**
 * Wirft mit den Namen der betroffenen Variablen, wenn eine Angabe fehlt oder
 * die Adresse ungültig ist. `example: true` (Entwicklung) setzt für fehlende
 * Angaben Beispielwerte ein.
 */
export function readOperator({ env = process.env, example = false }: { env?: Record<string, string | undefined>; example?: boolean } = {}): Operator {
  const value = (key: (typeof VARIABLES)[number]) => env[key]?.trim() || (example ? EXAMPLE[key] : '')
  const missing = VARIABLES.filter((key) => !value(key))
  if (missing.length > 0) throw new Error(`Betreiberangaben fehlen: ${missing.join(', ')} (docs/DEPLOYMENT.md)`)

  const [, user, domain] = /^([^\s@]+)@([^\s@/?#:]+)$/.exec(value('OPERATOR_EMAIL')) ?? []
  if (!user || !domain || !URL.canParse(`http://${domain}`)) throw new Error('OPERATOR_EMAIL ist keine E-Mail-Adresse')

  return { name: value('OPERATOR_NAME'), location: value('OPERATOR_LOCATION'), contact: { user, domain } }
}
