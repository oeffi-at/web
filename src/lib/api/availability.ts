// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/** Probe the API itself, independently of failures in upstream data sources. */
export async function probeApiAvailability(baseUrl: string, fetchFn: typeof fetch = fetch): Promise<boolean | null> {
  try {
    const response = await fetchFn(`${baseUrl.replace(/\/$/, '')}/v1/context`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8_000),
      headers: { Accept: 'application/json' },
    })
    // Rate limiting proves reachability, but says nothing about recovery.
    if (response.status === 429) return null
    if (!response.ok) return false
    const body = await response.json()
    return typeof body?.data?.revision === 'string'
  } catch {
    return false
  }
}

/** Coalesce simultaneous failures and limit probes during partial outages. */
export function createAvailabilityCheck(
  probe: () => Promise<boolean | null>,
  onChange: (unavailable: boolean) => void,
) {
  let inFlight: Promise<void> | null = null
  let lastCheck = -Infinity

  return function check(force = false): Promise<void> {
    if (inFlight) return inFlight
    if (!force && Date.now() - lastCheck < 5_000) return Promise.resolve()
    lastCheck = Date.now()
    inFlight = probe()
      .then((available) => {
        if (available !== null) onChange(!available)
      })
      .finally(() => { inFlight = null })
    return inFlight
  }
}
