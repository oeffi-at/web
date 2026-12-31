// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { initEmbedLocale } from '#lib/i18n/index.js'
import { isTimetableStyle, type EmbedOptions, type EmbedStyle } from './options'
import { startPoller, type PollOutcome } from './polling'

/**
 * Laufzeitumgebung einer eingebetteten Anzeige: Sprache aus der URL (ohne
 * sie zu speichern), Hell/Dunkel ohne mode-watcher (dessen gespeicherte
 * Wahl gilt für öffi.at selbst, nicht für fremde Seiten) und eine
 * Wiener Uhrzeit für den Anzeigenkopf.
 */
export class EmbedEnvironment {
  dark = $state(false)
  clock = $state('')

  #media: MediaQueryList | null = null
  #timer: ReturnType<typeof setInterval> | null = null

  readonly options: EmbedOptions
  readonly style: EmbedStyle

  constructor(options: EmbedOptions, style: EmbedStyle) {
    this.options = options
    this.style = style
  }

  /** Im onMount aufrufen; gibt die Aufräumfunktion zurück. */
  start(): () => void {
    initEmbedLocale(this.options.lang)

    this.#media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const { theme } = this.options
      // Der moderne Stil ist ein Bildschirm — „auto" heißt dort dunkel wie
      // am Bahnsteig, hell nur auf ausdrücklichen Wunsch (X-Wagen-Innenraum).
      // Bahnhof und Flughafen gibt es wie ihr Vorbild nur dunkel.
      this.dark =
        isTimetableStyle(this.style) ||
        theme === 'dark' ||
        (theme === 'auto' && (this.style === 'modern' || this.#media!.matches))
      document.documentElement.classList.toggle('dark', this.style === 'oeffi' && this.dark)
      document.documentElement.style.colorScheme = this.dark ? 'dark' : 'light'
    }
    applyTheme()
    this.#media.addEventListener('change', applyTheme)

    const tick = () => (this.clock = viennaClock())
    tick()
    this.#timer = setInterval(tick, 5_000)

    return () => {
      this.#media?.removeEventListener('change', applyTheme)
      if (this.#timer) clearInterval(this.#timer)
    }
  }
}

const CLOCK = new Intl.DateTimeFormat('de-AT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Vienna' })

export function viennaClock(now: Date = new Date()): string {
  return CLOCK.format(now)
}

/**
 * Pollt `load` im Intervall (mit Jitter), aber nur bei sichtbarem Tab — eine
 * verdeckte Anzeige auf einer fremden Seite soll keine Last erzeugen. Beim
 * Zurückkehren wird nachgeladen. Meldet `load` `{ rateLimited: true }`, wird
 * das Intervall exponentiell verlängert (siehe `startPoller`).
 */
export function pollWhileVisible(load: () => Promise<PollOutcome> | PollOutcome, intervalMs: number): () => void {
  return startPoller(load, intervalMs, {
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
    isHidden: () => document.hidden,
    onVisibilityChange: (fn) => {
      document.addEventListener('visibilitychange', fn)
      return () => document.removeEventListener('visibilitychange', fn)
    },
    random: Math.random,
  })
}
