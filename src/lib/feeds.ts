// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { paths } from './api/schema.d.ts'

export type FeedFormat = 'rss' | 'atom'

// Typed against the generated contract: removing or renaming a feed endpoint
// in openapi.json breaks the type check instead of leaving a dead link.
const FEED_PATHS = {
  rss: '/v1/feeds/disruptions.rss',
  atom: '/v1/feeds/disruptions.atom',
} as const satisfies Record<FeedFormat, keyof paths>

export const FEED_MIME: Record<FeedFormat, string> = {
  rss: 'application/rss+xml',
  atom: 'application/atom+xml',
}

/** Public backend feed URL (oeffi-api ADR-0036). The frontend never builds feeds itself. */
export function feedUrl(format: FeedFormat, base: string): string {
  return new URL(FEED_PATHS[format], base).href
}
