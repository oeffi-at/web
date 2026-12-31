// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption } from '#lib/types/index.js'

export interface CategoryLabel {
  text: string
  /** Language of `text`, for the element's `lang` attribute. */
  lang: 'de' | 'en'
}

/**
 * Visible operator category. In the English UI the curated `title_en` from
 * the API (oeffi-api ADR-0039); without one, and in the German UI, the German
 * source title. No frontend translation of backend data. SEO/JSON-LD keep
 * reading `category.title` directly.
 */
export function categoryLabel(
  category: Pick<Disruption['category'], 'title' | 'title_en'>,
  locale: string,
): CategoryLabel {
  const english = category.title_en?.trim()
  return locale === 'en' && english ? { text: english, lang: 'en' } : { text: category.title, lang: 'de' }
}
