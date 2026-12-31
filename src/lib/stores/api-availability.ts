// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { browser } from '$app/env'
import { PUBLIC_API_BASE } from '$app/env/public'
import { readonly, writable } from 'svelte/store'
import { createAvailabilityCheck, probeApiAvailability } from '#lib/api/availability.js'

const unavailable = writable(false)
export const apiUnavailable = readonly(unavailable)
let isUnavailable = false
const check = createAvailabilityCheck(
  () => probeApiAvailability(PUBLIC_API_BASE),
  (value) => {
    isUnavailable = value
    unavailable.set(value)
  },
)

// Never share request-dependent availability state between SSR requests.
export function checkApiAvailability(force = false): void {
  if (browser) void check(force)
}

/** Recovery must keep running even while the page content is replaced. */
export function watchApiRecovery(): () => void {
  const retry = () => {
    if (isUnavailable && !document.hidden) checkApiAvailability(true)
  }
  const timer = setInterval(retry, 30_000)
  document.addEventListener('visibilitychange', retry)
  window.addEventListener('online', retry)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', retry)
    window.removeEventListener('online', retry)
  }
}
