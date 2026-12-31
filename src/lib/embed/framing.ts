// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Framing-Ausnahme für die einbettbaren Anzeigen. SvelteKit setzt die CSP
 * aus vite.config.ts mit `frame-ancestors 'none'` für alle Routen;
 * hooks.server.ts öffnet genau diese Direktive für /embed/. Der zweite
 * Riegel, X-Frame-Options, wird in server.js für denselben Pfad
 * ausgelassen (dort dupliziert, weil server.js ohne src/ deployt wird).
 *
 * Wirkt nur bei dynamisch gerenderten Seiten — vorgerenderte bekämen die
 * CSP als <meta>, in dem frame-ancestors ignoriert wird. Deshalb sind die
 * Einbett-Routen nie vorgerendert (src/routes/embed/+layout.ts).
 */
export const EMBED_PATH_PREFIX = '/embed/'

export function isEmbedPath(pathname: string): boolean {
  return pathname.startsWith(EMBED_PATH_PREFIX)
}

/**
 * Vorschau des Konfigurators ohne gewählte Haltestelle (Platzhalterdaten).
 * Sie liegt unter /embed/, damit sie dieselbe Darstellung nutzt, ist aber
 * bewusst nicht einbettbar: nur /einbetten auf öffi.at selbst darf sie zeigen.
 */
export const EMBED_PREVIEW_PATH = '/embed/vorschau'

export function isEmbedPreviewPath(pathname: string): boolean {
  return pathname === EMBED_PREVIEW_PATH || pathname.startsWith(EMBED_PREVIEW_PATH + '/')
}

/** `self`: nur die eigene Origin darf einrahmen (Vorschau), sonst jede Seite. */
export function allowFraming(csp: string, scope: 'any' | 'self' = 'any'): string {
  return csp.replace(/frame-ancestors [^;]*/, scope === 'self' ? "frame-ancestors 'self'" : 'frame-ancestors *')
}

/** postMessage-Typ, mit dem eine Einbettung ihre Höhe meldet (siehe static/embed.js). */
export const EMBED_HEIGHT_MESSAGE = 'oeffi-embed:height'
