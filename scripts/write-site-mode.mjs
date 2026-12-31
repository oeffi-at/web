// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Läuft nach `vite build`: hält die Adressform des Builds in build/site.json
// fest, damit server.js (läuft ohne src/) dieselbe Form kennt wie die App
// (Schalter VITE_CITY_PATHS, src/lib/site/cities.ts). Gleiche Quelle wie
// vite.config.ts: .env-Dateien, eine gesetzte Umgebungsvariable hat Vorrang.
import { writeFileSync } from 'node:fs'
import { loadEnv } from 'vite'

const mode = process.env.NODE_ENV === 'development' ? 'development' : 'production'
const cityPaths = loadEnv(mode, process.cwd(), 'VITE_').VITE_CITY_PATHS !== 'false'
writeFileSync(new URL('../build/site.json', import.meta.url), JSON.stringify({ cityPaths }) + '\n')
console.log(`build/site.json: Stadt im Pfad ${cityPaths ? 'an' : 'aus'}`)
