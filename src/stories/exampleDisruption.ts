// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption } from '#lib/types/index.js'

/** Laufende Störung als Ausgangspunkt für Beispiele; Abweichungen je Story. */
export function exampleDisruption(overrides: Partial<Disruption> = {}): Disruption {
  return {
    id: 'beispiel',
    provider: 'wl',
    operator: { id: 1, slug: 'wiener-linien', name: 'Wiener Linien' },
    source_url: null,
    kind: 'disruption',
    is_news: false,
    is_stop_change: false,
    is_campaign: false,
    category_id: 1,
    category: { id: 1, title: 'Störung', title_en: null, short_name: null },
    title: 'Rettungseinsatz',
    description: 'Nach einem Rettungseinsatz in der Station Stephansplatz kommt es zu unterschiedlichen Intervallen.',
    description_html: '',
    status: 'active',
    start_time: '2026-01-05T08:00:00Z',
    end_time: null,
    resume_time: null,
    first_seen_at: '2026-01-05T08:00:00Z',
    last_changed_at: '2026-01-05T08:00:00Z',
    last_seen_at: null,
    effective_end_time: null,
    description_changed_at: null,
    impacts: [{ line: 'U1', precision: 'line' }],
    confirmation_count: 0,
    kind_meta: null,
    elevator_notice: null,
    location_scope: 'line',
    affected_stations: [],
    translations: {},
    related: [],
    stop_notice: null,
    incident: null,
    translation_availability: { en: 'unavailable' },
    ...overrides,
  }
}
