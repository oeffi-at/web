// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// server.js — Custom-Server-Wrapper um adapter-nodes generierten
// Request-Handler (build/handler.js). Start: `node server.js`.
//
// adapter-node liefert vorgerenderte Seiten intern über eine eigene
// Static-Middleware aus, BEVOR src/hooks.server.ts überhaupt greift — Logik,
// die für JEDE Anfrage gelten muss (Wartungsmodus, Domain-Redirect,
// Security-Header), gehört deshalb hierher, als Vorfilter vor dem
// generierten `handler`, statt in hooks.server.ts (das SvelteKit-
// dokumentierte "Custom server"-Muster). CSP setzt SvelteKit selbst als
// echten Header (vite.config.ts, csp.mode:'auto'), dafür ist hier nichts
// mehr nötig.
//
// Weil dieser Custom-Server adapter-nodes eigenes build/index.js umgeht,
// fehlt auch dessen Prozess-Absicherung (Signalbehandlung, Fehlertoleranz).
// Sie steht deshalb hier — siehe RECOVERABLE_IO_ERRORS unten.
import { createServer } from 'node:http'
import { handler } from './build/handler.js'
import { parseRequestUrl } from './server/request-url.js'
import { maintenanceHtml } from './server/maintenance-page.js'
import { STATUS_PAGE_URL, isStatusPath } from './server/status-page.js'
import { CITY_HOSTS, HOST_REDIRECT_MAX_AGE, cityPath, hostRedirect, readCityPaths } from './server/site.js'
import { umzugPage } from './server/umzug-page.js'

const port = process.env.PORT ?? 3000

// Adressform des Builds (Stadt im Pfad oder nicht), siehe server/site.js.
const CITY_PATHS = readCityPaths(new URL('./build/site.json', import.meta.url))

// Fehler, die beim Ausliefern einer einzelnen Antwort auftreten koennen und
// den Prozess nichts angehen: eine Datei aus build/ fehlt, waehrend sie
// ausgeliefert wird, oder die Gegenstelle schliesst die Verbindung.
const RECOVERABLE_IO_ERRORS = new Set([
  'ENOENT', // Datei zwischen Verzeichnis-Scan und Auslieferung verschwunden
  'EPIPE', // Gegenstelle hat die Verbindung waehrend des Schreibens geschlossen
  'ECONNRESET',
  'ERR_STREAM_PREMATURE_CLOSE',
  'ERR_STREAM_DESTROYED',
])

// Offene Antworten, damit die vom Fehler betroffene gezielt beendet werden
// kann. Ohne das haengt die ausloesende Anfrage: Der Header samt
// Content-Length ist schon geschrieben, der Body kommt nicht mehr, und der
// Browser wartet bis in sein eigenes Timeout.
const inFlight = new Set()

// Ordnet einen Datei-I/O-Fehler der Anfrage zu, die ihn ausgeloest hat.
// `err.path` ist der Dateisystempfad der fehlenden Datei
// (…/build/client/_app/…/HclGiUj8.js.br), `req.url` der angefragte Pfad
// (/_app/…/HclGiUj8.js) — die Kodierungs-Endung faellt dazwischen weg.
function destroyAffectedResponses(err) {
  if (typeof err.path !== 'string') return
  const filePath = err.path.replace(/\.(br|gz)$/, '')

  for (const res of inFlight) {
    let requestPath
    try {
      requestPath = decodeURIComponent(parseRequestUrl(res.req?.url).pathname)
    } catch {
      continue
    }
    if (requestPath.length > 1 && filePath.endsWith(requestPath)) {
      res.destroy(err)
    }
  }
}

// Bewusst KEIN pauschales Verschlucken: nur die obigen, klar auf eine
// einzelne Anfrage begrenzten I/O-Fehler werden ueberlebt. Alles andere
// beendet den Prozess wie bisher, damit ein echter Programmfehler nicht in
// einem halb kaputten Server weiterlaeuft.
process.on('uncaughtException', (err) => {
  if (err && RECOVERABLE_IO_ERRORS.has(err.code)) {
    console.error(`recoverable I/O error while serving (${err.code}):`, err.message)
    destroyAffectedResponses(err)
    return
  }
  console.error('fatal uncaught exception:', err)
  process.exit(1)
})

process.on('unhandledRejection', (reason) => {
  if (reason && RECOVERABLE_IO_ERRORS.has(reason.code)) {
    console.error(`recoverable I/O rejection while serving (${reason.code}):`, reason.message)
    return
  }
  console.error('unhandled promise rejection:', reason)
})

const ASSET_PATTERN = /\.(js|css|svg|png|jpe?g|webp|ico|woff2?|json|txt|xml|pmtiles)$/i

const server = createServer((req, res) => {
  inFlight.add(res)
  res.on('close', () => inFlight.delete(res))

  const url = parseRequestUrl(req.url)

  // HSTS: Auch wenn ein Proxy http:// per 301 umleitet, bliebe der erste
  // Aufruf ohne den Header jedes Mal abfangbar. Ohne includeSubDomains, weil
  // andere Subdomains (Statusseite, API) das selbst entscheiden. Steht vor
  // allen Weiterleitungen und der Wartungsseite, damit er auch dort gilt,
  // insbesondere auf öffi.at selbst, das nur weiterleitet.
  res.setHeader('Strict-Transport-Security', 'max-age=31536000')

  // 301 zwischen den Adressen der App (server/site.js): vor dem Umzug
  // öffi.at --> wien.öffi.at, danach wien.öffi.at/<pfad> --> öffi.at/wien/<pfad>.
  const host = (req.headers.host ?? '').toLowerCase().split(':')[0]
  const moved = hostRedirect(host, url, CITY_PATHS)
  if (moved) {
    // Begrenzte Merkdauer: ohne sie behalten Browser eine 301 unbegrenzt.
    res.writeHead(301, { Location: moved, 'Cache-Control': `public, max-age=${HOST_REDIRECT_MAX_AGE}` })
    return res.end()
  }

  // 307: /status -> öffentliche Statusseite (eigene App).
  // Vor dem Wartungsmodus, damit der Verweis gerade dann funktioniert.
  // 307 statt 301/308: Browser speichern diese dauerhaft, eine spätere
  // Änderung der Adresse käme sonst nicht mehr an.
  if (isStatusPath(url.pathname)) {
    res.writeHead(307, { Location: STATUS_PAGE_URL, 'Cache-Control': 'no-store' })
    return res.end()
  }

  // Wartungsmodus überschreibt alles außer den Assets selbst (die
  // Wartungsseite ist reines Server-HTML, braucht aber trotzdem keine
  // App-Bundles — /error.css und das Favicon bleiben erreichbar).
  if (process.env.MAINTENANCE_MODE === 'true' && !ASSET_PATTERN.test(url.pathname)) {
    const body = maintenanceHtml(process.env.MAINTENANCE_MESSAGE)
    res.writeHead(503, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      'Cache-Control': 'no-store',
      'Retry-After': '60',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
    })
    return res.end(body)
  }

  // Nach dem Umzug: Übergabe der gespeicherten Daten unter der früheren
  // Adresse einer Stadt (server/umzug-page.js). Eigene CSP statt
  // X-Frame-Options: nur die Hauptadresse darf die Seite einbetten.
  if (CITY_PATHS && url.pathname === '/umzug.html' && Object.hasOwn(CITY_HOSTS, host)) {
    const { html, csp } = umzugPage(CITY_HOSTS[host])
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': Buffer.byteLength(html),
      'Cache-Control': 'no-store',
      'Content-Security-Policy': csp,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    })
    return res.end(html)
  }

  // 301: alte URL ?id=12345 -> /stoerung/12345
  const id = url.searchParams.get('id')
  if (url.pathname === '/' && id && /^\d+$/.test(id)) {
    res.writeHead(301, { Location: cityPath(`/stoerung/${id}`, CITY_PATHS) })
    return res.end()
  }
  // 301: alte URL ?archive=1 -> /archiv
  if (url.pathname === '/' && url.searchParams.get('archive') === '1') {
    res.writeHead(301, { Location: cityPath('/archiv', CITY_PATHS) })
    return res.end()
  }

  // 301: /karte entfallen — die Karten-Infrastruktur
  // (DisruptionMap/MapLibre/PMTiles, docs/BASEMAP.md) bleibt vollständig
  // erhalten, nur diese eigenständige Seite nicht: Kontextkarten sitzen
  // seither eingebettet auf /stoerung/[id], /abfahrtsmonitor und
  // /linie/[slug]. `?lines=<Name>` hat mit `/linie/<slug>` einen besseren
  // Zielkontext als die Startseite, jeder andere Aufruf (kein Parameter,
  // unbekannte/mehrfache Parameter) fällt auf `/` zurück.
  // `lineNameToSlug` (src/lib/lineSlug.ts: `name.trim().toLowerCase()`)
  // ist hier ABSICHTLICH dupliziert statt importiert — dieser Server läuft
  // im Betrieb ohne `src/` (docs/DEPLOYMENT.md: gebraucht werden nur build/,
  // server/, server.js), ein Import von dort würde
  // dort mit MODULE_NOT_FOUND abstürzen.
  if (url.pathname === '/karte') {
    const lineName = url.searchParams.get('lines')
    // Die alte Karte speicherte Mehrfachauswahlen kommasepariert. Nur ein
    // einzelner, nicht leerer Linienname ist auf der Detailseite sinnvoll;
    // ungültige/mehrfache Werte dürfen nicht in einem 404-Slug enden.
    const normalizedLineName = lineName?.trim()
    const hasSingleLine = normalizedLineName && /^[a-z0-9]+$/i.test(normalizedLineName)
    const target = hasSingleLine
      ? `/linie/${encodeURIComponent(normalizedLineName.toLowerCase())}`
      : '/'
    res.writeHead(301, { Location: cityPath(target, CITY_PATHS) })
    return res.end()
  }

  // Security-Header, die adapter-node nicht von sich aus setzt — gelten für
  // jede Antwort, egal ob statisch ausgeliefert oder dynamisch gerendert.
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  // Ausnahme: die einbettbaren Anzeigen unter /embed/ sind genau dafür da,
  // in fremden Seiten als iframe zu laufen. Ihre CSP öffnet
  // frame-ancestors passend dazu (src/hooks.server.ts).
  // Die Konfigurator-Vorschau (/embed/vorschau) ist nicht einbettbar: nur
  // öffi.at selbst darf sie zeigen.
  if (url.pathname === '/embed/vorschau' || url.pathname.startsWith('/embed/vorschau/')) res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  else if (!url.pathname.startsWith('/embed/')) res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=(), payment=(), usb=()')

  handler(req, res)
})

// Fehlerhafte/abgebrochene Anfragen (Portscanner, kaputte Header) duerfen den
// Server nicht mitreissen — ohne eigenen Listener wuerde Node hier ebenfalls
// ein unbehandeltes 'error'-Event erzeugen.
server.on('clientError', (err, socket) => {
  if (socket.writable) {
    socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n')
  }
  socket.destroy()
})

// adapter-nodes eigenes index.js (das SIGTERM/SIGINT behandelt) wird von
// diesem Custom-Server bewusst umgangen — die Signalbehandlung muss deshalb
// hier stehen, sonst beendet ein Neustart jede laufende Anfrage hart.
function shutdown(signal) {
  console.log(`received ${signal}, shutting down`)
  server.close(() => process.exit(0))
  // Notbremse, falls eine Verbindung nicht schliesst.
  setTimeout(() => process.exit(0), 10_000).unref()
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))

server.listen(port, () => {
  console.log(`oeffi frontend listening on :${port}`)
})
