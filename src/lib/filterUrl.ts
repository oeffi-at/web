// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { ReadonlySearchParams } from '#lib/types/index.js'
import type { ModeBucket } from '#lib/lineModes.js'
import { filterKnown } from '#lib/filterKnown.js'
import { NOTICE_GROUP_ORDER } from '#lib/noticeGroups.js'
import type { NoticeType } from '#lib/noticeTypes.js'
import {
  appState,
  DATE_PRESETS,
  SORT_ORDERS,
  STATUS_FILTERS,
  type StatusFilter,
  type SortOrder,
  type DatePreset,
} from '#lib/stores/app.svelte.js'

/**
 * Filter ↔ URL-Querystring, damit ein gefilterter Zustand teilbar und
 * reload-fest ist (vorher gingen Filter beim Reload verloren — einzige
 * bestehende `searchParams`-Nutzung war die Stations-ID im
 * Abfahrtsmonitor). Bewusst nur einseitig reaktiv: `applyFromSearchParams`
 * liest die URL nur einmal beim Mount einer Seite, `syncToUrl` schreibt
 * `appState`-Änderungen danach fortlaufend in die URL zurück. Eine beidseitig
 * reaktive Bindung (URL → State UND State → URL) würde bei jeder
 * Navigation erneut lesen und riskiert eine Endlosschleife, sobald
 * `goto()` selbst wieder `page.url` ändert — für das eigentliche Ziel
 * (Teilen/Reload) reicht die einseitige Variante; Zurück/Vor im Browser
 * synchronisiert die Filter-UI dadurch nicht live nach, nur ein voller
 * Seiten(re)mount tut das.
 */

const MODE_VALUES: readonly ModeBucket[] = ['u_bahn', 'tram', 'bus', 'rail']
const NOTICE_TYPE_VALUES: readonly NoticeType[] = NOTICE_GROUP_ORDER
// Die uebrigen Wertelisten kommen aus dem Store, statt hier kopiert zu werden
// — siehe die Begruendung dort (die Kopie der Presets war unvollstaendig).
const STATUS_VALUES: readonly StatusFilter[] = STATUS_FILTERS
const DATE_PRESET_VALUES: readonly DatePreset[] = DATE_PRESETS
const SORT_VALUES: readonly SortOrder[] = SORT_ORDERS


/** Welche appState-Dimensionen eine Seite in der URL führt — nicht jede
    Seite nutzt jede Dimension (der Abfahrtsmonitor z. B. keine davon,
    Startseite/Karte kein `status`/Zeitraum). */
export interface FilterUrlDimensions {
  modes?: boolean
  lines?: boolean
  cats?: boolean
  noticeTypes?: boolean
  /** `true` = alle STATUS_FILTERS; eine Liste = nur diese Werte (Aktuell
      bietet kein "Beendet", ein geteiltes `status=ended` wird dort verworfen
      statt zu einem unsichtbaren, unmöglichen Filterzustand). */
  status?: boolean | readonly StatusFilter[]
  dateRange?: boolean
  sort?: boolean
}

export function toSearchParams(dims: FilterUrlDimensions): URLSearchParams {
  const p = new URLSearchParams()
  if (dims.modes && appState.selectedModes.size > 0) p.set('modes', [...appState.selectedModes].join(','))
  if (dims.lines && appState.selectedLines.size > 0) p.set('lines', [...appState.selectedLines].join(','))
  if (dims.cats && appState.selectedCats.size > 0) p.set('cats', [...appState.selectedCats].join(','))
  if (dims.noticeTypes && appState.selectedNoticeTypes.size > 0) p.set('types', [...appState.selectedNoticeTypes].join(','))
  if (dims.status && appState.selectedStatus.size > 0) p.set('status', [...appState.selectedStatus].join(','))
  if (dims.dateRange) {
    if (appState.dateFrom) p.set('from', appState.dateFrom)
    if (appState.dateTo) p.set('to', appState.dateTo)
    if (appState.datePreset) p.set('preset', appState.datePreset)
  }
  if (dims.sort && appState.sort !== 'newest') p.set('sort', appState.sort)
  return p
}

/** Setzt nur die Dimensionen, die in `dims` aktiviert sind — bewusst additiv
    (keine anderen appState-Felder anrühren), damit z. B. die Karte nicht
    versehentlich ein `status` zurücksetzt, das gar nicht Teil ihrer URL ist. */
export function applyFromSearchParams(params: ReadonlySearchParams, dims: FilterUrlDimensions) {
  if (dims.modes) {
    const raw = params.get('modes')
    appState.selectedModes = new Set(raw ? filterKnown(raw.split(','), MODE_VALUES) : [])
  }
  if (dims.lines) {
    const raw = params.get('lines')
    appState.selectedLines = new Set(raw ? raw.split(',').filter(Boolean) : [])
  }
  if (dims.cats) {
    const raw = params.get('cats')
    const ids = raw ? raw.split(',').map(Number).filter(Number.isInteger) : []
    appState.selectedCats = new Set(ids)
  }
  if (dims.noticeTypes) {
    const raw = params.get('types')
    appState.selectedNoticeTypes = new Set(raw ? filterKnown(raw.split(','), NOTICE_TYPE_VALUES) : [])
  }
  if (dims.status) {
    const raw = params.get('status')
    appState.selectedStatus = new Set(raw ? filterKnown(raw.split(','), dims.status === true ? STATUS_VALUES : dims.status) : [])
  }
  if (dims.dateRange) {
    appState.dateFrom = params.get('from')
    appState.dateTo = params.get('to')
    const preset = params.get('preset')
    appState.datePreset = preset && (DATE_PRESET_VALUES as readonly string[]).includes(preset) ? (preset as DatePreset) : null
  }
  if (dims.sort) {
    const sort = params.get('sort')
    appState.sort = sort && (SORT_VALUES as readonly string[]).includes(sort) ? (sort as SortOrder) : 'newest'
  }
}
