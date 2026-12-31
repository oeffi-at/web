// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption, DisruptionTranslation, TranslationProvenance } from '#lib/types/index.js'

/**
 * Anzeige-Sprache einer Störung (oeffi-api ADR-0034).
 *
 * Das deutsche Original (`title`, `description`, `description_html`) ist und
 * bleibt die kanonische Quelle — SEO, JSON-LD, Sitemap, Related-Matching und
 * alles andere lesen weiter `d.*`. Die Übersetzung ist reine Darstellung:
 * diese Funktion mutiert `d` nie, sondern liefert eine kleine View-Struktur
 * für die sichtbare UI.
 *
 * Der aktuelle Stand ist atomar: Titel, Text und HTML stammen immer aus
 * derselben Quelle. Ist die englische Fassung nicht vollständig verwendbar,
 * wird die komplette Meldung deutsch gezeigt — nie ein englischer Titel über
 * einem deutschen Text. Das Backend garantiert das schon; hier wird es
 * trotzdem defensiv geprüft, damit ein kaputtes Objekt weder eine gemischte
 * Meldung noch einen Render-Fehler erzeugt.
 */

export type TranslationState = 'original' | 'translated' | 'unavailable' | 'withdrawn'
export type DisplayLanguage = 'de' | 'en'

export interface LocalizedDisruption {
  title: string
  description: string
  descriptionHtml: string
  lang: DisplayLanguage
  /**
   * original: deutsches Original ist die gewünschte Darstellung (deutsche UI
   *   oder „Deutsches Original anzeigen" gewählt).
   * translated: englische Übersetzung wird angezeigt.
   * unavailable / withdrawn: englische UI, aber deutsches Original als Fallback.
   */
  state: TranslationState
  /** Nur gesetzt, wenn tatsächlich übersetzter Text angezeigt wird. */
  provenance: TranslationProvenance | null
  /** Auch der Titel ist übersetzt — bei Aufzügen nie (Stationsname). Flächen,
      die nur den Titel zeigen, dürfen ohne ihn keinen KI-Badge tragen. */
  titleTranslated: boolean
  /** Eine verwendbare Übersetzung existiert — Umschalter zurück auf Englisch. */
  canShowTranslation: boolean
}

type Localizable = Pick<Disruption, 'kind' | 'title' | 'description' | 'description_html'> &
  Partial<Pick<Disruption, 'translations' | 'translation_availability' | 'kind_meta'>>

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

// Erlaubte Werte laut generiertem Vertrag (OpenAPI → schema.d.ts). `satisfies`
// hält die Listen mit den generierten Typen synchron: ein Wert, den der Vertrag
// nicht (mehr) kennt, schlägt beim `pnpm check` fehl.
const METHODS = ['machine_translation'] as const satisfies readonly TranslationProvenance['method'][]
const PROVIDERS = ['azure-ai-translator'] as const satisfies readonly TranslationProvenance['provider'][]
const SOURCE_LANGUAGES = ['de'] as const satisfies readonly TranslationProvenance['source_language'][]
const REVIEW_STATUSES = ['machine', 'human_reviewed', 'human_edited'] as const satisfies readonly TranslationProvenance['review_status'][]
const QUALITY_STATUSES = ['active', 'flagged'] as const satisfies readonly TranslationProvenance['quality_status'][]

function oneOf(values: readonly string[], value: unknown): boolean {
  return typeof value === 'string' && values.includes(value)
}

/**
 * Vollständiger Guard für die Herkunftsangabe: jedes Feld vorhanden und mit
 * einem Wert, den der Vertrag kennt. Unbekannte Provider oder Status, fehlende
 * Felder oder ein ungültiger Zeitstempel machen die Übersetzung unbrauchbar —
 * dann wird das deutsche Original angezeigt, statt eine Kennzeichnung zu
 * raten oder `undefined` ins Meldeformular zu schreiben.
 */
export function validProvenance(value: unknown): value is TranslationProvenance {
  if (!value || typeof value !== 'object') return false
  const p = value as Record<string, unknown>
  return (
    oneOf(METHODS, p.method) &&
    oneOf(PROVIDERS, p.provider) &&
    oneOf(SOURCE_LANGUAGES, p.source_language) &&
    oneOf(REVIEW_STATUSES, p.review_status) &&
    oneOf(QUALITY_STATUSES, p.quality_status) &&
    nonEmpty(p.generated_at) &&
    !Number.isNaN(Date.parse(p.generated_at))
  )
}

/**
 * Die englische Fassung der aktuellen Meldung — nur, wenn das Backend sie als
 * `available` ausweist UND sie vollständig ist. `withdrawn` gewinnt immer,
 * auch wenn wider Erwarten doch ein `translations.en` mitkäme.
 */
export function usableTranslation(d: Localizable): DisruptionTranslation | null {
  if (d.translation_availability?.en !== 'available') return null
  const en = d.translations?.en as Partial<DisruptionTranslation> | undefined
  if (!en || typeof en !== 'object') return null
  // Bei Aufzügen ist `en.title` nur der unveränderte deutsche Titel und wird
  // ohnehin nicht verwendet.
  if (d.kind !== 'elevator' && !nonEmpty(en.title)) return null
  if (typeof en.description !== 'string' || typeof en.description_html !== 'string') return null
  // Ein leerer englischer Body zu einem nicht-leeren deutschen wäre eine
  // halbe Meldung.
  if (en.description.trim() === '' && d.description.trim() !== '') return null
  if (!validProvenance(en.provenance)) return null
  return en as DisruptionTranslation
}

/**
 * Aufzugsmeldungen: der Titel ist in der Regel nur der Stationsname und geht
 * nie an den Übersetzer — `en.title` ist der deutsche Titel unverändert, nur
 * der Body ist übersetzt (ADR-0034 §10). Den Body zeigt ElevatorBody.svelte
 * aber nur als Ort-Fallback, wenn `kind_meta.location` fehlt; der Rest
 * (Status, Grund, Ort, Richtung) sind unübersetzte Providerdaten. Ist der
 * Body nicht sichtbar, gibt es keinen sichtbaren übersetzten Text — dann
 * bleibt die Meldung deutsch, statt eine KI-Kennzeichnung ohne KI-Text zu
 * zeigen. Dieselbe Regel nutzt ElevatorBody für die Anzeige.
 */
export function elevatorBodyShown(d: Pick<Disruption, 'description'> & Partial<Pick<Disruption, 'kind_meta'>>): boolean {
  // Wie in ElevatorBody: `meta?.location ?? description` — nur ein fehlender
  // Ort (null/undefined) lässt den Body als Ort nachrücken.
  return d.kind_meta?.location == null && d.description.trim() !== ''
}

function translatable(d: Localizable): boolean {
  return d.kind !== 'elevator' || elevatorBodyShown(d)
}

function original(d: Localizable, state: TranslationState, canShowTranslation: boolean): LocalizedDisruption {
  return {
    title: d.title,
    description: d.description,
    descriptionHtml: d.description_html,
    lang: 'de',
    state,
    provenance: null,
    titleTranslated: false,
    canShowTranslation,
  }
}

export function localizeDisruption(
  d: Localizable,
  locale: string,
  options: { showOriginal?: boolean } = {},
): LocalizedDisruption {
  if (locale !== 'en') return original(d, 'original', false)
  if (d.translation_availability?.en === 'withdrawn') return original(d, 'withdrawn', false)

  const en = translatable(d) ? usableTranslation(d) : null
  if (!en) return original(d, 'unavailable', false)
  if (options.showOriginal) return original(d, 'original', true)

  const titleTranslated = d.kind !== 'elevator'
  return {
    // Aufzug: immer der deutsche Stationsname, auch falls `en.title` wider
    // Erwarten abweicht.
    title: titleTranslated ? en.title : d.title,
    description: en.description,
    descriptionHtml: en.description_html,
    lang: 'en',
    state: 'translated',
    provenance: en.provenance,
    titleTranslated,
    canShowTranslation: true,
  }
}

/** Kurzlabel für den AI-Badge — i18n-Schlüssel je Review-Status. */
export function translationBadgeKey(provenance: Pick<TranslationProvenance, 'review_status'>): string {
  switch (provenance.review_status) {
    case 'human_reviewed':
      return 'translation.badgeReviewed'
    case 'human_edited':
      return 'translation.badgeEdited'
    default:
      return 'translation.badgeMachine'
  }
}

/** Ausführlicher Herkunftstext für die Detailseite — i18n-Schlüssel je Review-Status. */
export function translationNoticeKey(provenance: Pick<TranslationProvenance, 'review_status'>): string {
  switch (provenance.review_status) {
    case 'human_reviewed':
      return 'translation.noticeReviewed'
    case 'human_edited':
      return 'translation.noticeEdited'
    default:
      return 'translation.noticeMachine'
  }
}
