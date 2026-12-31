// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { dev } from '$app/env'
import { json } from '@sveltejs/kit'
import type { RequestHandler } from './$types'
import { readOperator } from '#lib/server/operator.js'

// Kontaktadresse für „Problem melden“ und „Übersetzungsfehler melden“: Diese
// Seiten sind vorgerendert oder rendern ohne Betreiberangaben, die Adresse
// holt erst der Browser (loadContact in #lib/reportProblem.ts).
export const prerender = false

export const GET: RequestHandler = () =>
  json(readOperator({ example: dev }).contact, {
    headers: { 'cache-control': 'public, max-age=300', 'x-robots-tag': 'noindex' },
  })
