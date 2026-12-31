// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption, DisruptionDetail, TranslationProvenance } from '#lib/types/index.js'
import { validProvenance, type LocalizedDisruption } from './disruptionLocalization.ts'

/**
 * Baut die anzuzeigende Meldungskette einer Störung — und räumt dabei zwei
 * Quellen von Dopplungen weg, die sonst jede Detailseite aufblähen.
 *
 * (1) `description` ist der AKTUELLE Text, nicht der ursprüngliche. oeffi-api
 *     überschreibt die Spalte bei jeder Änderung und legt parallel eine neue
 *     `disruption_versions`-Zeile an (disruptions-repository.ts), und
 *     `updates[]` sind genau die Versionen 2..n (disruptions-read-repository.ts,
 *     `version_no > 1`). Der letzte Update-Eintrag trägt damit immer exakt
 *     `description`. Version 1 — der echte Ursprungstext — verlässt die API
 *     nie. Deshalb bilden bei vorhandenen Updates ausschließlich diese die
 *     Kette: `description` zusätzlich voranzustellen zeigte denselben Text ein
 *     zweites Mal unter einem Label ("Ursprüngliche Meldung"), das die Daten
 *     gar nicht hergeben. Ohne Updates ist `description` der einzige Eintrag —
 *     dann ist er tatsächlich zugleich Ursprung und aktueller Stand.
 *
 * (2) Der Wiener-Linien-Feed schreibt für eine laufende Störung im
 *     ~5-Minuten-Takt eine neue Version, auch wenn sich am Text nichts ändert.
 *     Die Dedup in oeffi-api (domain/updates-dedup.ts) greift nur innerhalb
 *     von 60 Sekunden, die 5-Minuten-Wiederholungen fallen also komplett durch
 *     (real beobachtet: 24 identische Einträge an einer Baustellenmeldung).
 *     Zusammengefasst wird deshalb hier — aber NUR direkt aufeinanderfolgend:
 *     an der Störung "71 Fahrtbehinderung" wechselte der Text kurzzeitig auf
 *     "Schadhafter Zug" und danach wieder zurück auf "Verkehrsunfall". Das
 *     Wiederauftauchen ist eine echte Änderung und muss sichtbar bleiben, eine
 *     globale Entdopplung würde sie verschlucken.
 *
 * Es überlebt jeweils der erste Eintrag einer Serie (mit seinem Zeitstempel);
 * `repeatedUntil` hält fest, bis wann er unverändert wiederholt wurde, damit
 * die Information nicht verloren geht.
 */

export interface DisruptionEntry {
  timestamp: string | null
  description: string
  description_html: string | null
  /** Zeitstempel der letzten unveränderten Wiederholung — null, wenn die Meldung nicht wiederholt wurde. */
  repeatedUntil: string | null
  /** Sprache von `description`/`description_html` dieses Eintrags. */
  lang: 'de' | 'en'
  /** Englische Ansicht gewünscht, für diesen Eintrag gibt es aber nur das
      deutsche Original (älter als die Übersetzungsfunktion, oeffi-api
      ADR-0034 „nur neue Daten"). */
  originalOnly: boolean
  provenance: TranslationProvenance | null
}

type DisruptionWithUpdates = Disruption & Partial<Pick<DisruptionDetail, 'updates'>>

interface RawEntry {
  timestamp: string | null
  /** Deutsches Original — maßgeblich für die Dedup. */
  description: string
  translation: { description: string; provenance: TranslationProvenance } | null
  isCurrent: boolean
}

/** Reine Formatierungsunterschiede (Zeilenumbrüche, doppelte Leerzeichen,
    Rand-Whitespace) sind keine inhaltliche Änderung. */
function normalize(description: string): string {
  return description.replace(/\s+/gu, ' ').trim()
}

function updateTranslation(u: { translations?: { en?: unknown } }): RawEntry['translation'] {
  const en = u.translations?.en as { description?: unknown; provenance?: unknown } | undefined
  if (!en || typeof en.description !== 'string' || en.description.trim() === '') return null
  if (!validProvenance(en.provenance)) return null
  return { description: en.description, provenance: en.provenance }
}

/**
 * `current` (optional) ist die lokalisierte Ansicht der aktuellen Meldung
 * (disruptionLocalization.ts). Ohne sie bleibt alles deutsch wie bisher.
 *
 * Die Dedup läuft bewusst über den DEUTSCHEN Text, nicht über den
 * angezeigten: eine Serie identischer deutscher Einträge, von denen nur die
 * neueren übersetzt sind (ADR-0034 „nur neue Daten"), ist inhaltlich eine
 * einzige Meldung — über den Anzeigetext würde sie in eine deutsche und eine
 * englische Hälfte zerfallen. Weil alle Einträge einer Serie denselben
 * deutschen Text tragen, ist die Übersetzung irgendeines Serienmitglieds eine
 * gültige Übersetzung des überlebenden Eintrags.
 *
 * Englisch wird der Verlauf nur, wenn auch die aktuelle Meldung englisch
 * angezeigt wird (`current.state === 'translated'`) — bei „Deutsches Original
 * anzeigen" oder einem deutschen Fallback bleibt der ganze Verlauf deutsch.
 * Der Eintrag, der die aktuelle Meldung enthält, übernimmt immer exakt Text
 * und HTML von `current`, damit er nie vom Kopfbereich abweicht.
 */
export function buildDisruptionEntries(d: DisruptionWithUpdates, current?: LocalizedDisruption): DisruptionEntry[] {
  const updates = d.updates ?? []
  const wantEnglish = current?.state === 'translated'

  const raw: RawEntry[] =
    updates.length > 0
      ? updates.map((u, i) => ({
          timestamp: u.timestamp,
          description: u.description,
          translation: updateTranslation(u),
          isCurrent: i === updates.length - 1,
        }))
      : [{ timestamp: d.start_time, description: d.description, translation: null, isCurrent: true }]

  // Serien direkt aufeinanderfolgender, (normalisiert) identischer Einträge.
  const runs: RawEntry[][] = []
  let previousKey: string | null = null
  for (const entry of raw) {
    const key = normalize(entry.description)
    if (runs.length > 0 && key === previousKey) runs[runs.length - 1].push(entry)
    else runs.push([entry])
    previousKey = key
  }

  return runs.map((run) => {
    const first = run[0]
    const last = run[run.length - 1]
    // Eine "Wiederholung" ohne späteren Zeitpunkt ist keine Zusatzinfo.
    const repeatedUntil = run.length > 1 && last.timestamp && last.timestamp !== first.timestamp ? last.timestamp : null
    // `description_html` gehört zum aktuellen Stand, also zum LETZTEN Eintrag
    // — die Update-Historie führt selbst keine HTML-Fassung. Fällt er in eine
    // Serie, wandert seine HTML-Fassung an den überlebenden Eintrag mit.
    const containsCurrent = run.some((e) => e.isCurrent)
    const base = { timestamp: first.timestamp, repeatedUntil }

    if (containsCurrent && current) {
      return {
        ...base,
        description: current.description,
        description_html: current.descriptionHtml ?? null,
        lang: current.lang,
        originalOnly: false,
        provenance: current.provenance,
      }
    }

    if (wantEnglish) {
      const translated = [...run].reverse().find((e) => e.translation)?.translation
      if (translated) {
        return {
          ...base,
          description: translated.description,
          description_html: null,
          lang: 'en' as const,
          originalOnly: false,
          provenance: translated.provenance,
        }
      }
    }

    return {
      ...base,
      description: first.description,
      description_html: containsCurrent ? (d.description_html ?? null) : null,
      lang: 'de' as const,
      originalOnly: wantEnglish,
      provenance: null,
    }
  })
}

/**
 * Wurde der Meldungstext seit dem ersten Auftreten tatsächlich geändert?
 * Maßgeblich ist `description_changed_at` (oeffi-api), nicht `last_changed_at`:
 * Letzteres wandert auch bei einer reinen Zeitangaben-Aktualisierung (Ende /
 * Wiederaufnahme sind Teil des Content-Hashs, der Wiener-Linien-Feed
 * schreibt sie im ~5-Minuten-Takt neu) und würde ein "Update" melden, obwohl
 * der Text derselbe ist. `null` bzw. fehlend = Text unverändert.
 */
export function hasTextUpdate<T extends Pick<Disruption, 'description_changed_at'>>(
  d: T,
): d is T & { description_changed_at: string } {
  return d.description_changed_at != null
}

/**
 * Harte Obergrenze für gerenderte Verlaufseinträge (DisruptionHistory.svelte)
 * — unabhängig davon, wie viele eine Störung tatsächlich angesammelt hat.
 * Live beobachtet: eine einzelne Störung mit 6555 Update-Einträgen (siehe
 * oeffi-api ADR-0028, "Kill Group") — die eigentliche Ursache wird dort
 * behoben, aber eine Detailseite darf auch bei einer künftigen,
 * unbekannten Feed-Pathologie nie wieder versuchen, eine unbegrenzte Menge
 * zu rendern. Zeigt die neuesten Einträge (das Ende des chronologisch
 * aufsteigend sortierten Arrays), nicht die ältesten — die sind für
 * Leser:innen relevanter.
 */
export function truncateHistory<T>(
  history: T[],
  max: number,
): { shown: T[]; hiddenCount: number } {
  const shown = history.slice(-max)
  return { shown, hiddenCount: history.length - shown.length }
}
