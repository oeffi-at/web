// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { defineEnvVars } from '@sveltejs/kit/env'

// Explizite Umgebungsvariablen (SvelteKit 3, ersetzt $env/static/public).
// Gelesen über `$app/env/public`.
export const variables = defineEnvVars({
  PUBLIC_API_BASE: {
    description: 'Basis-URL der oeffi-api (z. B. https://api.öffi.at), ohne /v1. Fließt zur Build-Zeit auch in die CSP (vite.config.ts).',
    public: true,
    // Zur Build-Zeit einbacken wie zuvor $env/static/public.
    static: true,
    // Fehlt die Variable oder ist sie keine URL, bricht der Build ab –
    // wie zuvor bei $env/static/public. Sonst entstünde ein Build, dessen
    // API-Aufrufe und CSP ins Leere zeigen.
    schema: (value) => {
      if (!value) throw new Error('PUBLIC_API_BASE fehlt')
      // Nur http(s): andere Schemata (javascript:, data: …) sind gültige
      // URLs, hätten aber die Origin "null" und landeten so in der CSP.
      const { protocol } = new URL(value)
      if (protocol !== 'https:' && protocol !== 'http:') throw new Error(`PUBLIC_API_BASE muss eine http(s)-URL sein, nicht ${protocol}`)
      return value
    },
  },
})
