// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption, Incident, IncidentMember } from '#lib/types/index.js'

/**
 * Vorfall einer Meldung (oeffi-api ADR-0047): mehrere Meldungen der Wiener
 * Linien zu einem Ereignis, etwa Phasen oder eine gemeinsame Meldung mit
 * Folgemeldungen je Linie. `null`, wenn die Meldung allein steht — auch bei
 * einer API ohne das Feld.
 */
export function incidentOf(d: Pick<Disruption, 'incident'> | { incident?: Incident | null }): Incident | null {
  const incident = d.incident ?? null
  return incident && incident.disruptions.length > 1 ? incident : null
}

export interface IncidentMemberView {
  member: IncidentMember
  /** Die Meldung, deren Seite gerade offen ist. */
  current: boolean
  ended: boolean
}

/**
 * Mitglieder in der Reihenfolge der API (zuerst gesehen zuerst), die offene
 * Meldung markiert. Beendet heißt: gelöscht oder laut `effective_end_time`
 * vorbei (ADR-0035) — dieselbe Lesart wie die übrigen Ansichten.
 */
export function incidentMembers(incident: Incident, currentId: string, now: Date = new Date()): IncidentMemberView[] {
  return incident.disruptions.map((member) => ({
    member,
    current: member.id === currentId,
    ended:
      member.status === 'deleted' ||
      (member.effective_end_time !== null && new Date(member.effective_end_time).getTime() <= now.getTime()),
  }))
}

/** Ein Vorfall ist aktiv, solange eine seiner Meldungen aktiv ist. */
export function incidentIsActive(incident: Incident, now: Date = new Date()): boolean {
  return incidentMembers(incident, '', now).some((m) => !m.ended)
}

/**
 * Ende des Vorfalls für die Zeitraum-Anzeige: beendet → `end_time` der API;
 * laufend → das späteste erwartete Ende der laufenden Meldungen, wenn jede
 * eines hat, sonst unbekannt (`null`).
 */
export function incidentEnd(incident: Incident, now: Date = new Date()): string | null {
  const running = incidentMembers(incident, '', now).filter((m) => !m.ended)
  if (running.length === 0) return incident.end_time
  const ends = running.map((m) => m.member.effective_end_time)
  if (ends.some((e) => e === null)) return null
  return (ends as string[]).reduce((a, b) => (Date.parse(a) >= Date.parse(b) ? a : b))
}

/** „Linie 25: “ bzw. „Linien 25, 26: “ am Anfang eines WL-Texts. */
const LINE_PREFIX = /^Linien?\s+[A-Za-z0-9]+(?:\s*(?:,|und)\s*[A-Za-z0-9]+)*:\s*/u

/** Text ohne Linienpräfix, Leerraum vereinheitlicht — für den Vergleich und die Anzeige. */
export function textWithoutLinePrefix(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  const rest = flat.replace(LINE_PREFIX, '')
  // Ein Text mit Abschnitten je Linie („Linie 25: … Linie 26: …“) bleibt ganz.
  return /\bLinien?\s+[A-Za-z0-9]+(?:\s*,\s*[A-Za-z0-9]+)*:/u.test(rest) ? flat : rest
}

export interface IncidentTextBlock {
  /** Linien aller Meldungen mit diesem Text, sortiert wie in `incident.lines`. */
  lines: string[]
  text: string
  /** Frühester Beginn der Meldungen mit diesem Text. */
  start: string | null
  /** Spätestes Ende (nur bei beendeten Blöcken). */
  endedAt: string | null
  ids: string[]
}

/**
 * Die Texte eines Vorfalls für eine Seite: Die
 * Wiener Linien schreiben je Linie oft denselben Satz („Linie 25: Nach einer
 * Fahrtbehinderung …“, „Linie 26: Nach einer …“). Gleicher Text ohne
 * Linienpräfix wird ein Block mit allen seinen Linien. Blöcke mit mehr Linien
 * zuerst (was für alle gilt, steht oben), sonst in der Reihenfolge der API.
 * Laufende und beendete Meldungen getrennt.
 */
export function incidentTextBlocks(
  incident: Incident,
  now: Date = new Date(),
): { running: IncidentTextBlock[]; ended: IncidentTextBlock[] } {
  const order = new Map(incident.lines.map((l, i) => [l, i]))
  const byLine = (a: string, b: string) => (order.get(a) ?? 999) - (order.get(b) ?? 999)
  const build = (views: IncidentMemberView[]): IncidentTextBlock[] => {
    const blocks = new Map<string, IncidentTextBlock>()
    for (const { member } of views) {
      const text = textWithoutLinePrefix(member.description || member.title)
      const key = text.toLowerCase()
      const block = blocks.get(key)
      const ended = member.deleted_at ?? member.effective_end_time
      if (!block) {
        blocks.set(key, { lines: [...member.lines], text, start: member.start_time, endedAt: ended, ids: [member.id] })
        continue
      }
      for (const l of member.lines) if (!block.lines.includes(l)) block.lines.push(l)
      if (member.start_time && (!block.start || Date.parse(member.start_time) < Date.parse(block.start))) block.start = member.start_time
      if (ended && (!block.endedAt || Date.parse(ended) > Date.parse(block.endedAt))) block.endedAt = ended
      block.ids.push(member.id)
    }
    const list = [...blocks.values()]
    for (const b of list) b.lines.sort(byLine)
    // Stabil: gleich viele Linien behalten die Reihenfolge der API.
    return list.map((b, i) => ({ b, i })).sort((x, y) => y.b.lines.length - x.b.lines.length || x.i - y.i).map(({ b }) => b)
  }
  const views = incidentMembers(incident, '', now)
  return { running: build(views.filter((v) => !v.ended)), ended: build(views.filter((v) => v.ended)) }
}
