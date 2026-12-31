// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Einbettungen werden nie vorgerendert: nur dynamisch ausgelieferte Seiten
// durchlaufen hooks.server.ts, wo frame-ancestors für /embed/ geöffnet wird
// (vorgerenderte Seiten bekämen die CSP nur als <meta>, in dem
// frame-ancestors wirkungslos ist).
//
// Bewusst mit SSR: ohne SSR startet SvelteKit im Browser mit einer
// Navigation und setzt danach den Fokus auf <body> — im iframe zieht das
// den Fokus von der Gastseite ab (z. B. mitten aus einem Eingabefeld).
// Beim Hydrieren einer server-gerenderten Seite passiert das nicht. Die
// Daten lädt die Seite trotzdem erst im Browser (onMount).
export const prerender = false
export const ssr = true
