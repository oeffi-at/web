// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Parses an HTTP request target without trusting the client-controlled Host
 * header. Only the path and query are used by the frontend server, so a fixed
 * base URL is both sufficient and resilient to malformed Host values.
 *
 * @param {string | undefined} requestTarget
 */
export function parseRequestUrl(requestTarget) {
  return new URL(requestTarget ?? '/', 'http://localhost')
}
