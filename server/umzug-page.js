// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Übergabe der im Browser gespeicherten Daten beim Umzug von wien.öffi.at
// nach öffi.at/wien (Plan „Mehrere Städte“, T16; docs/STAEDTE.md).
//
// Der Browser-Speicher hängt an der Adresse: was unter wien.öffi.at liegt,
// sieht öffi.at nicht. Diese Seite läuft unter der früheren Adresse, liest
// dort die gespeicherten Einträge und gibt sie an öffi.at weiter:
//
// - als unsichtbarer iframe von öffi.at geladen: per postMessage, ausschließlich
//   an die Hauptadresse. Bestätigt öffi.at die Übernahme, löscht die Seite die
//   Einträge unter der früheren Adresse (sie sind umgezogen, nicht kopiert).
// - direkt aufgerufen: ein Link, der die Einträge im Fragment mitnimmt
//   (Rückfall für Browser, in denen der iframe nichts lesen darf).
//
// Eigenständiges Server-HTML wie die Wartungsseite: ohne App-Bundle und ohne
// API. Der Empfänger steht in src/lib/site/handover.ts; test/handover.test.js
// vergleicht die Schlüssellisten beider Seiten.
import { createHash } from 'node:crypto'
import { MAIN_HOST } from './site.js'

export const HANDOVER_TYPE = 'oeffi:umzug'
export const HANDOVER_DONE_TYPE = 'oeffi:umzug:erledigt'
export const HANDOVER_CLEARED_TYPE = 'oeffi:umzug:geloescht'

/** Stadtbezogene Einträge, wie `LEGACY_KEYS` in src/lib/cityStorage.ts. */
const CITY_NAMES = ['meine-linien', 'monitor:favorites', 'monitor:recent', 'monitor:idScheme']
/** Einträge, die für alle Städte gelten. */
const GLOBAL_KEYS = ['oeffi:locale', 'mode-watcher-mode', 'oeffi:profile:lastBackup', 'oeffi:install-hint']

/**
 * Alle Schlüssel, die die Seite liest: die Stadt-Einträge mit Stadt im
 * Schlüssel und in der Form davor (`oeffi:meine-linien`), dazu die allgemeinen.
 * @param {string} city
 */
export function handoverKeys(city) {
  return [...CITY_NAMES.flatMap((name) => [`oeffi:${city}:${name}`, `oeffi:${name}`]), ...GLOBAL_KEYS]
}

/** Größter Eintrag, den die Seite weitergibt (Zeichen); mehr speichert die App nie. */
export const HANDOVER_MAX_VALUE = 20_000

/** @param {string} city */
function script(city) {
  const target = `https://${MAIN_HOST}`
  return `(function () {
  var TARGET = ${JSON.stringify(target)};
  var KEYS = ${JSON.stringify(handoverKeys(city))};
  var entries = {};
  try {
    for (var i = 0; i < KEYS.length; i++) {
      var value = localStorage.getItem(KEYS[i]);
      if (typeof value === 'string' && value.length <= ${HANDOVER_MAX_VALUE}) entries[KEYS[i]] = value;
    }
  } catch (e) {}
  var message = { type: ${JSON.stringify(HANDOVER_TYPE)}, version: 1, entries: entries };
  if (window.parent !== window) {
    window.addEventListener('message', function (event) {
      if (event.origin !== TARGET || !event.data || event.data.type !== ${JSON.stringify(HANDOVER_DONE_TYPE)}) return;
      try {
        for (var key in entries) localStorage.removeItem(key);
      } catch (e) {}
      window.parent.postMessage({ type: ${JSON.stringify(HANDOVER_CLEARED_TYPE)} }, TARGET);
    });
    window.parent.postMessage(message, TARGET);
    return;
  }
  var link = document.getElementById('weiter');
  var hasEntries = false;
  for (var k in entries) hasEntries = true;
  if (link && hasEntries) {
    link.href = TARGET + '/einstellungen#umzug=' + encodeURIComponent(JSON.stringify(message));
    link.textContent = 'Gespeicherte Linien und Haltestellen mitnehmen';
  }
})();`
}

/**
 * Seite und zugehörige Content-Security-Policy. Die CSP erlaubt genau das
 * eine Skript (Hash) und das Einbetten nur durch die Hauptadresse.
 * @param {string} city Stadt der früheren Adresse
 * @returns {{ html: string, csp: string }}
 */
export function umzugPage(city) {
  const js = script(city)
  const hash = createHash('sha256').update(js).digest('base64')
  const html = `<!doctype html>
<html lang="de-AT">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>öffi.at ist umgezogen</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="/error.css" />
  </head>
  <body class="error-document">
    <header><a href="https://${MAIN_HOST}/${city}">öffi.at</a></header>
    <main>
      <section class="oeffi-error" aria-labelledby="error-heading">
        <div class="oeffi-error-card">
          <p class="oeffi-error-code">Neue Adresse</p>
          <h1 id="error-heading">öffi.at ist umgezogen.</h1>
          <p class="oeffi-error-description">Du findest öffi.at jetzt unter öffi.at/${city}. Deine gespeicherten Linien und Haltestellen ziehen beim ersten Besuch von selbst mit. Fehlen sie dort, nimm sie über den Knopf mit.</p>
          <div class="oeffi-error-actions">
            <a id="weiter" class="oeffi-error-primary" href="https://${MAIN_HOST}/${city}">Weiter zu öffi.at</a>
          </div>
        </div>
      </section>
    </main>
    <script>${js}</script>
  </body>
</html>
`
  const csp = [
    "default-src 'none'",
    `script-src 'sha256-${hash}'`,
    "style-src 'self'",
    "img-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    `frame-ancestors https://${MAIN_HOST}`,
  ].join('; ')
  return { html, csp }
}
