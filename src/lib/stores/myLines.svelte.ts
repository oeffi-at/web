// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { readMyLines, toggleMyLine, writeMyLines } from '#lib/myLines.js'

/**
 * „Meine Linien“ (Task E1) als reaktiver Zustand. Liest localStorage erst im
 * Browser (`load()` aus onMount/$effect), damit Server-HTML und Hydrieren
 * gleich bleiben; vorher ist die Liste leer und `loaded` false.
 */
class MyLinesState {
  lines = $state<string[]>([])
  loaded = $state(false)

  load(): void {
    if (this.loaded) return
    this.lines = readMyLines()
    this.loaded = true
  }

  has(name: string): boolean {
    return this.lines.includes(name)
  }

  toggle(name: string): void {
    this.lines = writeMyLines(toggleMyLine(this.lines, name))
  }

  replace(lines: readonly string[]): void {
    this.lines = writeMyLines(lines)
    this.loaded = true
  }
}

export const myLines = new MyLinesState()
