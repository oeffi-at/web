// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { createSubscriber } from 'svelte/reactivity'
import { msToNextBeat, pageBeatAt } from './board'

/**
 * Ein gemeinsamer Timer für alle Anzeigen der Seite, der genau an den
 * Taktgrenzen (Wanduhr, siehe pageBeatAt) feuert — läuft nur, solange
 * jemand den Takt liest.
 */
const subscribe = createSubscriber((update) => {
  let timer: ReturnType<typeof setTimeout>
  const schedule = () => {
    // +5 ms, damit Date.now() sicher schon im neuen Takt liegt.
    timer = setTimeout(() => {
      update()
      schedule()
    }, msToNextBeat(Date.now()) + 5)
  }
  schedule()
  return () => clearTimeout(timer)
})

/** Aktueller Seitentakt (reaktiv). Seite = `pageBeat() % Seitenzahl`. */
export function pageBeat(): number {
  subscribe()
  return pageBeatAt(Date.now())
}
