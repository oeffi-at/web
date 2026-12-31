// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { ModeBucket } from '#lib/lineModes.js'
import type { NoticeType } from '#lib/noticeTypes.js'
import { localDateKey } from '#lib/localDateKey.js'

// Werte und Typ aus einer Quelle: filterUrl.ts muss beim Lesen aus der URL
// gegen die erlaubten Werte pruefen und hielt dafuer eigene Kopien dieser
// Listen — eine davon war unvollstaendig ('today' fehlte), was TypeScript
// nicht auffaellt, weil eine zu kurze Literalliste `readonly DatePreset[]`
// erfuellt. Ergebnis: `preset=today` wurde geschrieben und beim Reload
// verworfen. Als `as const` abgeleitet kann das nicht mehr auseinanderlaufen.
export const DATE_PRESETS = ['today', '24h', '7d', '30d', '90d', 'custom'] as const
export type DatePreset = (typeof DATE_PRESETS)[number]

export const SORT_ORDERS = ['newest', 'oldest', 'relevance'] as const
export type SortOrder = (typeof SORT_ORDERS)[number]

export const STATUS_FILTERS = ['active', 'planned', 'ended'] as const
export type StatusFilter = (typeof STATUS_FILTERS)[number]
/** Statuswerte, die "Aktuell" anbieten kann: die Seite lädt nur
    `status=active`, beendete/archivierte Meldungen sind dort nie im
    Datensatz — "Beendet" wäre ein unmöglicher Filter. Das Archiv bietet alle
    STATUS_FILTERS. */
export const CURRENT_STATUS_FILTERS: readonly StatusFilter[] = STATUS_FILTERS.filter(s => s !== 'ended')

// ── Shared reactive state ──────────────────────────────────────────────────
// Fahrzeugtyp- + Linien-/Kategorie-Filter, gemeinsam von der Liste (Aktuell)
// und der Karte verwendet, damit beide exakt dieselben Filter zeigen.
// Meldungsart (`NoticeType`) blieb lange bewusst KEINE appState-Dimension
// (nur die Gliederungsachse der Ergebnisliste, siehe `#lib/noticeGroups.js`) —
// eine frühere eigene Filter-Pill-Reihe dafür (PR-#59) wurde zurückgenommen,
// weil sie als ZWEITE, mit den Fahrzeugtyp-Pills konkurrierende Zeile keinem
// der beiden Mockups entsprach. `selectedNoticeTypes` kehrt jetzt zurück,
// aber ausschließlich als Dimension im "Weitere Filter"-Drawer
// (FilterPanel.svelte) — dieselbe Erkenntnis (Meldungsart soll filterbar
// sein), ohne die ursprünglich verworfene zweite Chip-Zeile.
// dateFrom/dateTo/datePreset/status sind vor allem für das Archiv relevant
// (Störungsarchiv hat als einzige Seite vergangene Zeiträume/beendete
// Meldungen), liegen aber hier zentral, damit sie über filterUrl.ts denselben
// URL-Serialisierungsweg wie die anderen Dimensionen nehmen.
export const appState = $state({
  selectedModes:       new Set<ModeBucket>(),
  filterOpen:          false,
  archiveFilterOpen:   false,
  selectedLines:       new Set<string>(),
  selectedCats:        new Set<number>(), // category_id, nicht der Anzeigetitel
  selectedNoticeTypes: new Set<NoticeType>(),
  selectedStatus:      new Set<StatusFilter>(),
  dateFrom:   null as string | null, // ISO-Datum (yyyy-mm-dd), lokale Zeitzone
  dateTo:     null as string | null,
  datePreset: null as DatePreset | null,
  sort:       'newest' as SortOrder,
})

/** Zählt nur, was NICHT bereits als Pill sichtbar ist (Modus/Meldungsart) —
    der Header-Badge soll auf versteckte, nur im Filter-Sheet gesetzte
    Filter hinweisen, nicht auf ohnehin sichtbare Pill-Auswahl. */
export function filterCount() {
  return appState.selectedLines.size + appState.selectedCats.size
    + appState.selectedNoticeTypes.size
    + appState.selectedStatus.size
    + (appState.dateFrom || appState.dateTo ? 1 : 0)
}

// ── Helpers ────────────────────────────────────────────────────────────────
export function toggleMode(bucket: ModeBucket) {
  const s = new Set(appState.selectedModes)
  s.has(bucket) ? s.delete(bucket) : s.add(bucket)
  appState.selectedModes = s
}
export function toggleLine(line: string) {
  const s = new Set(appState.selectedLines)
  s.has(line) ? s.delete(line) : s.add(line)
  appState.selectedLines = s
}
export function toggleCat(catId: number) {
  const s = new Set(appState.selectedCats)
  s.has(catId) ? s.delete(catId) : s.add(catId)
  appState.selectedCats = s
}
export function toggleNoticeType(type: NoticeType) {
  const s = new Set(appState.selectedNoticeTypes)
  s.has(type) ? s.delete(type) : s.add(type)
  appState.selectedNoticeTypes = s
}
export function allLines(lines: string[]) {
  appState.selectedLines = new Set([...appState.selectedLines, ...lines])
}
export function noneLines(lines: string[]) {
  const s = new Set(appState.selectedLines)
  lines.forEach(l => s.delete(l))
  appState.selectedLines = s
}
export function toggleStatus(status: StatusFilter) {
  const s = new Set(appState.selectedStatus)
  s.has(status) ? s.delete(status) : s.add(status)
  appState.selectedStatus = s
}

/** Setzt einen Zeitraum-Preset relativ zu `now` — `null` löscht den Zeitraum
    wieder (Radio-Button "Zeitraum wählen" ohne konkrete Auswahl, Mockup 8).
    `'today'` ist der Kalendertag (Mockup 1/"Heute"-Schnellfilter), keine
    rollierenden 24 Stunden. */
export function setDatePreset(preset: DatePreset | null, now: Date = new Date()) {
  appState.datePreset = preset
  if (preset === null) {
    // Anders als 'custom' (manuelle Auswahl über den Archiv-Kalender, die
    // bewusst NICHT über setDatePreset läuft, siehe deren eigener $effect)
    // bedeutet `null` hier immer "kein Zeitraum mehr aktiv" — jeder
    // bestehende Aufrufer (Chip abwählen, "Zurücksetzen"-Aktionen) meint
    // damit den kompletten Zeitraum-Filter, nicht nur das Preset-Label.
    appState.dateFrom = null
    appState.dateTo = null
    return
  }
  if (preset === 'custom') return
  if (preset === 'today') {
    appState.dateFrom = appState.dateTo = localDateKey(now)
    return
  }
  const days = { '24h': 1, '7d': 7, '30d': 30, '90d': 90 }[preset]
  const from = new Date(now)
  from.setDate(from.getDate() - days)
  appState.dateFrom = localDateKey(from)
  appState.dateTo = localDateKey(now)
}

// Archiv-Filtercount: Archiv hat zwei zusätzliche, bewusst lokal gebliebene
// Dimensionen (Volltextsuche, Kategorie — Einzelauswahl statt der
// Mehrfachauswahl-`selectedCats`, die Startseite/Karte nutzen; siehe
// archiv/+page.svelte), die filterCount() nicht kennt. Die Archiv-Seite
// speist hier ihre vollständige Zählung (inkl. der geteilten Dimensionen)
// ein, damit der Header-Badge (+layout.svelte) trotzdem korrekt ist.
export const archiveState = $state({ filterCount: 0 })
