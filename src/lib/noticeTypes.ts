// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption } from '#lib/types/index.js'

/**
 * Fünf UI-Meldungstypen, ersetzt die alte 3-Wege-`kind`-Tabnavigation
 * (KindSegment) durch eine einzige gemeinsame Liste mit Pill-Filtern.
 * `is_stop_change` hat Vorrang vor `kind` — eine bauarbeitenbedingte
 * Haltestellenverlegung ist zwar auch `kind === 'construction'`, soll dem
 * Nutzer aber als eigene "Haltestellenänderung" angezeigt werden statt in
 * der viel größeren Bauarbeiten-Menge unterzugehen (siehe oeffi-api
 * ADR-0014).
 *
 * `planned` (ADR-0016 in oeffi-api) hat die niedrigste Priorität: es
 * beschreibt den zeitlich-kommunikativen Status einer Meldung ("betrifft
 * mich noch nicht"), nicht ihren fachlichen Typ — eine Bauarbeit bleibt
 * "Bauarbeiten", auch wenn sie erst in der Zukunft beginnt. Bewusst
 * abgeleitet, nicht als Feld von der API übernommen: `start_time > jetzt`
 * ist zeitrelativ und würde als gespeichertes Backend-Feld ab der ersten
 * Minute nach dem Import veralten (siehe ADR-0016s Begründung).
 */
export type NoticeType = 'acute' | 'construction' | 'elevator' | 'stop_change' | 'planned'

/**
 * @param now Injizierbar für Tests; Default ist der echte Zeitpunkt.
 */
export function noticeType(d: Disruption, now: number = Date.now()): NoticeType {
  if (d.is_stop_change) return 'stop_change'
  if (d.kind === 'construction') return 'construction'
  if (d.kind === 'elevator') return 'elevator'
  // is_news: kommt strukturell nur aus dem newsList-Feed (Ankündigungen/
  // Infos), nie aus dem Echtzeit-Störungsfeed — siehe ADR-0016.
  if (d.is_news) return 'planned'
  if (d.start_time && Date.parse(d.start_time) > now) return 'planned'
  return 'acute'
}

// Der zeitliche Lifecycle (Aktiv/Geplant/Beendet, Veraltet, „Bis") liegt
// zentral in #lib/disruptionLifecycle.ts.
