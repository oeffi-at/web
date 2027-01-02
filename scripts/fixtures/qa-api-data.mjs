// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Synthetic API fixtures, served by qa-api-server.mjs; never imported by the application.
const station = { id: 1001, name: 'QA Station', municipality: 'Wien' }
const platformDetails = [{ id: 1, rbl: 100, line_name: '1', direction: '1', platform_label: 'A' }]
const operator = { id: 1, slug: 'wiener-linien', name: 'Wiener Linien' }
// Umsteigeknoten nur für die Einbett-Anzeigen: Bim und U-Bahn an einer Haltestelle.
const embedStation = { id: 1002, name: 'QA Umstieg', municipality: 'Wien' }
const embedPlatforms = [
  { id: 11, rbl: 110, line_name: '1', direction: '1', platform_label: 'A' },
  { id: 12, rbl: 120, line_name: 'U1', direction: '1', platform_label: '1' },
  { id: 13, rbl: 130, line_name: 'U1', direction: '2', platform_label: '2' },
]
const lines = [1, 2, 3, 4, 5, 6, 7].map(id => ({ id, name: String(id), operator, mode: { id: 1, slug: 'tram', label: 'Straßenbahn', color_default: '#e31b36' }, color: '#e31b36', has_route: true }))
const now = new Date().toISOString()
const notices = ['acute', 'construction', 'elevator', 'stop_change', 'planned'].map((type, i) => ({
  id: `qa-${type}`, provider: 'wiener-linien', operator, source_url: null, kind: ['construction', 'elevator'].includes(type) ? type : 'disruption', is_news: type === 'planned', is_stop_change: type === 'stop_change',
  category_id: i + 11, category: { id: i + 11, title: type, title_en: type === 'elevator' ? null : `${type} (en)`, short_name: null }, title: `QA ${type}`, description: 'Information zur Fahrt.', description_html: '<p>Information zur Fahrt.</p>', status: 'active',
  start_time: type === 'planned' ? '2099-10-01T10:00:00Z' : null, end_time: null, resume_time: null, effective_end_time: null,
  first_seen_at: now, last_changed_at: now, last_seen_at: now, description_changed_at: null, confirmation_count: 0,
  impacts: [{ line: '1', precision: 'line' }], kind_meta: type === 'elevator' ? { station: 'Mitte 0', reason: 'Technischer Defekt', location: null, status: null, towards: null } : null,
  elevator_notice: type === 'elevator' ? 'outage' : null,
  location_scope: 'line', affected_stations: [], stop_notice: null, translations: {}, translation_availability: { en: 'unavailable' }, updates: [],
}))
// Zwei Haltestellenhinweise („Störung Kurz“, category_id 3), die laut API zur Baustelle qa-construction gehören: die Startseite bündelt sie
// zu einem Ereignis (src/lib/stopNotices.ts). Nur in der Meldungsliste, nicht in Kategorien/Haltestellenmeldungen.
const shortNotices = ['1', '2'].map(line => ({ ...notices[0], id: `qa-short-${line}`, category_id: 3, category: { id: 3, title: 'Störung Kurz', title_en: 'Short disruption', short_name: null },
  title: `Ersatzbus ${line}\nhält Hinweisplatz`, description: `Ersatzbus ${line}\nhält Hinweisplatz`, impacts: [{ line, precision: 'stop' }], location_scope: 'stations', affected_stations: [{ station_id: 1999, name: 'Hinweisplatz', directions: [] }], stop_notice: { group: 'qa-construction', mentioned_lines: [line] } }))
// Aktion (oeffi-api ADR-0050): nur in /v1/overview, damit die Zählungen der Listen gleich bleiben. Die Startseite zeigt sie als eigene Zeile.
const campaignNotice = { ...shortNotices[0], id: 'qa-campaign', title: 'Kein Platz für\nGewalt\n', description: 'Kein Platz für\nGewalt', is_campaign: true, impacts: [{ line: '1', precision: 'stop' }],
  affected_stations: [{ station_id: 1998, name: 'Aktionsplatz', directions: [] }, { station_id: 1999, name: 'Hinweisplatz', directions: [] }], stop_notice: { group: 'qa-campaign', mentioned_lines: [] } }
// Nur über die Detail-URL erreichbar (nicht in der Liste), damit die Zählungen der übrigen Prüfungen gleich bleiben.
const oebbNotice = { ...notices[1], id: 'qa-oebb', provider: 'oebb', operator: { id: 2, slug: 'oebb', name: 'ÖBB' }, source_url: 'https://www.unsereoebb.at/verkehrsmeldungen/qa', title: 'QA ÖBB', impacts: [], location_scope: 'unresolved' }
// Vorfall aus drei Meldungen (oeffi-api ADR-0047): gemeinsame Meldung für 1 und 2, Folgemeldung je Linie; die für 2 ist beendet.
// Die laufenden Meldungen stehen auch in der Liste: die Startseite zeigt sie als einen Eintrag.
const incidentMembers = [
  { id: 'qa-incident-joint', title: '1, 2: Rettungseinsatz', lines: ['1', '2'], status: 'deleted', description: 'Linie 1: Fahrtbehinderung in Richtung Start 1. Linie 2: Fahrtbehinderung in Richtung Ende 2. Grund: Rettungseinsatz.' },
  { id: 'qa-incident-1', title: '1: Rettungseinsatz', lines: ['1'], status: 'active', description: 'Linie 1: Nach einer Fahrtbehinderung kommt es zu unterschiedlichen Intervallen.' },
  { id: 'qa-incident-2', title: '2: Rettungseinsatz', lines: ['2'], status: 'active', description: 'Linie 2: Nach einer Fahrtbehinderung kommt es zu unterschiedlichen Intervallen.' },
].map(m => ({ ...m, start_time: '2026-12-03T10:00:00Z', first_seen_at: now, deleted_at: m.status === 'deleted' ? now : null, effective_end_time: m.status === 'deleted' ? now : null }))
const incident = { id: 'qa-incident-joint', title: 'Rettungseinsatz', full_title: '1, 2: Rettungseinsatz', lines: ['1', '2'], status: 'active', start_time: '2026-12-03T10:00:00Z', end_time: null, disruptions: incidentMembers }
const incidentNotices = incidentMembers.map(m => ({ ...notices[0], id: m.id, title: m.title, description: m.description, description_html: `<p>${m.description}</p>`, status: m.status,
  start_time: m.start_time, effective_end_time: m.effective_end_time, impacts: m.lines.map(line => ({ line, precision: 'line' })), incident }))
function variant(i, relation = 'other') {
  return { id: `private-pattern-${i}`, label: i === 1 ? 'Ein langer Haltestellenname '.repeat(6) : null, is_primary: relation === 'primary', relation, ambiguous: false, source_pattern_ids: [String(90000 + i)], from: null, to: null,
    stops: ['Start', 'Mitte', 'Ende'].map((name, j) => ({ station_id: 1000 + i * 10 + j, name: `${name} ${i}`, municipality: 'Wien', order: j, rbls: [], platform_labels: [], transfers: [], lat: 48.20 + j * .004, lon: 16.36 + i * .001 + j * .005 })) }
}
function lineRoute(name) {
  const n = name === '1' ? 1 : name === '2' ? 2 : 60
  // Relations as in oeffi-api ADR-0038: one primary, a few short workings, many branches (like line 18).
  const relation = (/** @type {number} */ i) => n === 1 || i === 1 ? 'primary' : i <= 4 ? 'short' : i % 7 === 0 ? 'other' : 'branch'
  const variants = Array.from({ length: n }, (_, i) => variant(i, relation(i)))
  if (name === '4') variants.splice(0, variants.length, { ...variant(0), ambiguous: true })
  if (name === '5') variants.splice(0, variants.length, { ...variant(0), stops: [] })
  if (name === '6') variants.splice(0)
  // Lange Linie: ab lg zwei Spalten.
  if (name === '7') variants.splice(0, variants.length, { ...variant(1, 'primary'), label: null, stops: Array.from({ length: 24 }, (_, j) => ({ ...variant(1).stops[0], station_id: 1700 + j, name: `Haltestelle ${j + 1}`, order: j, lat: 48.2 + j * .002, lon: 16.36 + j * .002, transfers: lines.slice(0, j % 6).map(l => l.name) })) })
  const direction = { code: '1', label: 'Start 1 → Ende 1', from: 'Start 1', to: 'Ende 1', directed: true, primary_basis: 'lowest_pattern_id_mirrored', variants }
  return { line: { name, mode: 'tram', color: '#e31b36' }, directions: [direction, { ...direction, code: '2', label: 'Start 80 → Ende 80', from: 'Start 80', to: 'Ende 80', variants: [variant(80, 'primary')] }], unassigned_variants: name === '3' ? [variant(99)] : [] }
}
/** 30 Tage Verlauf für die Statistik, zusammen 12 Meldungen. */
const statsTimeline = Array.from({ length: 30 }, (_, i) => ({
  bucket_start: new Date(Date.parse(now.slice(0, 10)) - (29 - i) * 86_400_000).toISOString(),
  count: { 3: 1, 8: 3, 9: 2, 15: 1, 22: 4, 28: 1 }[i] ?? 0,
}))

export function apiResponse(url) {
  let data = []
  let meta
  if (url.pathname === '/v1/context') data = { revision: 'qa', sources: [], weather: null, server_time: now, map_revision: null, api_version: 'qa' }
  else if (url.pathname === '/v1/operators') data = [{ ...operator, provider_id: 'wiener-linien', active: true }, { id: 2, slug: 'oebb', name: 'ÖBB', provider_id: 'oebb', active: true }]
  else if (url.pathname === '/v1/lines') data = url.searchParams.get('operator') === 'oebb' ? [] : lines
  else if (url.pathname === '/v1/categories') data = notices.map(d => d.category)
  else if (url.pathname.match(/^\/v1\/lines\/[^/]+\/route$/)) data = lineRoute(decodeURIComponent(url.pathname.split('/').at(-2)))
  else if (url.pathname === '/v1/stations/1001') data = { station, platforms: platformDetails }
  else if (url.pathname === '/v1/stations/1001/departures') data = { station, platforms: platformDetails.map(p => ({ ...p, departures: [{ towards: 'Ziel', barrier_free: true, air_conditioned: true, countdown: 4, time_planned: now, time_real: null }] })) }
  else if (url.pathname === '/v1/stations/1001/disruptions') data = notices
  else if (url.pathname === '/v1/stations/1002') data = { station: embedStation, platforms: embedPlatforms }
  else if (url.pathname === '/v1/stations/1002/departures') data = { station: embedStation, platforms: embedPlatforms.map((p, i) => ({ ...p, departures: [0, 3].map(countdown => ({ towards: i === 0 ? 'Bim Ziel' : `Endstation ${p.direction}`, barrier_free: true, air_conditioned: true, countdown: countdown + (i === 2 ? 2 : 0), time_planned: now, time_real: null })) })) }
  else if (url.pathname === '/v1/stations/1002/disruptions') data = []
  // /widgets löst den Karlsplatz per Name auf (resolveStoredStation): hier die Umsteige-Haltestelle.
  else if (url.pathname === '/v1/stations' && url.searchParams.get('q') === 'Karlsplatz') data = [{ ...embedStation, name: 'Karlsplatz' }]
  else if (url.pathname === '/v1/stations') data = [station]
  // Startseite (oeffi-api ADR-0051): dieselben Meldungen wie die Liste, die volle Form ist eine Obermenge der schlanken.
  else if (url.pathname === '/v1/overview') data = { disruptions: [...notices, ...shortNotices, ...incidentNotices.filter(d => d.status === 'active'), campaignNotice], truncated: false, lines, context: { revision: 'qa', sources: [], weather: null, server_time: now, map_revision: null, api_version: 'qa' }, editorial_notices: [] }
  // Betreiberseite und /statistik. Nur „Geplant“ gefiltert: keine Treffer.
  else if (url.pathname === '/v1/disruptions/stats') { const empty = url.searchParams.getAll('type').join() === 'planned'; data = { total: empty ? 0 : 12, by_type: [{ type: 'acute', count: 7 }, { type: 'construction', count: 3 }, { type: 'elevator', count: 2 }, { type: 'stop_change', count: 0 }, { type: 'planned', count: 0 }].map(entry => empty ? { ...entry, count: 0 } : entry), timeline: empty ? statsTimeline.map(bucket => ({ ...bucket, count: 0 })) : statsTimeline, top_lines: empty ? [] : [{ line: lines[0], count: 5 }, { line: lines[1], count: 3 }] }; meta = { from: statsTimeline[0].bucket_start, to: now, interval: 'day', timezone: 'Europe/Vienna' } }
  else if (url.pathname === '/v1/disruptions') { const operatorFilter = url.searchParams.get('operator'); data = operatorFilter === 'oebb' ? [oebbNotice] : [...notices, ...shortNotices, ...incidentNotices.filter(d => d.status === 'active')]; meta = { pagination: { page: 1, per_page: 100, total_items: data.length, total_pages: 1 } } }
  else if (url.pathname.startsWith('/v1/disruptions/')) data = [...notices, ...shortNotices, oebbNotice, ...incidentNotices].find(d => d.id === url.pathname.split('/').at(-1))
  return { data, ...(meta ? { meta } : {}) }
}
