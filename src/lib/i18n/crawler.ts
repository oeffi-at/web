// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Erkennt Suchmaschinen- und Vorschau-Crawler am User-Agent (Issue #88).
 *
 * Der Googlebot rendert JavaScript mit `navigator.language = en-US`. Ohne
 * diese Ausnahme schaltete initLocale() für ihn auf Englisch, und Google
 * indexierte unter den deutschen URLs englischen Seiteninhalt. Crawler
 * bekommen deshalb immer die kanonische Sprache de-AT; eine ausdrückliche
 * Sprachwahl von Menschen (localStorage) bleibt davon unberührt.
 */
// Bekannte Namen plus die übliche Kontakt-URL `+http(s)://` im User-Agent.
// Bewusst kein pauschales `bot`: Geräte wie „CUBOT“ stehen in normalen
// Android-User-Agents. Neue Einträge deshalb immer als vollständiger
// Crawler-Name, nie als kurzer Teilstring (Flag `i`). Kein `whatsapp`:
// Der In-App-Browser der WhatsApp-App trägt `WhatsApp/2.x` ebenso im UA
// wie der Link-Preview-Abruf — Menschen bekämen sonst fest de-AT.
const CRAWLER_PATTERN =
  /googlebot|google-inspectiontool|mediapartners-google|adsbot-google|bingbot|duckduckbot|yandexbot|baiduspider|applebot|slurp|chrome-lighthouse|facebookexternalhit|twitterbot|linkedinbot|slackbot|gptbot|oai-searchbot|claudebot|\+https?:\/\//i

export function isCrawler(userAgent: string | undefined | null): boolean {
  return typeof userAgent === 'string' && CRAWLER_PATTERN.test(userAgent)
}
