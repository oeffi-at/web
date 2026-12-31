// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Gliederung des Bereichs „Störungen“ auf der Haltestellenseite
 * (StationDisruptions.svelte). Dieselbe Haltestelle steht nie doppelt, auch
 * wenn dort mehrere Baustellen gleichzeitig laufen: eine Karte je Meldung.
 * Haltestellenhinweise (Kategorie „Störung Kurz“) hängen an der Meldung, zu
 * der sie laut `stop_notice.group` gehören (#lib/stopNotices.ts), statt
 * einzeln zu erscheinen. Ein Hinweis ohne solche Meldung an dieser
 * Haltestelle ist ein eigenes Bündel.
 */
import type { Disruption } from '#lib/types/index.js'
import { noticeType } from './noticeTypes.ts'
import { bundleStopNotices, isStopNotice, type StopNoticeBundle } from './stopNotices.ts'

export interface StationDisruptionSections {
  /** Laufende akute Störungen, für den roten Block. */
  acute: Disruption[]
  /** Laufende übrige Meldungen: Bauarbeiten, Aufzüge, Haltestellenänderungen. */
  current: Disruption[]
  /** Noch nicht begonnene Meldungen. */
  later: Disruption[]
  /** Haltestellenhinweise ohne zugehörige Meldung an dieser Haltestelle. */
  orphanBundles: StopNoticeBundle<Disruption, Disruption>[]
  /** Zahl der Karten im Bereich — der Zähler am Tab. */
  total: number
}

export function stationDisruptionSections(
  nowRelevant: readonly Disruption[],
  laterPlanned: readonly Disruption[],
  now: number = Date.now(),
): StationDisruptionSections {
  const acute: Disruption[] = []
  const current: Disruption[] = []
  for (const d of nowRelevant) {
    if (isStopNotice(d)) continue
    ;(noticeType(d, now) === 'acute' ? acute : current).push(d)
  }
  const later = laterPlanned.filter((d) => !isStopNotice(d))
  const notices = [...nowRelevant, ...laterPlanned].filter((d) => isStopNotice(d))
  const bundles = bundleStopNotices(notices, [...acute, ...current, ...later])

  // Hinweise mit zugehöriger Meldung an dieser Haltestelle erscheinen nicht
  // eigens: die Meldung steht schon da. Früher stand an ihr „4 Haltestellen-
  // hinweise gehören dazu“ — ohne Weg, diese Hinweise hier zu sehen,
  // deshalb entfallen.
  const orphanBundles = bundles.filter((bundle) => bundle.parents.length === 0)
  return {
    acute,
    current,
    later,
    orphanBundles,
    total: acute.length + current.length + later.length + orphanBundles.length,
  }
}
