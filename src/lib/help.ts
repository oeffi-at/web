// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Aufbau der Hilfe: eine Übersicht (/hilfe) mit Suche und Kategorien, je
 * Thema eine eigene Seite (/hilfe/<id>). Die IDs sind die früheren Anker
 * der einseitigen Hilfe — alte Links (/hilfe#streckenvarianten) leitet die
 * Übersicht auf /hilfe/streckenvarianten um (legacyHelpPath).
 *
 * Ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei direkt lädt.
 */

export const HELP_CATEGORIES = ['unterwegs', 'meldungen', 'daten', 'einbetten', 'kontakt'] as const
export type HelpCategory = (typeof HELP_CATEGORIES)[number]

export interface HelpArticle {
  id: string
  /** Schlüssel unter `support.` für Titel und Kurzbeschreibung. */
  titleKey: string
  summaryKey: string
  category: HelpCategory
}

export const HELP_ARTICLES: readonly HelpArticle[] = [
  { id: 'abfahrten', titleKey: 'departuresTitle', summaryKey: 'departuresSummary', category: 'unterwegs' },
  { id: 'in-der-naehe', titleKey: 'nearbyTitle', summaryKey: 'nearbySummary', category: 'unterwegs' },
  { id: 'homescreen', titleKey: 'homescreenTitle', summaryKey: 'homescreenSummary', category: 'unterwegs' },
  { id: 'meine-linien', titleKey: 'myLinesTitle', summaryKey: 'myLinesSummary', category: 'unterwegs' },
  { id: 'stoerungen', titleKey: 'noticesTitle', summaryKey: 'noticesSummary', category: 'meldungen' },
  { id: 'streckenvarianten', titleKey: 'variantsTitle', summaryKey: 'variantsSummary', category: 'meldungen' },
  { id: 'verkehrsdaten', titleKey: 'trafficTitle', summaryKey: 'trafficSummary', category: 'meldungen' },
  { id: 'datenherkunft', titleKey: 'sourcesTitle', summaryKey: 'sourcesSummary', category: 'daten' },
  { id: 'andere-staedte', titleKey: 'citiesTitle', summaryKey: 'citiesSummary', category: 'daten' },
  { id: 'uebersetzungen', titleKey: 'translationsTitle', summaryKey: 'translationsSummary', category: 'daten' },
  { id: 'statistik-hinweise', titleKey: 'statsNotesTitle', summaryKey: 'statsNotesSummary', category: 'daten' },
  { id: 'google', titleKey: 'googleTitle', summaryKey: 'googleSummary', category: 'daten' },
  { id: 'einbetten', titleKey: 'embedTitle', summaryKey: 'embedSummary', category: 'einbetten' },
  { id: 'faq', titleKey: 'faqTitle', summaryKey: 'faqSummary', category: 'kontakt' },
  { id: 'glossar', titleKey: 'glossaryTitle', summaryKey: 'glossarySummary', category: 'kontakt' },
  { id: 'problem-melden', titleKey: 'reportTitle', summaryKey: 'reportSummary', category: 'kontakt' },
]

/** Listen, aus denen die Themen ihre Inhalte bauen (HelpArticleBody.svelte) — und die Suche ihren Text. */
export const DEPARTURE_FAQ = ['Minutes', 'Refresh', 'BarrierFree', 'Air', 'None'] as const
export const EMBED_FAQ = ['What', 'Cost', 'Size', 'Mix', 'Theme', 'Refresh', 'Privacy'] as const
export const SOURCES = ['WlRealtime', 'WlNotices', 'Network', 'Oebb', 'Weather', 'Map'] as const
export const FAQ = ['Official', 'Different', 'Oebb', 'Ended', 'Location'] as const
/** Anleitungen je Browser (homescreen), in der Reihenfolge der Verbreitung in Österreich. */
export const HOMESCREEN_BROWSERS = ['Ios', 'Chrome', 'Samsung', 'Firefox', 'Edge'] as const
export const GOOGLE_STEPS = ['googleStep1', 'googleStep2', 'googleStep3'] as const
export const GLOSSARY = ['Bim', 'Steig', 'StopNotice', 'Gleis', 'Rbl', 'Realtime', 'Short', 'Replacement', 'Detour', 'Interval', 'LowFloor', 'Ogd'] as const
/** Wie NOTICE_GROUP_ORDER (noticeGroups.ts, dort mit Svelte-Icons und hier nicht ladbar). */
const NOTICE_TYPES = ['acute', 'construction', 'elevator', 'stop_change', 'planned'] as const

/** Schlüssel unter `support.` mit dem Text eines Themas — damit die Suche auch Inhalte findet, nicht nur Titel. */
export function helpSearchKeys(id: string): string[] {
  switch (id) {
    case 'verkehrsdaten': return ['trafficBody', 'trafficDelay', 'feedsHelp', 'embedHelp']
    case 'datenherkunft': return ['sourcesIntro', ...SOURCES.flatMap((s) => [`source${s}`, `source${s}Text`]), 'sourcesChain', 'sourcesFreshness']
    case 'abfahrten': return DEPARTURE_FAQ.flatMap((f) => [`departures${f}Q`, `departures${f}A`])
    case 'stoerungen': return ['noticesBody', ...NOTICE_TYPES, 'statusBody']
    case 'streckenvarianten': return ['variantsBody', 'variantsDetails']
    case 'uebersetzungen': return ['translationsBody', 'translationsDetails']
    case 'statistik-hinweise': return ['statsNotesFanoutHead', 'statsNotesFanoutBody', 'statsNotesJuneHead', 'statsNotesJuneBody']
    case 'in-der-naehe': return ['nearbyBody', 'nearbyDetails']
    case 'einbetten': return EMBED_FAQ.flatMap((f) => [`embed${f}Q`, `embed${f}A`])
    case 'faq': return FAQ.flatMap((f) => [`faq${f}Q`, `faq${f}A`])
    case 'glossar': return GLOSSARY.flatMap((g) => [`term${g}`, `term${g}Text`])
    case 'andere-staedte': return ['citiesOpen', 'citiesVienna', 'citiesOthers', 'citiesFuture']
    case 'meine-linien': return ['myLinesBody', 'myLinesStorage', 'myLinesTransfer']
    case 'google': return ['googleBody', ...GOOGLE_STEPS, 'googleNote']
    case 'homescreen': return ['homescreenIntro', ...HOMESCREEN_BROWSERS.flatMap((b) => [`homescreen${b}Title`, `homescreen${b}Text`]), 'homescreenStorage', 'homescreenRemoveTitle', 'homescreenRemoveText', 'homescreenMoved', 'homescreenNote']
    default: return []
  }
}

export function helpArticle(id: string): HelpArticle | undefined {
  return HELP_ARTICLES.find((article) => article.id === id)
}

export function helpPath(id: string): `/hilfe/${string}` {
  return `/hilfe/${id}`
}

/** Ziel eines alten Ankers der einseitigen Hilfe (`#streckenvarianten`); `null` = kein Thema. */
export function legacyHelpPath(hash: string, search = ''): string | null {
  let id: string
  try {
    id = decodeURIComponent(hash.replace(/^#/, ''))
  } catch {
    return null // kaputter Anker wie `#%`: kein Thema, keine Ausnahme
  }
  return helpArticle(id) ? helpPath(id) + search : null
}

/** Weitere Themen derselben Kategorie, für „Verwandte Themen" unter einem Artikel. */
export function relatedArticles(id: string): HelpArticle[] {
  const article = helpArticle(id)
  return article ? HELP_ARTICLES.filter((a) => a.category === article.category && a.id !== id) : []
}

/**
 * Suche in der Übersicht: alle Wörter müssen in Titel oder Beschreibung
 * vorkommen — ohne Groß/klein und Akzente, Umlaute auch umschrieben
 * („stoerung" findet „Störung", „storung" ebenso).
 */
export function matchesHelpQuery(query: string, ...texts: string[]): boolean {
  const normalize = (s: string) =>
    s
      .toLocaleLowerCase('de-AT')
      .replaceAll('ß', 'ss')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/([aou])e/g, '$1')
  const haystack = normalize(texts.join(' '))
  return normalize(query).split(/\s+/).filter(Boolean).every((word) => haystack.includes(word))
}
