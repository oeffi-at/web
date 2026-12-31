// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Fehlerobjekt für einen API-Aufruf, der eine Antwort bekommen hat, aber
 * keine erfolgreiche (alles außer 2xx). Netzwerkfehler ohne jede Antwort
 * bleiben der native `TypeError` des Browsers — auch der landet über
 * `apiErrorKey()` beim allgemeinen Fallback-Text und wird nie angezeigt.
 *
 * Bewusst in einer eigenen Datei ohne SvelteKit-Importe (kein `$env`, kein
 * `#lib`), damit `error-message.ts` und dessen Unit-Test (`node --test`) sie
 * einbinden können, ohne den `openapi-fetch`-Client mitzuziehen.
 *
 * `message` bleibt technisch (Status, `statusText`) und ist ausschließlich
 * für Logs gedacht — was Nutzerinnen und Nutzer zu sehen bekommen, entscheidet
 * immer `apiErrorKey()` in `error-message.ts`, nie dieses Feld.
 */
export class ApiError extends Error {
  readonly status: number
  /** Wartezeit aus dem `Retry-After`-Header (bei 429), falls die API ihn sendet. */
  readonly retryAfterMs: number | null

  constructor(message: string, status: number, retryAfterMs: number | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.retryAfterMs = retryAfterMs
  }
}

/**
 * `Retry-After` als Millisekunden: Sekundenzahl oder HTTP-Datum (RFC 9110).
 * Fehlt der Header oder ist er unlesbar, `null` — dann gilt der Standard-Backoff.
 */
export function parseRetryAfter(value: string | null | undefined, now: number = Date.now()): number | null {
  const v = value?.trim()
  if (!v) return null
  if (/^\d+$/.test(v)) return Number(v) * 1000
  const at = Date.parse(v)
  return Number.isNaN(at) ? null : Math.max(0, at - now)
}
