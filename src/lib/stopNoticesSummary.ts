// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { t } from '#lib/i18n/index.js'

/**
 * Kopf des Abschnitts „Hinweise an Haltestellen“: „26 Hinweise an 15
 * Haltestellen“. Früher „· 26 · 23 Ereignisse“ — ohne Einheit an der Zahl
 * war nicht zu erkennen, was gezählt wird.
 */
export function stopNoticesSummary(notices: number, stations: number): string {
  return t('home.stopNoticesSummary', {
    notices: t(notices === 1 ? 'home.stopNoticeCountOne' : 'home.stopNoticeCount', { count: notices }),
    stations: t(stations === 1 ? 'home.stopNoticesStationsOne' : 'home.stopNoticesStations', { count: stations }),
  })
}
