// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Öffentliche Statusseite (eigene App neben öffi.at und der API). Sie bleibt erreichbar, wenn öffi.at oder die API aktualisiert
 * oder gewartet werden. `/status` leitet dorthin weiter
 * (server.js); `server/status-page.js` hält dieselbe Adresse, weil der
 * Produktionsserver ohne `src/` läuft.
 */
export const STATUS_PAGE_URL = 'https://status.xn--ffi-rna.at/'
