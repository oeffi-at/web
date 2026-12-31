// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Logo je Stadt (Wortmarke mit Wappen und Stadtname) und die neutrale Fassung
 * ohne Stadt für allgemeine Seiten. Die Dateien erzeugt
 * `scripts/generate-logo.mjs` aus `docs/logo-paket/`.
 */
import wienLight from '#lib/assets/logo-wordmark-light.svg'
import wienDark from '#lib/assets/logo-wordmark-dark.svg'
import neutralLight from '#lib/assets/logo-wordmark-neutral-light.svg'
import neutralDark from '#lib/assets/logo-wordmark-neutral-dark.svg'
import type { CityKey } from './cities.ts'

export interface Logo {
  light: string
  dark: string
}

const CITY_LOGOS: Record<CityKey, Logo> = {
  wien: { light: wienLight, dark: wienDark },
}
const NEUTRAL_LOGO: Logo = { light: neutralLight, dark: neutralDark }

/** Logo einer Stadt, oder mit `null` die neutrale Fassung. */
export function logoFor(city: CityKey | null): Logo {
  return city === null ? NEUTRAL_LOGO : CITY_LOGOS[city]
}
