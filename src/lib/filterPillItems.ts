// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Component } from 'svelte'
import { MODE_ICON, type ModeBucket } from '#lib/lineModes.js'
import { t } from '#lib/i18n/index.js'

/**
 * Ein Eintrag für FilterPills.svelte. Eigene Datei statt in FilterPills.svelte
 * selbst deklariert — Svelte-Komponenten exportieren keine für andere Module
 * importierbaren Typen, und dieser Typ wird von jedem Aufrufer gebraucht, der
 * eine Item-Liste baut (Startseite, Karte, künftig Abfahrtsmonitor).
 */
export interface FilterPillItem<T extends string> {
  id: T
  label: () => string
  Icon?: Component
  count?: number
}

const MODE_LABEL_KEY: Record<ModeBucket, string> = {
  u_bahn: 'map.legendUBahn',
  tram: 'map.legendTram',
  bus: 'map.legendBus',
  rail: 'map.legendBahn',
}
const MODE_BUCKETS: ModeBucket[] = ['u_bahn', 'tram', 'bus', 'rail']

export function modeFilterItems(counts?: Partial<Record<ModeBucket, number>>): FilterPillItem<ModeBucket>[] {
  return MODE_BUCKETS.map(bucket => ({
    id: bucket,
    label: () => t(MODE_LABEL_KEY[bucket]),
    Icon: MODE_ICON[bucket],
    count: counts?.[bucket],
  }))
}
