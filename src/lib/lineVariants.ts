// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { MonitorLineRouteVariant } from './types/index.ts'

export interface VariantChoice {
  key: string
  variant: MonitorLineRouteVariant
  /** Offered by default (backend relation primary/short), otherwise only after "show all routes". */
  common: boolean
}

/**
 * Presentation only: the variants of ONE direction, in backend order.
 * `unassigned_variants` never belong to a direction (oeffi-api ADR-0038) and
 * are deliberately not part of a direction's choices.
 */
export function variantChoices(directed: MonitorLineRouteVariant[]): VariantChoice[] {
  return directed.map(variant => ({
    key: variant.id,
    variant,
    common: variant.relation === 'primary' || variant.relation === 'short' || variant.is_primary,
  }))
}

export function defaultVariant(choices: VariantChoice[]): VariantChoice | undefined {
  const drawable = (c: VariantChoice) => !c.variant.ambiguous && c.variant.stops.length > 0
  return choices.find(c => c.variant.is_primary && drawable(c)) ?? choices.find(drawable) ?? choices[0]
}

/**
 * Options the select shows: every variant once expanded; collapsed, the main
 * route and shorter trips plus the current selection when it is one of the
 * others (so the select never hides what is on screen, yet stays collapsible).
 */
export function visibleChoices(choices: VariantChoice[], expanded: boolean, selectedKey?: string): VariantChoice[] {
  if (expanded) return choices
  const common = choices.filter(c => c.common)
  const base = common.length > 0 ? common : choices.slice(0, 1)
  return choices.filter(c => base.includes(c) || c.key === selectedKey)
}

export function variantLabels(choices: VariantChoice[], fallback: (n: number) => string): string[] {
  const labels = choices.map(({ variant: v }, i) => {
    // The contract defines label as passenger-facing endpoints, never an ID.
    if (v.label?.trim() && v.label.trim() !== v.id && !v.source_pattern_ids?.includes(v.label.trim())) return v.label.trim()
    const first = v.stops[0]?.name
    const last = v.stops.at(-1)?.name
    return first && last ? (first === last ? first : `${first} → ${last}`) : fallback(i + 1)
  })
  const seen = new Map<string, number>()
  return labels.map(label => {
    if (labels.filter(other => other === label).length < 2) return label
    const n = (seen.get(label) ?? 0) + 1
    seen.set(label, n)
    return `${label} (${n})`
  })
}
