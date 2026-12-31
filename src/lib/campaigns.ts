// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Aktionen (oeffi-api ADR-0050): Texte wie „Kein Platz für Gewalt“ oder
 * „Frohe Weihnachten“, die die Wiener Linien auf viele Anzeiger setzen und
 * die von Hand als Aktion gekennzeichnet werden (`is_campaign`). Sie sind keine
 * Störung und kein Haltestellenhinweis: Die Startseite zeigt jede Aktion
 * einmal in einer eigenen Zeile statt in den Abschnitten.
 *
 * Ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei direkt lädt.
 */

export interface CampaignInput {
  id: string
  provider: string
  title: string
  /** Fehlt bei einer API vor ADR-0050. */
  is_campaign?: boolean
  affected_stations: ReadonlyArray<{ station_id: number }>
}

export interface CampaignEntry {
  id: string
  provider: string
  title: string
  /** Haltestellen über alle Meldungen mit diesem Text, jede einmal. */
  stationCount: number
}

export function isCampaign(d: Pick<CampaignInput, 'is_campaign'>): boolean {
  return d.is_campaign === true
}

/** Gleicher Text, gleiche Aktion: Zeilenumbrüche, Striche und Leerraum zählen nicht (wie `campaignTitleKey` der API). */
function titleKey(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

/** Ein Eintrag je Aktionstext; verlinkt wird die Meldung mit den meisten Haltestellen. */
export function campaignEntries(list: readonly CampaignInput[]): CampaignEntry[] {
  const byKey = new Map<string, { lead: CampaignInput; stations: Set<number> }>()
  for (const d of list) {
    if (!isCampaign(d)) continue
    const key = `${d.provider}\u0000${titleKey(d.title)}`
    const entry = byKey.get(key)
    if (!entry) {
      byKey.set(key, { lead: d, stations: new Set(d.affected_stations.map((s) => s.station_id)) })
      continue
    }
    for (const s of d.affected_stations) entry.stations.add(s.station_id)
    if (d.affected_stations.length > entry.lead.affected_stations.length) entry.lead = d
  }
  return [...byKey.values()].map(({ lead, stations }) => ({
    id: lead.id,
    provider: lead.provider,
    // „Kein Platz für\nGewalt\n“ → „Kein Platz für Gewalt“
    title: lead.title.replace(/\s+/g, ' ').trim(),
    stationCount: stations.size,
  }))
}
