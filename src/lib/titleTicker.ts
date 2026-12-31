// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Kleines Extra: Ist der Tab im Hintergrund, läuft der Seitentitel als
 * Laufschrift durch den Browser-Tab — getrennt durch „*" wie der Stern der
 * U-Bahn-Anzeiger („Zug fährt ein"). Beim Zurückkehren steht wieder der
 * normale Titel da. Nicht bei „Bewegung reduzieren" und nicht in
 * Einbettungen (die haben keinen eigenen Tab).
 *
 * Browser drosseln Timer eines Hintergrund-Tabs auf etwa einen Aufruf je
 * Sekunde — genau dort läuft die Schrift, sie ruckte also. Der Takt kommt
 * deshalb aus einem Web Worker, dessen Timer davon nicht betroffen sind; das
 * Fenster setzt nur noch bei jeder Nachricht den Titel. Ohne Worker (alte
 * Browser, blockierte blob:-Worker) bleibt der gedrosselte Timer im Fenster.
 *
 * Ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei direkt lädt.
 */

/** Mit geschützten Leerzeichen: `document.title` fasst normale Leerzeichen zusammen und kürzt sie am Rand. */
export const TITLE_TICKER_SEPARATOR = '\u00a0\u00a0*\u00a0\u00a0'
export const TITLE_TICKER_STEP_MS = 350

/** Titel um `step` Zeichen weitergerückt (ringförmig, Umlaute/Emoji als ein Zeichen). */
export function tickerFrame(text: string, step: number): string {
  const loop = Array.from(text.replaceAll(' ', '\u00a0') + TITLE_TICKER_SEPARATOR)
  const i = ((step % loop.length) + loop.length) % loop.length
  return [...loop.slice(i), ...loop.slice(0, i)].join('')
}

const WORKER_SOURCE = `let t=null;onmessage=function(e){clearInterval(t);t=null;if(e.data>0)t=setInterval(function(){postMessage(0)},e.data)}`

/**
 * Ruft `onTick` alle `stepMs` auf und gibt die Stoppfunktion zurück. Bevorzugt
 * aus einem Worker (siehe Dateikopf), sonst per `setInterval`.
 */
export function startTickSource(win: Window, onTick: () => void, stepMs: number): () => void {
  const w = win as Window & { Worker?: typeof Worker; Blob?: typeof Blob; URL?: typeof URL }
  if (w.Worker && w.Blob && w.URL?.createObjectURL) {
    let url: string | null = null
    try {
      url = w.URL.createObjectURL(new w.Blob([WORKER_SOURCE], { type: 'text/javascript' }))
      const worker = new w.Worker(url)
      const workerUrl = url
      let fallbackStop: (() => void) | null = null
      worker.onmessage = onTick
      // Lädt der Worker nicht (z. B. von einer CSP blockiert), meldet er das
      // erst hier — dann übernimmt der Timer im Fenster.
      worker.onerror = () => {
        worker.terminate()
        fallbackStop ??= startIntervalSource(onTick, stepMs)
      }
      worker.postMessage(stepMs)
      return () => {
        worker.terminate()
        w.URL!.revokeObjectURL(workerUrl)
        fallbackStop?.()
      }
    } catch {
      if (url) w.URL.revokeObjectURL(url)
    }
  }
  return startIntervalSource(onTick, stepMs)
}

function startIntervalSource(onTick: () => void, stepMs: number): () => void {
  const timer = setInterval(onTick, stepMs)
  return () => clearInterval(timer)
}

/** Emoji vor der Durchsage im Tab-Titel. */
export const TITLE_TICKER_EMOJI = '🚇'

/**
 * Laufschrift-Text: „🚇 Zug fährt ein * Seitentitel". Ohne Durchsage läuft nur der Titel.
 */
export function tickerText(title: string, announcement?: string): string {
  return announcement ? `${TITLE_TICKER_EMOJI}\u00a0${announcement}${TITLE_TICKER_SEPARATOR}${title}` : title
}

/**
 * Startet die Laufschrift für `doc`; gibt die Aufräumfunktion zurück.
 * `announcement` liefert die Durchsage („Zug fährt ein") in der aktuellen Sprache.
 */
export function startTitleTicker(doc: Document, win: Window, announcement?: () => string): () => void {
  if (win.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {}

  let original: string | null = null
  let lastFrame: string | null = null
  let step = 0
  let stopTicks: (() => void) | null = null

  function stop() {
    stopTicks?.()
    stopTicks = null
    // Nur zurücksetzen, wenn der Titel noch unser Laufschrift-Bild ist —
    // hat die Seite ihn inzwischen selbst geändert, bleibt ihrer stehen.
    if (original !== null && doc.title === lastFrame) doc.title = original
    original = lastFrame = null
  }

  function tick() {
    // Hat die Seite den Titel im Hintergrund geändert, läuft ab jetzt der neue.
    if (doc.title !== lastFrame) {
      original = doc.title
      step = 0
    }
    if (!original) return
    step += 1
    doc.title = tickerFrame(tickerText(original, announcement?.()), step)
    // So, wie der Browser ihn zurückgibt — nur so erkennt der nächste Schritt eine echte Änderung.
    lastFrame = doc.title
  }

  function onVisibility() {
    if (doc.hidden) {
      if (stopTicks) return
      original = doc.title
      lastFrame = doc.title
      step = 0
      stopTicks = startTickSource(win, tick, TITLE_TICKER_STEP_MS)
    } else {
      stop()
    }
  }

  doc.addEventListener('visibilitychange', onVisibility)
  return () => {
    doc.removeEventListener('visibilitychange', onVisibility)
    stop()
  }
}
