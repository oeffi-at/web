// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/** Nur erlaubte Werte aus einem URL-Parameter übernehmen — Unbekanntes und auf
    der Seite nicht angebotene Werte fallen still weg (filterUrl.ts). Rein, damit
    die node:test-Suite es ohne Svelte-Store laden kann. */
export function filterKnown<T extends string>(values: string[], allowed: readonly T[]): T[] {
  return values.filter((v): v is T => (allowed as readonly string[]).includes(v))
}
