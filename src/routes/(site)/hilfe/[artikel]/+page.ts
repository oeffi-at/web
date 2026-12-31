// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { error } from '@sveltejs/kit'
import type { EntryGenerator, PageLoad } from './$types'
import { HELP_ARTICLES, helpArticle } from '#lib/help.js'

// Statisch wie die Übersicht: je Thema eine vorgerenderte Seite.
export const entries: EntryGenerator = () => HELP_ARTICLES.map((article) => ({ artikel: article.id }))

export const load: PageLoad = ({ params }) => {
  const article = helpArticle(params.artikel)
  if (!article) error(404, 'Not found')
  return { article }
}
