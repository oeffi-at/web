// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { DEFAULT_CITY, type CityKey } from './site/cities.ts'
import { canonicalUrl, cityPath } from './site/paths.ts'

/** Keep context to a public incident identifier and its canonical URL. */
export function reportContext(id: string | null, city: CityKey = DEFAULT_CITY): { id: string | null; url: string } {
  const safeId = id && /^[a-zA-Z0-9_-]{1,200}$/.test(id) ? id : null
  return { id: safeId, url: canonicalUrl(cityPath(city, safeId ? `/stoerung/${encodeURIComponent(safeId)}` : '/')) }
}

/** Contact address in two parts, so it never appears assembled in the HTML. */
export interface Contact { user: string; domain: string }

/**
 * Contact of the operator (OPERATOR_EMAIL, src/lib/server/operator.ts), loaded
 * in the browser only. `null` if unavailable; callers then link to the imprint.
 */
export async function loadContact(fetchFn: typeof fetch = fetch): Promise<Contact | null> {
  try {
    const response = await fetchFn('/kontakt.json')
    return response.ok ? ((await response.json()) as Contact) : null
  } catch {
    return null
  }
}

/**
 * Address for a mailto: link, with the domain in its ASCII (Punycode) form.
 * Mail apps otherwise MIME-encode the umlaut domain into an invalid
 * recipient ("webmaster@=?UTF-8?B?w7ZmZmk=?=.at"). Display text can keep
 * the readable form.
 */
export function mailAddress(user: string, domain: string): string {
  return `${user}@${new URL(`http://${domain}`).hostname}`
}

export function reportEmail(contact: Contact, subject: string, body: string): string {
  return `mailto:${mailAddress(contact.user, contact.domain)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
