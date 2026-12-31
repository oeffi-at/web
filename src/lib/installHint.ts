// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Dezenter Hinweis „öffi.at am Homescreen ablegen" (InstallHint.svelte).
 *
 * Bewusst zurückhaltend:
 * - nur am Handy (schmaler Bildschirm, Touch), nie in Einbettungen und nie,
 *   wenn die Seite bereits als Web-App vom Homescreen läuft;
 * - nicht beim ersten Seitenaufruf, sondern erst nach einem Seitenwechsel
 *   oder einer Weile auf der Seite (SHOW_AFTER_MS);
 * - nach dem Wegklicken DISMISS_DAYS Tage weg, nach dem Installieren für
 *   immer. Gespeichert wird nur diese eine Entscheidung
 *   (`oeffi:install-hint`, siehe Datenschutz → Lokale Speicherung) — keine
 *   Besuchszählung.
 *
 * Ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei direkt lädt.
 */

export const INSTALL_HINT_KEY = 'oeffi:install-hint'
export const DISMISS_DAYS = 90
export const SHOW_AFTER_MS = 25_000
/** Dieselbe Grenze wie `sm` (Tailwind): darunter gibt es die BottomNav. */
export const MOBILE_QUERY = '(max-width: 639px) and (pointer: coarse)'

const DAY_MS = 24 * 60 * 60 * 1000

/** Gespeicherte Entscheidung: bis wann ausgeblendet, oder `installed`. */
export type InstallHintState = { hiddenUntil: number } | { installed: true }

export function parseInstallHintState(raw: string | null): InstallHintState | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw)
    if (value && value.installed === true) return { installed: true }
    if (value && typeof value.hiddenUntil === 'number' && Number.isFinite(value.hiddenUntil)) return { hiddenUntil: value.hiddenUntil }
  } catch {
    // kaputter Wert: so behandeln, als wäre nichts gespeichert
  }
  return null
}

export function isHintSuppressed(state: InstallHintState | null, now: number): boolean {
  if (!state) return false
  if ('installed' in state) return true
  return now < state.hiddenUntil
}

export function dismissedState(now: number, days = DISMISS_DAYS): InstallHintState {
  return { hiddenUntil: now + days * DAY_MS }
}

/**
 * Wie die Seite am Homescreen landet:
 * - `prompt`: der Browser bietet `beforeinstallprompt` an (Chrome, Edge,
 *   Samsung Internet auf Android) — ein Knopf öffnet seinen eigenen Dialog;
 * - `ios`: iPhone/iPad, nur über Teilen → „Zum Home-Bildschirm" (alle
 *   Browser dort nutzen WebKit, keiner kennt `beforeinstallprompt`);
 * - `android`: Android ohne Angebot (z. B. Firefox) — über das Browsermenü;
 * - `null`: sonst nichts Verlässliches zu sagen, kein Hinweis.
 */
export type InstallPlatform = 'prompt' | 'ios' | 'android' | null

export function installPlatform(userAgent: string, maxTouchPoints: number, hasPrompt: boolean): InstallPlatform {
  if (hasPrompt) return 'prompt'
  // iPadOS meldet sich als „Macintosh", unterscheidet sich aber durch Touch.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(userAgent)) return 'android'
  return null
}

/** Läuft die Seite bereits als vom Homescreen gestartete Web-App? */
export function isStandalone(win: { matchMedia?: (q: string) => { matches: boolean }; navigator?: unknown }): boolean {
  try {
    if (win.matchMedia?.('(display-mode: standalone)').matches) return true
    if (win.matchMedia?.('(display-mode: fullscreen)').matches) return true
    if (win.matchMedia?.('(display-mode: minimal-ui)').matches) return true
  } catch {
    // ältere Browser ohne display-mode-Abfrage
  }
  // iOS Safari vor display-mode-Unterstützung
  return (win.navigator as { standalone?: boolean } | undefined)?.standalone === true
}

/** Seiten, auf denen der Hinweis nie erscheint. */
export function isHintExcludedPath(pathname: string): boolean {
  return pathname.startsWith('/embed/') || pathname.replace(/\/$/, '') === '/hilfe/homescreen'
}

export function readInstallHintState(storage: Pick<Storage, 'getItem'> | undefined): InstallHintState | null {
  try {
    return parseInstallHintState(storage?.getItem(INSTALL_HINT_KEY) ?? null)
  } catch {
    // localStorage kann im Privacy-Modus werfen
    return null
  }
}

export function writeInstallHintState(storage: Pick<Storage, 'setItem'> | undefined, state: InstallHintState): void {
  try {
    storage?.setItem(INSTALL_HINT_KEY, JSON.stringify(state))
  } catch {
    // ohne Speicher erscheint der Hinweis beim nächsten Besuch wieder — vertretbar
  }
}
