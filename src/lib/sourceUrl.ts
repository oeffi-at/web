// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Link zur Originalmeldung beim Anbieter (`source_url`, oeffi-api ADR-0042)
 * nur übernehmen, wenn er https ist — eine eigene Verteidigungslinie neben
 * `publicSourceUrl` in der API. Alles andere (http, javascript:,
 * kaputte Werte) wird `null`: Der Quellenvermerk steht dann ohne Link.
 * Ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei laden kann.
 */
export function safeSourceUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}
