// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { defineParams } from '@sveltejs/kit/params'
import { isCityKey } from './lib/site/cities.ts'

export const params = defineParams({
  /** Nur bekannte Städte, damit `/hilfe` oder `/embed` nie als Stadt gelten. */
  city: (param) => (isCityKey(param) ? param : undefined),
})
