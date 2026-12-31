// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { components } from '#lib/api/schema.d.ts'

/** Nur lesbare Suchparameter, z. B. `page.url.searchParams` (SvelteKit 3: readonly). */
export type ReadonlySearchParams = Omit<URLSearchParams, 'set' | 'append' | 'delete' | 'sort'>

export type Disruption = components['schemas']['Disruption']
export type DisruptionDetail = components['schemas']['DisruptionDetail']
export type RelatedDisruption = components['schemas']['RelatedDisruption']
export type Incident = NonNullable<components['schemas']['Incident']>
export type IncidentMember = components['schemas']['IncidentMember']
export type DisruptionKind = Disruption['kind']
export type DisruptionTranslation = components['schemas']['DisruptionTranslation']
export type DisruptionUpdateTranslation = components['schemas']['DisruptionUpdateTranslation']
export type TranslationProvenance = components['schemas']['TranslationProvenance']
export type LocationPrecision = Disruption['impacts'][number]['precision']
export type Category = components['schemas']['Category']
export type Operator = components['schemas']['Operator']
export type Line = components['schemas']['Line']
export type LineType = components['schemas']['LineType']
export type ContextWeather = NonNullable<components['schemas']['ContextWeather']>

export type { ContextResponse } from '#lib/api/context.js'
export type { MonitorStation, MonitorDepartures, MonitorPlatform, MonitorDeparture } from '#lib/api/monitor.js'
export type { MonitorLineRoute, MonitorLineRouteDirection, MonitorLineRouteVariant, MonitorLineRouteStop } from '#lib/api/lines.js'
export type { EditorialNotice } from '#lib/api/editorial-notices.js'
