// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { PUBLIC_API_BASE } from '$app/env/public'
import { createOverviewSource } from './overviewSource.js'

export type { ServerOverview } from './overviewSource.js'

/** Ein gemeinsamer Abruf für alle Anfragen dieses Serverprozesses (siehe overviewSource.ts). */
export const getOverview = createOverviewSource({ apiBase: PUBLIC_API_BASE })
