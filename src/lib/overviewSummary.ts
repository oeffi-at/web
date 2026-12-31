// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { components } from '#lib/api/schema.d.ts'
import type { Disruption } from '#lib/types/index.js'

type DisruptionSummary = components['schemas']['DisruptionSummary']

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function plainTextHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

/**
 * Macht aus der schlanken Form wieder eine `Disruption`, damit Startseite,
 * Filter und Gruppierung unverändert bleiben. Die in der schlanken Form
 * fehlenden Felder liest die Startseite nicht (Feldliste in oeffi-api
 * `src/api/v1/disruption-summary.ts`); sie bekommen hier neutrale Werte.
 * Das HTML entsteht aus dem Klartext, falls eine Ansicht es doch liest.
 */
export function summaryToDisruption(summary: DisruptionSummary): Disruption {
  const en = summary.translations.en
  return {
    ...summary,
    operator: { id: 0, slug: summary.provider, name: summary.provider },
    source_url: null,
    resume_time: null,
    confirmation_count: 0,
    description_html: plainTextHtml(summary.description),
    translations: en ? { en: { ...en, description_html: plainTextHtml(en.description) } } : {},
    incident: summary.incident ? { ...summary.incident, disruptions: [] } : null,
  }
}
