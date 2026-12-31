// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Öffentliche Statusseite (eigene App). Dieselbe Adresse
// steht in src/lib/statusPage.ts; hier dupliziert, weil der
// Produktionsserver ohne `src/` läuft (docs/DEPLOYMENT.md).
export const STATUS_PAGE_URL = 'https://status.xn--ffi-rna.at/'

/**
 * `/status` (mit oder ohne Schrägstrich am Ende) leitet auf die
 * Statusseite weiter.
 * @param {string} pathname
 */
export function isStatusPath(pathname) {
  return pathname === '/status' || pathname === '/status/'
}
