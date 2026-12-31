// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Farbe der Browserleiste (`<meta name="theme-color">`) und der am
 * Homescreen abgelegten Seite. Entspricht der Kopfzeile (+layout.svelte:
 * `bg-surface-2/80` über `--background`, layout.css), damit Statusleiste und
 * Kopfzeile ineinander übergehen — nicht der Markenfarbe, die als volle
 * Fläche über der weißen Kopfzeile wie ein fremder Balken wirkte.
 *
 * Ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei direkt lädt.
 */

export const THEME_COLOR = { light: '#FDFEFE', dark: '#171B20' } as const

/**
 * MetaTags.svelte liefert beide Farben mit `media="(prefers-color-scheme: …)"`
 * aus — das stimmt ohne JavaScript und solange niemand umschaltet. Wählt
 * jemand den Modus selbst (mode-watcher), gilt die Wahl für beide Tags.
 * Kein Modus (`undefined`, vor dem Hydrieren): Tags bleiben wie ausgeliefert.
 */
type MetaLike = Pick<Element, 'getAttribute' | 'setAttribute'>

export function syncThemeColor(doc: { querySelectorAll(selector: string): ArrayLike<MetaLike> }, mode: 'light' | 'dark' | undefined): void {
  const tags = doc.querySelectorAll('meta[name="theme-color"]')
  for (let i = 0; i < tags.length; i++) {
    const media = tags[i].getAttribute('media') ?? ''
    const own = media.includes('dark') ? THEME_COLOR.dark : THEME_COLOR.light
    tags[i].setAttribute('content', mode ? THEME_COLOR[mode] : own)
  }
}
