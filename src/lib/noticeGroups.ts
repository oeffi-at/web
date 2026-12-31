// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
import HardHat from '@lucide/svelte/icons/hard-hat'
import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down'
import MapPinX from '@lucide/svelte/icons/map-pin-x'
import CalendarClock from '@lucide/svelte/icons/calendar-clock'
import type { Component } from 'svelte'

import { t } from '#lib/i18n/index.js'
import type { NoticeType } from '#lib/noticeTypes.js'

/**
 * Wie ein Meldungstyp *dargestellt* wird — Reihenfolge, Icon, Beschriftung
 * und Betonung. Ergänzt `noticeTypes.ts`, das nur die Einordnung liefert
 * (`noticeType()`, inkl. Vorrang von `is_stop_change`/`is_news`/Zukunft).
 *
 * Bewusst zentral: Startseite, Abfahrtsmonitor und die Filter-Pills haben
 * dieses Wissen vorher jeweils eigenständig mitgeführt (die Pills als
 * eigene `items`-Liste, der Abfahrtsmonitor als lokale Konstante). Genau
 * daher rührte, dass die Oberfläche denselben Typ je nach Seite anders —
 * oder gar nicht — behandelte.
 *
 * `label` ist eine Funktion, kein String: `t()` liest die aktuell gewählte
 * Sprache aus einem Rune-State, ein zur Modulladezeit ausgewerteter String
 * bliebe beim Sprachwechsel stehen.
 */

export interface NoticeGroupMeta {
  /** Group heading/filter label (plural where the language needs it). */
  label: () => string
  /** Type of a single notice, e.g. the chip or screen-reader text next to its icon. */
  itemLabel: () => string
  Icon: Component
  /** Alarmrote Darstellung — nur für Meldungen, die eine akute Beeinträchtigung sind. */
  destructive: boolean
  /**
   * CSS-Custom-Property-Name (ohne `var()`, z. B. `'--notice-construction'`)
   * für diese Meldungsart, definiert in `layout.css`.
   * `undefined` für `acute` — dort gilt durchgängig `--destructive`, nicht
   * ein fünfter, davon unterscheidbarer Ton. Konsumiert von
   * `NoticeCategoryRow.svelte`/Archiv statt dass jede Stelle die vier Töne
   * selbst zuordnet.
   */
  accentVar?: string
}

/**
 * Anzeigereihenfolge: akute Störungen zuerst, planbare/zukünftige Meldungen
 * zuletzt.
 *
 * Aufzüge stehen bewusst vor Haltestellenänderungen/Geplant, nicht ganz am
 * Ende („Aufzugstörungen sollen nicht bevorzugt weiter
 * oben angezeigt werden" — das verlangt nicht die letzte Position, nur
 * keine bevorzugte). Sie waren sonst strukturell im Vorteil: ihre
 * Wartungsfenster sind exakt 4 h und damit kürzer als fast jede echte
 * Störung, weshalb die dauerbasierte Sortierung der Startseite sie zuvor
 * auf die Plätze 1–18 gespült hat. Dasselbe gilt serverseitig, siehe
 * oeffi-api `disruptions-read-repository.ts`.
 *
 * `planned` steht ganz hinten — es ist per Definition, was am wenigsten
 * dringend ist (ADR-0016 in oeffi-api).
 */
export const NOTICE_GROUP_ORDER: NoticeType[] = [
  'acute',
  'construction',
  'elevator',
  'stop_change',
  'planned',
]

export const NOTICE_GROUP_META: Record<NoticeType, NoticeGroupMeta> = {
  acute: {
    label: () => t('segment.disruption'),
    itemLabel: () => t('noticeTypeLabel.acute'),
    Icon: TriangleAlert,
    destructive: true,
  },
  construction: {
    label: () => t('segment.construction'),
    itemLabel: () => t('noticeTypeLabel.construction'),
    Icon: HardHat,
    destructive: false,
    accentVar: '--notice-construction',
  },
  elevator: {
    label: () => t('segment.elevator'),
    itemLabel: () => t('noticeTypeLabel.elevator'),
    Icon: ArrowUpDown,
    destructive: false,
    accentVar: '--notice-elevator',
  },
  stop_change: {
    label: () => t('segment.stopChange'),
    itemLabel: () => t('noticeTypeLabel.stop_change'),
    Icon: MapPinX,
    destructive: false,
    accentVar: '--notice-stop-change',
  },
  planned: {
    label: () => t('segment.planned'),
    itemLabel: () => t('noticeTypeLabel.planned'),
    Icon: CalendarClock,
    destructive: false,
    accentVar: '--notice-planned',
  },
}

export interface NoticeGroup<T> {
  type: NoticeType
  meta: NoticeGroupMeta
  items: T[]
}

/**
 * Teilt eine bereits gefilterte Meldungsliste in Gruppen in
 * `NOTICE_GROUP_ORDER`-Reihenfolge auf. Leere Gruppen entfallen, damit ein
 * aktiver Pill-Filter nicht lauter leere Überschriften stehen lässt.
 *
 * `comparatorFor` liefert die seitenspezifische Sortierung *innerhalb*
 * einer Gruppe — pro Meldungsart, nicht global: was "als Erstes relevant"
 * ist, unterscheidet sich fachlich (Akut nach
 * Aktualität, Bauarbeiten laufend-vor-kommend, Aufzüge nach nächstem
 * Reparaturtermin, Geplant nach nächstem Beginn). `undefined` für einen Typ
 * (oder keine Funktion übergeben) belässt die Gruppe in Eingabereihenfolge
 * — der Abfahrtsmonitor sortiert bewusst nicht (Meldungen kommen bereits
 * in Feed-Reihenfolge).
 */
export function groupByNoticeType<T>(
  items: T[],
  classify: (item: T) => NoticeType,
  comparatorFor?: (type: NoticeType) => ((a: T, b: T) => number) | undefined,
): NoticeGroup<T>[] {
  const buckets = new Map<NoticeType, T[]>()
  for (const item of items) {
    const type = classify(item)
    const list = buckets.get(type) ?? []
    list.push(item)
    buckets.set(type, list)
  }

  return NOTICE_GROUP_ORDER.map((type) => {
    const groupItems = buckets.get(type) ?? []
    const comparator = comparatorFor?.(type)
    return {
      type,
      meta: NOTICE_GROUP_META[type],
      items: comparator ? [...groupItems].sort(comparator) : groupItems,
    }
  }).filter((group) => group.items.length > 0)
}
