// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import tailwindcss from '@tailwindcss/vite';
import { sveltekit, type Config } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { mdsvex } from 'mdsvex';
import rehypeSlug from 'rehype-slug';
import { defineConfig, loadEnv } from 'vite';
import { CITIES, siteFor } from './src/lib/site/cities.ts';

// Herkunft der eigenen API – einzige erlaubte connect-src neben 'self'.
// Kein pauschal offenes connect-src, kein CDN, keine externen Map-Tiles/Fonts.
// Dieselbe Quelle wie $app/env/public (src/env.ts): .env-Dateien, wobei eine gesetzte
// Umgebungsvariable Vorrang hat. Sonst zeigt die App auf eine API aus .env,
// die die CSP blockiert.
const env = loadEnv(process.env.NODE_ENV === 'production' ? 'production' : 'development', process.cwd(), 'PUBLIC_');
// Adressform (src/lib/site/cities.ts): derselbe Schalter, den der Client über import.meta.env liest.
const cityPaths = loadEnv(process.env.NODE_ENV === 'production' ? 'production' : 'development', process.cwd(), 'VITE_').VITE_CITY_PATHS !== 'false';
// Frühere Adressen der Städte, nur nach dem Umzug als iframe-Quelle erlaubt.
const legacyOrigins = (cityPaths ? Object.values(CITIES).flatMap((city) => ('legacyOrigin' in city ? [city.legacyOrigin] : [])) : []) as CspSource[];
// SvelteKits CSP-Typen akzeptieren nur Host-/Schema-Quellen, keinen
// beliebigen String. Nach der Protokollprüfung ist die Origin eine gültige
// Host-Quelle (http(s)://host[:port]); der Cast hält genau das fest.
type CspSource = NonNullable<NonNullable<NonNullable<Config['csp']>['directives']>['connect-src']>[number];
let apiOrigin: CspSource | null = null;
try {
  const url = new URL(env.PUBLIC_API_BASE ?? '');
  // Andere Schemata (javascript:, data: …) hätten die Origin "null".
  if (url.protocol === 'https:' || url.protocol === 'http:') apiOrigin = url.origin as CspSource;
} catch {
  apiOrigin = null;
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    // SvelteKit-Konfiguration (bis SvelteKit 2 in svelte.config.js).
    sveltekit({
      compilerOptions: {
        runes: ({ filename }) => filename.split(/[/\\]/).includes('node_modules') ? undefined : true
      },
      // rehypeSlug: erzeugt IDs auf allen Überschriften in .svx-Seiten (bisher
      // keine — Datenschutz/Impressum haben eigene Textinhalte in mdsvex, ohne
      // Slug-Plugin bleiben Anker im Text wirkungslos).
      preprocess: [vitePreprocess(), mdsvex({ extensions: ['.svx', '.md'], rehypePlugins: [rehypeSlug] })],
      extensions: ['.svelte', '.svx', '.md'],
      adapter: adapter(),
      // Öffentliche Origin (ersetzt adapter-nodes ORIGIN-Umgebungsvariable,
      // die mit adapter-node 6 entfallen ist). Dieselbe wie SITE_ORIGIN in
      // den Sitemaps, hier aber als Punycode (wien.öffi.at), weil SvelteKit
      // eine bereits normalisierte Origin verlangt.
      paths: { origin: siteFor(cityPaths).originAscii },
      prerender: {
        handleHttpError: 'warn',
        handleMissingId: 'warn'
      },
      // adapter-node kann echte Response-Header pro Request setzen -> 'auto'
      // lässt SvelteKit selbst wählen (Hash-CSP für die weiterhin
      // vorgerenderten Seiten, Nonce-CSP für die dynamisch gerenderte
      // /stoerung/[id]-Route) und liefert beides als echten HTTP-Header statt
      // als <meta http-equiv> — frame-ancestors kann deshalb jetzt direkt hier
      // stehen.
      csp: {
        mode: 'auto',
        directives: {
          'default-src': ['self'],
          'script-src': ['self'],
          // Svelte-Style-Direktiven (style:color=...) erzeugen Inline-style-Attribute.
          'style-src': ['self', 'unsafe-inline'],
          // Gespiegelte WL/ÖBB-
          // "Skizze"-Grafiken aus sanitiertem Feed-HTML werden über die
          // API-Origin ausgeliefert (GET /v1/media/{file}), nicht 'self' —
          // sanitize.ts beschränkt img-Quellen bereits auf genau diese Origin.
          'img-src': apiOrigin ? ['self', 'data:', apiOrigin] : ['self', 'data:'],
          'font-src': ['self'],
          'connect-src': apiOrigin ? ['self', apiOrigin] : ['self'],
          // MapLibre GL JS lädt seinen Worker über eine lokal erzeugte blob:-URL.
          'worker-src': ['self', 'blob:'],
          'child-src': ['blob:'],
          // Live-Vorschau der eigenen Einbettungen im Konfigurator (/einbetten).
          // Ohne frame-src fiele die Regel auf child-src (nur blob:) zurück.
          // Nach dem Umzug zusätzlich die frühere Adresse je Stadt: von dort holt
          // die App einmalig die gespeicherten Daten (src/lib/site/handoverClient.ts).
          'frame-src': ['self', ...legacyOrigins],
          'object-src': ['none'],
          'base-uri': ['self'],
          'form-action': ['self'],
          'frame-ancestors': ['none'],
        }
      }
    })
  ],
  // maplibre-gl v6 resolves its web worker via `new URL(..., import.meta.url)`
  // relative to its own dist folder — Vite's dependency pre-bundling rewrites
  // that import.meta.url and breaks the worker lookup (404 on
  // maplibre-gl-worker.mjs, map silently never finishes loading). Excluding
  // it from pre-bundling serves the package's real ESM files unmodified, so
  // the worker URL resolves correctly.
  optimizeDeps: { exclude: ['maplibre-gl'] },
  build: {
    // The one chunk over the 500kB default (~980kB) is maplibre-gl itself —
    // verified via `pnpm run build` output: it's already its own isolated
    // chunk, pulled in only by /karte's DisruptionMap.svelte, not part of
    // any shared/eagerly-loaded bundle. Raising the limit here silences
    // noise for an already-correctly-isolated, inherently large third-party
    // library instead of artificially splitting a single lazy-loaded
    // dependency.
    chunkSizeWarningLimit: 1100,
  },
});
