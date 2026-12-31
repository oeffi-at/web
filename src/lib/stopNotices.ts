// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Hinweise an Haltestellen: die Quellkategorie „Störung Kurz“ der Wiener
 * Linien (`category_id` 3, oeffi-api ADR-0031). Das sind die Texte der
 * Anzeiger an einzelnen Haltestellen. Zwei Eigenheiten machen sie in einer
 * Liste neben echten Störungen unlesbar:
 *
 *  - Die Linie an der Meldung ist die des Bahnsteigs, an dem der Text läuft,
 *    nicht unbedingt die betroffene („Linie 25: Ersatzbus 26E hält …“).
 *  - Derselbe Vorfall kommt je Bahnsteig als eigene Meldung.
 *
 * Die Startseite zeigt sie deshalb in einem eigenen Abschnitt, gebündelt je
 * Ereignis mit der Haltestelle als Überschrift.
 *
 * Ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei direkt lädt.
 */

const WL_SHORT_NOTICE_CATEGORY_ID = 3
const MAX_BUNDLE_STATIONS = 3

/** Nur die Felder, die dieses Modul liest — jede `Disruption` erfüllt das. */
export interface StopNoticeInput {
  id: string
  provider: string
  category_id: number
  is_news: boolean
  title: string
  start_time: string | null
  impacts: ReadonlyArray<{ line: string | null }>
  affected_stations: ReadonlyArray<{ station_id: number; name: string }>
  /** oeffi-api ADR-0044; fehlt bei einer älteren API. */
  stop_notice?: { group: string; mentioned_lines: readonly string[] } | null
}

export function isStopNotice(d: Pick<StopNoticeInput, 'provider' | 'category_id' | 'is_news'>): boolean {
  return d.provider === 'wiener-linien' && d.category_id === WL_SHORT_NOTICE_CATEGORY_ID && !d.is_news
}

type StopNoticeKind = Pick<StopNoticeInput, 'id' | 'provider' | 'category_id' | 'is_news' | 'stop_notice' | 'start_time' | 'title'> & {
  first_seen_at?: string
  end_time?: string | null
}

/** Höchstens so lange ist ein eigenständiger Hinweis „neu“ und kurz genug, um ein Ereignis zu sein. */
const STANDALONE_WINDOW_MS = 12 * 60 * 60_000

/**
 * Bauarbeiten sind nie ein akutes Ereignis, auch wenn sie nur eine Nacht
 * dauern („N20: Gleisbauarbeiten, Busse halten …“, jede Nacht neu, 00:16 bis
 * 03:52). Dieselben Wortstämme wie die Ursache `construction` in oeffi-api
 * (event-cause.ts).
 */
const CONSTRUCTION_TEXT = /(bau|gleis)arbeiten|baustelle/i

/**
 * Ein Hinweis, zu dem die API keine Meldung kennt (`stop_notice.group` ist
 * die eigene id) und der ein frisches, kurzes Ereignis beschreibt: Die
 * Wiener Linien haben es nur über die Anzeiger gemeldet, etwa
 * „Verkehrsunfall, Betrieb ab Kagran“ (21.11.2026) ohne Störungsmeldung. Er
 * ist dann selbst die Störung und steht wie eine solche unter „Akut“.
 *
 * Frisch und kurz heißt: erstmals vor höchstens 12 Stunden gesehen, und das
 * geplante Ende liegt höchstens 12 Stunden nach dem Beginn. Als Beginn zählt
 * der spätere von `start_time` und `first_seen_at`, weil ein Anzeiger-Slot
 * den Beginn eines früheren Ereignisses behalten kann („Schadhafter Zug,
 * Betrieb ab Zanggasse“: Beginn 18.11. 23:00, gesehen 21.11. 10:50, Ende
 * 11:46). So bleiben Dauerhinweise ohne Meldung Hinweise, etwa „Busse halten
 * Hoßplatz 11“ oder „ÖBB-Ersatzbus“ in Hütteldorf, beide seit September im
 * Feed. Bauarbeiten bleiben immer Hinweise.
 *
 * Ohne `stop_notice` (ältere API) bleibt er ein Hinweis.
 */
export function isStandaloneStopNotice(d: StopNoticeKind, now: number = Date.now()): boolean {
  if (!isStopNotice(d) || d.stop_notice?.group !== d.id) return false
  if (CONSTRUCTION_TEXT.test(d.title)) return false
  const firstSeen = d.first_seen_at ? Date.parse(d.first_seen_at) : Number.NaN
  if (Number.isNaN(firstSeen) || now - firstSeen > STANDALONE_WINDOW_MS) return false
  const startTime = d.start_time ? Date.parse(d.start_time) : Number.NaN
  const start = Number.isNaN(startTime) ? firstSeen : Math.max(startTime, firstSeen)
  const end = d.end_time ? Date.parse(d.end_time) : Number.NaN
  return Number.isNaN(end) || end - start <= STANDALONE_WINDOW_MS
}

/** Ein Hinweis, der kein eigenständiges Ereignis ist — er steht bei seiner Meldung bzw. im Abschnitt „Hinweise an Haltestellen“. */
export function isAttachedStopNotice(d: StopNoticeKind, now: number = Date.now()): boolean {
  return isStopNotice(d) && !isStandaloneStopNotice(d, now)
}

/**
 * Hinweise, deren `stop_notice.group` auf einen eigenständigen Hinweis zeigt
 * (oeffi-api ADR-0044, Nachtrag 2026-12-04): dasselbe Ereignis nur über die
 * Anzeiger, etwa zwei Hinweise „Stromstörung“ an der Linie 27 im Abstand von
 * 31 s. Sie stehen eingeklappt beim eigenständigen Hinweis (groupWithRelated),
 * nicht im Abschnitt „Hinweise an Haltestellen“.
 *
 * @param all Alle geladenen Meldungen, unabhängig von der Filterauswahl.
 */
export function standaloneFollowerIds<T extends StopNoticeKind>(
  all: readonly T[],
  now: number = Date.now(),
): Set<string> {
  const byId = new Map(all.map((d) => [d.id, d]))
  const ids = new Set<string>()
  for (const d of all) {
    const group = d.stop_notice?.group
    if (!isStopNotice(d) || !group || group === d.id) continue
    const target = byId.get(group)
    if (target && isStandaloneStopNotice(target, now)) ids.add(d.id)
  }
  return ids
}

/**
 * Die Einträge der Abschnitte je Meldungsart (Startseite): alle sichtbaren
 * Meldungen außer Hinweisen, die zu einer Meldung gehören — die stehen im
 * Abschnitt „Hinweise an Haltestellen“ bzw. eingeklappt an ihrer Meldung.
 *
 * Bei gewählter Meldungsart gibt es den Hinweis-Abschnitt nicht. Ein Hinweis
 * ohne geladene Meldung (eigene Gruppe, oder die Meldung ist schon beendet)
 * steht dann wie eine Meldung seiner Art im Abschnitt, sonst fehlte er ganz.
 *
 * @param all Alle geladenen Meldungen, unabhängig von der Filterauswahl.
 */
export function typeSectionItems<T extends StopNoticeKind>(
  visible: readonly T[],
  all: readonly T[],
  typeFilterActive: boolean,
  now: number = Date.now(),
): T[] {
  const parentIds = new Set(all.filter((d) => !isStopNotice(d)).map((d) => d.id))
  const followers = standaloneFollowerIds(all, now)
  return visible.filter(
    (d) =>
      !isAttachedStopNotice(d, now) ||
      followers.has(d.id) ||
      (typeFilterActive && !parentIds.has(d.stop_notice?.group ?? d.id)),
  )
}

export interface StopNoticeText<T> {
  text: string
  /** Bahnsteig-Linien, an denen genau dieser Text läuft. */
  lines: string[]
  items: T[]
}

/** Im Text genannte Linien einer Meldung (`stop_notice.mentioned_lines`), sonst keine. */
export function mentionedLines(d: Pick<StopNoticeInput, 'stop_notice'>): readonly string[] {
  return d.stop_notice?.mentioned_lines ?? []
}

export interface StopNoticeBundle<T, P = never> {
  /** Stabil über Neuladen: die `id` der ersten Meldung des Bündels. */
  key: string
  /** Betroffene Haltestellen, höchstens `MAX_BUNDLE_STATIONS`; leer, wenn keine aufgelöst ist. */
  stations: string[]
  lines: string[]
  /** Linien, die die Texte des Bündels nennen — meist die betroffenen. Leer ohne `stop_notice` der API. */
  mentionedLines: string[]
  /** Gleiche Texte erscheinen einmal. */
  texts: StopNoticeText<T>[]
  items: T[]
  /**
   * Die Hinweise je Linie des Steigs, in der Reihenfolge des ersten
   * Auftretens. Ein Vorfall über mehrere Linien („9, 49: Gleisschaden")
   * zeigt aufgeklappt je Linie einen Abschnitt. Ein Hinweis ohne Linie steht
   * unter `line: null`.
   */
  byLine: Array<{ line: string | null; items: T[] }>
  /**
   * Die Meldungen des Vorfalls, zu dem das Bündel gehört, etwa die
   * Baustellen-Meldung „1: Gleisbauarbeiten", die erklärt, warum an der
   * Haltestelle „Kein Betrieb" steht. In der Reihenfolge von `others`; leer,
   * wenn keine davon unter `others` ist.
   */
  parents: P[]
}

/** Die Felder einer übrigen Meldung, die das Zusammenlegen von Bündeln liest. */
export interface IncidentInput {
  id: string
  start_time?: string | null
  first_seen_at?: string
  related?: ReadonlyArray<{ id: string; start_time?: string | null }>
}

/** Zeilenumbrüche des Anzeigers zu Leerzeichen — der Text ist ein Satz. */
export function stopNoticeText(title: string): string {
  return title.replace(/\s+/g, ' ').trim()
}

function unique<V>(values: V[]): V[] {
  return [...new Set(values)]
}

function lineNames(d: StopNoticeInput): string[] {
  return d.impacts.map((impact) => impact.line).filter((line): line is string => line !== null)
}

/** Beginn auf die Minute (`start_time`, sonst `first_seen_at`); `null`, wenn beides fehlt. */
export function startMinute(d: IncidentInput): number | null {
  const iso = d.start_time ?? d.first_seen_at
  if (!iso) return null
  const ms = Date.parse(iso)
  return Number.isNaN(ms) ? null : Math.floor(ms / 60_000)
}

/**
 * Vorfall je übriger Meldung: verwandt (`related`) UND gleiche Startminute,
 * als Kette — dieselbe Regel wie relatedDisruptions.ts#groupWithRelated, die
 * Startseite zeigt so einen Vorfall als einen Eintrag. Die Wiener Linien
 * teilen einen Vorfall in Meldungen je Linie auf („9, 49: Gleisschaden",
 * dann „9: …" und „49: …", alle mit Beginn 06:31).
 *
 * Eine verwandte Meldung, die nicht mehr in `others` steht (beendet), verbindet
 * die Kette trotzdem, wenn ihr Beginn (aus dem `related`-Eintrag) in dieselbe
 * Minute fällt: „9, 49" endete im Moment, in dem „9" und „49" erschienen, und
 * nur über sie sind die beiden verwandt. Auch ein Hinweis, dessen
 * `stop_notice.group` auf sie zeigt, landet so beim Vorfall.
 *
 * Wert: je id (auch der beendeten Brücken) die Wurzel des Vorfalls.
 */
function incidents(others: readonly IncidentInput[]): Map<string, string> {
  const minuteById = new Map<string, number | null>()
  for (const d of others) minuteById.set(d.id, startMinute(d))
  for (const d of others) {
    for (const r of d.related ?? []) if (!minuteById.has(r.id)) minuteById.set(r.id, startMinute(r))
  }
  const parent = new Map([...minuteById.keys()].map((id) => [id, id]))
  const find = (id: string): string => {
    let root = id
    while (parent.get(root) !== root) root = parent.get(root)!
    return root
  }
  for (const d of others) {
    const minute = minuteById.get(d.id)
    if (minute === null || minute === undefined) continue
    for (const r of d.related ?? []) {
      if (minuteById.get(r.id) !== minute) continue
      const rootA = find(d.id)
      const rootB = find(r.id)
      // Die frühere Meldung der Liste bleibt die Wurzel.
      if (rootA !== rootB) parent.set(rootB, rootA)
    }
  }
  return new Map([...minuteById.keys()].map((id) => [id, find(id)]))
}

function parentsOf<P extends IncidentInput>(
  group: readonly StopNoticeInput[],
  others: readonly P[],
  incidentOf: ReadonlyMap<string, string>,
): P[] {
  const wanted = new Set<string>()
  for (const d of group) {
    const id = d.stop_notice?.group
    if (id && incidentOf.has(id)) wanted.add(incidentOf.get(id)!)
  }
  return others.filter((other) => wanted.has(incidentOf.get(other.id)!))
}

function splitByLine<T extends StopNoticeInput>(group: readonly T[]): Array<{ line: string | null; items: T[] }> {
  const sections = new Map<string | null, T[]>()
  for (const d of group) {
    const line = lineNames(d)[0] ?? null
    const section = sections.get(line)
    if (section) section.push(d)
    else sections.set(line, [d])
  }
  return [...sections.entries()].map(([line, sectionItems]) => ({ line, items: sectionItems }))
}

/**
 * Fasst Hinweise zu Ereignissen zusammen: nach `stop_notice.group` der API
 * (oeffi-api ADR-0044, Nachtrag 2026-11-16) — die Meldung, zu der ein Hinweis
 * laut `related` gehört, etwa die Baustelle „1: Gleisbauarbeiten". Gehören
 * diese Meldungen zu einem Vorfall (`incidents`), ist es ein Bündel. Ein
 * Hinweis ohne solche Meldung bleibt ein eigenes Bündel, ebenso jeder Hinweis
 * bei einer API ohne das Feld.
 *
 * Bewusst keine Näherung über gleiche Haltestelle, gleichen Text oder Nähe:
 * Eine Prüfung über zwei Wochen Live-Daten zeigte, dass sie unabhängige
 * Vorfälle verbindet. Jede Meldung landet in genau einem Bündel; aufgeklappt
 * bleibt jede einzelne sichtbar und verlinkt.
 *
 * Reihenfolge: Bündel mit dem jüngsten Beginn zuerst; innerhalb eines
 * Bündels bleibt die Eingabereihenfolge.
 */
export function bundleStopNotices<T extends StopNoticeInput, P extends IncidentInput = never>(
  items: T[],
  /** Die übrigen Meldungen der Seite — Kandidaten für `parents`. */
  others: readonly P[] = [],
): StopNoticeBundle<T, P>[] {
  const incidentOf = incidents(others)
  const keyOf = (d: T) => {
    const group = d.stop_notice?.group
    if (!group) return `id:${d.id}`
    const incident = incidentOf.get(group)
    return incident === undefined ? `group:${group}` : `incident:${incident}`
  }
  const groups = new Map<string, T[]>()
  for (const d of items) {
    const key = keyOf(d)
    const group = groups.get(key)
    if (group) group.push(d)
    else groups.set(key, [d])
  }

  return buildBundles([...groups.values()], others, incidentOf)
}

/**
 * Gleicher Text an einer Haltestelle, nur durch die Linie hinter
 * „Ersatzbus" verschieden („Ersatzbus 26E hält …" am Steig der 25,
 * „Ersatzbus hält …" am Steig des 26E): ein Text. Nur innerhalb einer
 * Haltestelle angewandt.
 */
function sameTextKey(title: string): string {
  return stopNoticeText(title).replace(/\b(Ersatzbus(?:se)?)\s+[A-Za-z]?\d{1,3}[A-Za-z]?\b/giu, '$1')
}

const latestStart = (group: readonly StopNoticeInput[]) =>
  Math.max(...group.map((d) => (d.start_time ? Date.parse(d.start_time) : Number.NEGATIVE_INFINITY)))

function buildBundles<T extends StopNoticeInput, P extends IncidentInput>(
  /** In der gewünschten Reihenfolge. */
  groups: T[][],
  others: readonly P[],
  incidentOf: ReadonlyMap<string, string>,
  sort = true,
): StopNoticeBundle<T, P>[] {
  const ordered = sort
    ? groups
        .map((group) => ({ group, latest: latestStart(group) }))
        .sort((a, b) => b.latest - a.latest)
        .map(({ group }) => group)
    : groups
  return ordered.map((group) => {
    const byText = new Map<string, T[]>()
    for (const d of group) {
      const key = sameTextKey(d.title)
      const sameText = byText.get(key)
      if (sameText) sameText.push(d)
      else byText.set(key, [d])
    }
    return {
      key: group[0]!.id,
      stations: unique(group.flatMap((d) => d.affected_stations.map((s) => s.name.trim()))).slice(0, MAX_BUNDLE_STATIONS),
      lines: unique(group.flatMap(lineNames)),
      mentionedLines: unique(group.flatMap((d) => [...mentionedLines(d)])),
      texts: [...byText.values()].map((textItems) => ({
        // Die längste Fassung: „Ersatzbus 26E hält …" statt „Ersatzbus hält …".
        text: textItems.map((d) => stopNoticeText(d.title)).reduce((a, b) => (b.length > a.length ? b : a)),
        lines: unique(textItems.flatMap(lineNames)),
        items: textItems,
      })),
      items: group,
      byLine: splitByLine(group),
      parents: parentsOf(group, others, incidentOf),
    }
  })
}

/**
 * Wie `bundleStopNotices`, aber EINE Karte je Haltestelle: alle Hinweise,
 * die an derselben Haltestelle laufen, stehen zusammen — gleich, zu welcher
 * Meldung sie gehören. Für Listen über viele Haltestellen (Startseite,
 * Linienseite), wo sonst dieselbe Haltestelle mehrmals untereinander stand
 * (Josef-Baumann-Gasse dreimal, 2026-11-19): ein Hinweis mit zugehöriger
 * Meldung, zwei ohne.
 *
 * Das ist eine Gliederung nach Ort, keine Aussage über den Vorfall: Die
 * Haltestelle ist eine Angabe der Quelle, nicht geraten. Deshalb auch keine
 * Kette über Haltestellen hinweg. Ein Vorfall über mehrere Haltestellen
 * ergibt mehrere Karten; sie stehen nebeneinander, und jede verweist auf
 * die zugehörige Meldung (`parents`). Ein Hinweis ohne Haltestelle bleibt
 * eine eigene Karte.
 *
 * Reihenfolge: Karten desselben Vorfalls zusammen, Vorfälle nach jüngstem
 * Beginn; innerhalb eines Vorfalls die Karte mit dem jüngsten Beginn zuerst.
 */
export function bundleStopNoticesByStation<T extends StopNoticeInput, P extends IncidentInput = never>(
  items: T[],
  others: readonly P[] = [],
): StopNoticeBundle<T, P>[] {
  const incidentOf = incidents(others)
  const stationKey = (d: T) => {
    const ids = unique(d.affected_stations.map((s) => s.station_id)).sort((a, b) => a - b)
    return ids.length > 0 ? `station:${ids.join(',')}` : `id:${d.id}`
  }
  const groups = new Map<string, T[]>()
  for (const d of items) {
    const key = stationKey(d)
    const group = groups.get(key)
    if (group) group.push(d)
    else groups.set(key, [d])
  }
  const incidentKey = (group: T[]) => {
    for (const d of group) {
      const g = d.stop_notice?.group
      if (g && g !== d.id) return incidentOf.get(g) ?? g
    }
    return `own:${group[0]!.id}`
  }
  const cards = [...groups.values()].map((group) => ({ group, incident: incidentKey(group), latest: latestStart(group) }))
  const incidentLatest = new Map<string, number>()
  for (const c of cards) incidentLatest.set(c.incident, Math.max(incidentLatest.get(c.incident) ?? Number.NEGATIVE_INFINITY, c.latest))
  const incidentOrder = [...incidentLatest.entries()].sort((a, b) => b[1] - a[1]).map(([key]) => key)
  const rank = new Map(incidentOrder.map((key, i) => [key, i]))
  const ordered = cards
    .sort((a, b) => rank.get(a.incident)! - rank.get(b.incident)! || b.latest - a.latest)
    .map((c) => c.group)
  return buildBundles(ordered, others, incidentOf, false)
}
