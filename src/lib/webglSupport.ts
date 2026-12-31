// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Schmale Sicht auf `Document`, die nur das für die Probe unten Nötige
 * verlangt — ein echtes `HTMLCanvasElement.getContext(...)` erfüllt diese
 * Form strukturell, ein einfaches Test-Double dafür aber auch, ohne alle
 * ~300 `HTMLElement`-Member nachbauen zu müssen.
 */
export interface WebGL2ProbeDocument {
  createElement(tagName: 'canvas'): { getContext(type: string): unknown }
}

/**
 * Reine Feature-Detection für MapLibre GL JS v6, das ausschließlich über
 * `contextType: 'webgl2'` rendert (kein WebGL1-Fallback mehr) und seit v6
 * keine eigene `supported()`-Fabrikfunktion mehr exportiert. Das Canvas wird
 * absichtlich nie eingehängt (`document.createElement`, kein `appendChild`).
 *
 * @param doc Injizierbar für Tests (z. B. jsdom, das `getContext('webgl2')`
 *   immer `null` liefert — dort muss die Funktion `false` zurückgeben, nicht
 *   werfen).
 */
export function supportsWebGL2(doc: WebGL2ProbeDocument = document): boolean {
  try {
    const canvas = doc.createElement('canvas')
    return canvas.getContext('webgl2') !== null
  } catch {
    return false
  }
}
