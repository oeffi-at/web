// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
import Archive from '@lucide/svelte/icons/archive'
import Clock from '@lucide/svelte/icons/clock'
import Route from '@lucide/svelte/icons/route'
import ChartColumn from '@lucide/svelte/icons/chart-column'
import Signpost from '@lucide/svelte/icons/signpost'
import type { Component } from 'svelte'

import { t } from '#lib/i18n/index.js'

/**
 * Die Hauptnavigationsziele — geteilt zwischen der Bottom-Navigation
 * (Mobile) und der Header-Navigation (Desktop, `+layout.svelte`), damit
 * beide nie auseinanderlaufen. Vorher lebte diese Liste ausschließlich in
 * BottomNav.svelte; die Desktop-Navigation hätte sie sonst dupliziert.
 *
 * "Linien" (PR6) schließt die Lücke, die der PR5.1-Pixel-Fidelity-Nachtrag
 * bewusst offen ließ: die damalige Concept-Grafik zeigte einen solchen
 * Nav-Punkt, der mangels echtem Ziel (`/linien` existierte noch nicht)
 * nicht übernommen wurde.
 *
 * "Karte" ist bewusst kein eigener Punkt — die Karte ist kein eigenständiges
 * primäres Feature, sondern beantwortet nur "wo ist das konkret" (Störungs-
 * detail, Abfahrtsmonitor, Linienseite). Die eigenständige `/karte`-Seite
 * ist ganz entfallen — Kontextkarten sitzen
 * seither eingebettet auf diesen drei Seiten (`ContextMapCard.svelte`/`RouteMap.svelte`), alte
 * `/karte`-Links werden serverseitig 301-umgeleitet (`server.js`).
 */
export interface NavItem {
  href: string
  label: () => string
  Icon: Component
  /** Offene Form: bleibt auch aktiv ohne Füllung (`icon-tint`), sie würde quer über die Linien laufen. */
  openShape?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: () => t('nav.current'), Icon: TriangleAlert },
  { href: '/abfahrtsmonitor', label: () => t('nav.monitor'), Icon: Clock },
  { href: '/verbindung', label: () => t('nav.journey'), Icon: Signpost },
  { href: '/linien', label: () => t('nav.lines'), Icon: Route, openShape: true },
  { href: '/archiv', label: () => t('nav.archive'), Icon: Archive },
  { href: '/statistik', label: () => t('nav.stats'), Icon: ChartColumn, openShape: true },
]
