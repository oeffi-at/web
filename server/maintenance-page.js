// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { STATUS_PAGE_URL } from './status-page.js'

/** @param {string} value */
function escapeHtml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Standalone HTML: funktioniert ohne JavaScript und ohne API. @param {string} [customMessage] */
export function maintenanceHtml(customMessage) {
  const message = customMessage?.trim()
    || 'Wir arbeiten gerade an öffi.at. Währenddessen macht unsere Website eine kurze Pause. Bitte versuche es später noch einmal.'
  return `<!doctype html>
<html lang="de-AT">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Kurzer Halt für Wartungsarbeiten. – öffi.at</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="/error.css" />
  </head>
  <body class="error-document">
    <header><a href="/">öffi.at</a></header>
    <main>
      <section class="oeffi-error" aria-labelledby="error-heading">
        <div class="oeffi-error-card">
          <p class="oeffi-error-code">Wartungsarbeiten</p>
          <svg class="oeffi-error-route" viewBox="0 0 320 64" fill="none" aria-hidden="true">
  <path d="M24 32H118M202 32H296" stroke="currentColor" stroke-width="6" stroke-linecap="round" />
  <path d="M130 32H190" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 9" opacity=".35" />
  <circle cx="24" cy="32" r="9" fill="var(--error-card)" stroke="currentColor" stroke-width="5" />
  <circle cx="296" cy="32" r="9" fill="var(--error-card)" stroke="currentColor" stroke-width="5" />
  <rect x="140" y="12" width="40" height="40" rx="12" fill="var(--error-card)" stroke="currentColor" stroke-width="3" />
  <path d="M160 22V33M160 41V42" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
</svg>
          <h1 id="error-heading">Kurzer Halt für Wartungsarbeiten.</h1>
          <p class="oeffi-error-description">${escapeHtml(message)}</p>
          <div class="oeffi-error-actions">
            <a class="oeffi-error-primary" href="">Erneut versuchen</a>
          </div>
          <a class="oeffi-error-status" href="${STATUS_PAGE_URL}">Systemstatus ansehen</a>
        </div>
      </section>
    </main>
  </body>
</html>
`
}
