// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/*
 * oeffi-Einbettungen: passt die Hoehe von <iframe data-oeffi-embed> an deren
 * Inhalt an. Die Anzeige meldet ihre Hoehe per postMessage
 * ({ type: 'oeffi-embed:height', height }); angenommen wird sie nur von einer
 * Origin, von der dieses Skript geladen wurde, und nur fuer den iframe, aus
 * dem die Nachricht wirklich stammt.
 *
 * Eine Gastseite kann das Skript von mehreren Adressen laden (aeltere
 * Einbettcodes nennen wien.oeffi.at, neuere oeffi.at): jede Adresse wird
 * vermerkt, der Listener nur einmal angelegt.
 *
 * Bewusst reines ASCII: Gastseiten laden das Skript ohne charset-Angabe, es
 * erbt dann die Kodierung der Gastseite (z. B. ISO-8859-1). Sonderzeichen im
 * Text stehen deshalb als \u-Escapes.
 */
(function () {
  var script = document.currentScript
  var origin = script && script.src ? new URL(script.src).origin : null
  if (!origin) {
    // Ohne eigene Adresse wissen wir nicht, welcher Origin wir trauen duerfen.
    console.warn('\u00f6ffi embed.js: Bitte als <script src="\u2026/embed.js"> einbinden (nicht nachtr\u00e4glich per JavaScript einf\u00fcgen) \u2013 die automatische H\u00f6henanpassung ist sonst aus.')
    return
  }

  // Aeltere Fassungen dieses Skripts setzten hier `true` und kennen nur ihre
  // eigene Adresse; dann legt diese Fassung ihren eigenen Listener daneben.
  var state = window.__oeffiEmbed
  if (state && typeof state === 'object' && state.origins) {
    if (state.origins.indexOf(origin) === -1) state.origins.push(origin)
    return
  }
  state = window.__oeffiEmbed = { origins: [origin] }

  // Eine aeltere Fassung, die nach dieser laeuft (aus dem Browser-Cache),
  // bricht am Merker ab und meldet ihre Adresse nicht an. Deshalb gilt auch
  // jede Adresse, von der die Gastseite ein <script src=".../embed.js"> traegt.
  function trusted(messageOrigin) {
    if (state.origins.indexOf(messageOrigin) !== -1) return true
    var scripts = document.querySelectorAll('script[src]')
    for (var i = 0; i < scripts.length; i++) {
      try {
        var url = new URL(scripts[i].src)
        if (url.pathname === '/embed.js' && url.origin === messageOrigin) {
          state.origins.push(messageOrigin)
          return true
        }
      } catch (e) {}
    }
    return false
  }

  window.addEventListener('message', function (event) {
    if (!trusted(event.origin)) return
    var data = event.data
    if (!data || data.type !== 'oeffi-embed:height') return
    var height = Number(data.height)
    if (!isFinite(height) || height <= 0 || height > 5000) return
    var frames = document.querySelectorAll('iframe[data-oeffi-embed]')
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === event.source) {
        frames[i].style.height = Math.ceil(height) + 'px'
        return
      }
    }
  })
})()
