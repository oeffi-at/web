// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { dev } from '$app/env'
import type { PageServerLoad } from './$types'
import { readOperator } from '#lib/server/operator.js'

// Nicht vorgerendert: die Betreiberangaben kommen beim Aufruf aus der Umgebung.
export const prerender = false

export const load: PageServerLoad = () => ({ operator: readOperator({ example: dev }) })
