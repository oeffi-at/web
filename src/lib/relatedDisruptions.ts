// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption, RelatedDisruption } from '#lib/types/index.js'
import { isStopNotice, startMinute } from './stopNotices.ts'

/**
 * Findet zu einer News-Meldung (`is_news === true`, z. B. "10A, 37A, 40A:
 * Bauarbeiten Dänenstraße ab 01.06.2026") inhaltlich verwandte, aus dem
 * generischen Verkehrsinfo-Feed stammende Kurzmeldungen (z. B. "Bauarbeiten /
 * Busse halten Dänenstraße ggü. 2") — beide beschreiben oft dasselbe
 * Bauprojekt, kommen aber als zwei unabhängige, unverbundene Einträge herein
 * (kein gemeinsamer `grouping_key`, der dedupliziert nur exakte Wiederholungen
 * derselben Quelle). Rein clientseitig berechnet: der bereits vollständig
 * geladene aktive Datensatz (siehe fetchAllDisruptionPages) reicht aus, ohne
 * eine neue Backend-Korrelation über Paginierungsgrenzen hinweg zu brauchen.
 *
 * Heuristik (bewusst konservativ, zwei unabhängige Signale statt eines):
 * (1) mindestens eine gemeinsame betroffene Linie, UND
 * (2) mindestens ein gemeinsames "Orts-Token" im Titel (Wort mit
 *     Groß-Anfangsbuchstabe + typischer Straßen-Endung).
 * Nur Signal (1) allein wäre zu breit (zwei unabhängige Meldungen auf einer
 * vielbefahrenen Linie an unterschiedlichen Tagen sind nicht automatisch
 * dasselbe Ereignis) — die Kombination reduziert Fehlzuordnungen, ersetzt
 * aber keine echte Verknüpfung in den Rohdaten (kein NER, reine
 * Suffix-Mustererkennung).
 */

const LOCATION_TOKEN_PATTERN =
  /\b[A-ZÄÖÜ][a-zäöüß]*(?:straße|gasse|platz|weg|brücke|allee|ring|gürtel)\b/gu

function locationTokens(title: string): Set<string> {
  return new Set((title.match(LOCATION_TOKEN_PATTERN) ?? []).map((t) => t.toLowerCase()))
}

function lineNames(d: Disruption): Set<string> {
  return new Set(d.impacts.map((i) => i.line).filter((l): l is string => l !== null))
}

function hasOverlap<T>(a: Set<T>, b: Set<T>): boolean {
  for (const x of a) if (b.has(x)) return true
  return false
}

/** Map von News-Meldungs-`id` auf ihre verwandten Kurzmeldungen. */
export function findRelatedGroups(disruptions: Disruption[]): Map<string, Disruption[]> {
  const newsItems = disruptions.filter((d) => d.is_news)
  const otherItems = disruptions.filter((d) => !d.is_news)

  const result = new Map<string, Disruption[]>()
  for (const news of newsItems) {
    const newsLines = lineNames(news)
    const newsTokens = locationTokens(news.title)
    if (newsLines.size === 0 || newsTokens.size === 0) continue

    const related = otherItems.filter(
      (other) => hasOverlap(newsLines, lineNames(other)) && hasOverlap(newsTokens, locationTokens(other.title)),
    )
    if (related.length > 0) result.set(news.id, related)
  }
  return result
}

/** Ids aller Kurzmeldungen, die einer News-Meldung zugeordnet wurden. */
export function relatedIds(groups: Map<string, Disruption[]>): Set<string> {
  const ids = new Set<string>()
  for (const group of groups.values()) {
    for (const d of group) ids.add(d.id)
  }
  return ids
}

/**
 * Direkte Verwandtschaften einer Liste als symmetrische Nachbarschaft, aus
 * zwei Quellen:
 *  - `d.related` der API (oeffi-api ADR-0040: gleiche Art, gemeinsame Linie,
 *    gemeinsame erkannte Ursache, überlappende Zeit — z. B. die drei
 *    18er-Meldungen zu derselben Veranstaltung). Fehlt bei einer API ohne
 *    dieses Feld; dann gilt es als leer.
 *  - optional die clientseitige Straßennamen-Heuristik (findRelatedGroups),
 *    die News und Kurzmeldungen zum selben Bauprojekt verbindet.
 */
export function relatedNeighbours(
  items: Disruption[],
  heuristic: Map<string, Disruption[]> = new Map(),
): Map<string, Set<string>> {
  const neighbours = new Map<string, Set<string>>()
  const link = (a: string, b: string) => {
    if (a === b) return
    if (!neighbours.has(a)) neighbours.set(a, new Set())
    if (!neighbours.has(b)) neighbours.set(b, new Set())
    neighbours.get(a)!.add(b)
    neighbours.get(b)!.add(a)
  }
  for (const d of items) {
    for (const r of d.related ?? []) link(d.id, r.id)
  }
  for (const [newsId, group] of heuristic) {
    for (const d of group) link(newsId, d.id)
  }
  return neighbours
}

export interface RelatedGroup {
  lead: Disruption
  /** Die übrigen Meldungen desselben Vorfalls in dieser Liste, in Listenreihenfolge. */
  members: Disruption[]
  /**
   * Meldungen desselben Vorfalls laut API (`incident`, oeffi-api ADR-0047),
   * ohne den Eintrag selbst. Sie werden nicht eingeklappt gezeigt: die
   * Detailseite zeigt ihre Texte schon gesammelt.
   */
  incidentMembers: Disruption[]
  /** Linien aller Meldungen des Vorfalls, in der Reihenfolge ihres ersten Auftretens. */
  lines: string[]
}

/**
 * Fasst eine bereits sortierte Liste zu Vorfällen zusammen, ohne etwas
 * auszublenden: jede Meldung erscheint genau einmal, entweder als eigener
 * Eintrag (`lead`) oder unter einem.
 *
 * Ein Vorfall ist die ganze KETTE verwandter Meldungen mit derselben
 * Startminute, nicht nur die direkten Nachbarn der ersten. Die Wiener Linien
 * vergeben je Phase und je Linienkombination eine eigene Meldung und behalten
 * dabei den Beginn: zu einem Polizeieinsatz gab es „30: …", „31: …" und
 * „31, 30: …". Die ersten beiden sind nur über die dritte verwandt (keine
 * gemeinsame Linie). Die API selbst bleibt bei direkten Nachbarn (oeffi-api
 * ADR-0040); die Kette entsteht erst hier, für die Anzeige.
 *
 * Gleiche Startminute ist Pflicht: `related` verbindet auch zwei getrennte
 * Vorfälle derselben Ursache auf derselben Linie („12: Rettungseinsatz" um
 * 08:46 und um 09:25). Über zwei Wochen Live-Daten verschmolz die Kette ohne
 * diese Bedingung solche Vorfälle mehrfach zu einem Eintrag.
 *
 * Haltestellenhinweise hängen nur an der Meldung aus ihrem
 * `stop_notice.group` (oeffi-api ADR-0044), nie über `related`. An einem
 * anderen Hinweis nur, wenn ihr `group` auf ihn zeigt und er sich selbst
 * nennt: ein Ereignis nur über die Anzeiger (Nachtrag 2026-12-04, Linie 27).
 *
 * Die Reihenfolge der Liste entscheidet, wer führt: die erste Meldung der
 * Kette. Nur innerhalb der übergebenen Liste: Die Startseite gruppiert je
 * Meldungsart-Abschnitt. Eine gemischte Liste (Linienseite) übergibt
 * `canGroup`; es gilt je Verbindung, damit eine akute Meldung nie unter
 * einer Ankündigung eingeklappt verschwindet — ADR-0040 verknüpft auch diese
 * beiden — und zwei akute Meldungen auch nicht über eine Ankündigung hinweg
 * zu einem Vorfall werden.
 */
export function groupWithRelated(
  items: Disruption[],
  neighbours: Map<string, Set<string>>,
  options: { canGroup?: (a: Disruption, b: Disruption) => boolean } = {},
): RelatedGroup[] {
  const canGroup = options.canGroup ?? (() => true)
  const joinable = (a: Disruption, b: Disruption): boolean => {
    const aNotice = isStopNotice(a)
    const bNotice = isStopNotice(b)
    if (aNotice || bNotice) {
      const headOf = (x: Disruption, head: Disruption, headNotice: boolean) =>
        x.stop_notice?.group === head.id && (!headNotice || head.stop_notice?.group === head.id)
      return (aNotice && headOf(a, b, bNotice)) || (bNotice && headOf(b, a, aNotice))
    }
    return startMinute(a) === startMinute(b)
  }
  const byId = new Map(items.map((d) => [d.id, d]))
  const parent = new Map(items.map((d) => [d.id, d.id]))
  const find = (id: string): string => {
    let root = id
    while (parent.get(root) !== root) root = parent.get(root)!
    return root
  }
  // Meldungen eines Vorfalls (oeffi-api ADR-0047) gehören immer zusammen,
  // auch mit anderer Startminute (etwa Folgemeldungen über die Ereignisnummer).
  const byIncident = new Map<string, Disruption>()
  for (const d of items) {
    const incidentId = d.incident?.id
    if (!incidentId || isStopNotice(d)) continue
    const first = byIncident.get(incidentId)
    if (!first) {
      byIncident.set(incidentId, d)
      continue
    }
    if (!canGroup(first, d)) continue
    const rootA = find(first.id)
    const rootB = find(d.id)
    if (rootA !== rootB) parent.set(rootB, rootA)
  }
  for (const d of items) {
    // Die Meldung eines Hinweises auch dann, wenn `related` sie wegen der
    // Kürzung auf 10 nicht mehr nennt.
    const ownGroup = isStopNotice(d) ? d.stop_notice?.group : undefined
    for (const otherId of [...(neighbours.get(d.id) ?? []), ...(ownGroup ? [ownGroup] : [])]) {
      const other = byId.get(otherId)
      if (!other || !joinable(d, other) || !canGroup(d, other)) continue
      const rootA = find(d.id)
      const rootB = find(other.id)
      if (rootA !== rootB) parent.set(rootB, rootA)
    }
  }

  // Eine beendete Meldung, die nicht mehr in der Liste steht, verbindet die
  // Kette trotzdem, wenn sie in derselben Minute begann: „9, 49: Gleisschaden"
  // endete, als „9: …" und „49: …" erschienen, und nur über sie sind die
  // beiden verwandt. Sie selbst erscheint nicht. Nur ohne `canGroup`, weil die
  // Regel je Verbindung eine Meldung der Liste auf beiden Seiten braucht.
  if (!options.canGroup) {
    for (const d of items) {
      const minute = startMinute(d)
      if (minute === null || isStopNotice(d)) continue
      for (const r of d.related ?? []) {
        if (byId.has(r.id) || startMinute(r) !== minute) continue
        if (!parent.has(r.id)) parent.set(r.id, r.id)
        const rootA = find(d.id)
        const rootB = find(r.id)
        if (rootA !== rootB) parent.set(rootB, rootA)
      }
    }
  }

  const groups = new Map<string, RelatedGroup>()
  const ordered: RelatedGroup[] = []
  for (const d of items) {
    const root = find(d.id)
    let group = groups.get(root)
    if (!group) {
      group = { lead: d, members: [], incidentMembers: [], lines: [] }
      groups.set(root, group)
      ordered.push(group)
    } else if (d.incident?.id && d.incident.id === group.lead.incident?.id) {
      group.incidentMembers.push(d)
    } else {
      group.members.push(d)
    }
    for (const line of lineNames(d)) {
      if (!group.lines.includes(line)) group.lines.push(line)
    }
  }
  return ordered
}

/**
 * Ob eine verwandte Meldung (Verweisdaten, oeffi-api ADR-0040) sicher beendet
 * ist: nur `status === 'deleted'`. Die Verweisdaten reichen nicht für
 * displayStatus() — keine letzte Sichtung, keine Stille-Regel. Ein vergangenes
 * `effective_end_time` allein heißt laut ADR-0035 nicht beendet, wenn der Feed
 * sie danach weiter meldet. Lieber kein Status als ein falscher.
 */
export function isRelatedDefinitelyEnded(r: Pick<RelatedDisruption, 'status'>): boolean {
  return r.status === 'deleted'
}

/**
 * Zählung für die eingeklappte Zeile „Zugehörige Meldungen“ auf der
 * Detailseite, z. B. „1 aktiver Haltestellenhinweis, 10 beendet“.
 * Wortgleiche Wiederholungen fasst die API zu einem Eintrag mit
 * `repeat_count` zusammen (oeffi-api ADR-0040, Nachtrag 2026-11); der
 * gezeigte Eintrag ist der relevanteste, seine übrigen Wiederholungen sind
 * beendet. Ältere APIs ohne die Felder zählen jeden Eintrag einmal und
 * erkennen Haltestellenhinweise nicht.
 */
export function relatedSummary(
  related: ReadonlyArray<Pick<RelatedDisruption, 'status'> & { repeat_count?: number; is_stop_notice?: boolean }>,
): { total: number; activeStopNotices: number; activeOthers: number; ended: number } {
  let activeStopNotices = 0
  let activeOthers = 0
  let ended = 0
  for (const r of related) {
    const repeats = Math.max(1, r.repeat_count ?? 1)
    if (isRelatedDefinitelyEnded(r)) {
      ended += repeats
    } else {
      if (r.is_stop_notice) activeStopNotices++
      else activeOthers++
      ended += repeats - 1
    }
  }
  return { total: activeStopNotices + activeOthers + ended, activeStopNotices, activeOthers, ended }
}
