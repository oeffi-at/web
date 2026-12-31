// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Erzeugt aus design/tokens/ mit `pnpm tokens`. Nicht von Hand ändern.

export const LINE = {
  'u1': '#e3000f',
  'u2': '#a862a4',
  'u3': '#ef7c00',
  'u4': '#319f49',
  'u6': '#9d6830',
  'wlb': '#595e9b',
  'tram': '#c00808',
  'bus': '#0a295d',
  'text': '#ffffff',
  'night-text': '#ffed00',
} as const

export const DARK = {
  'background': 'oklch(14.1% .005 285.823)',
  'foreground': '#f4f5f6',
  'card': '#15181c',
  'card-foreground': '#f4f5f6',
  'popover': '#181b20',
  'popover-foreground': '#f4f5f6',
  'primary': '#f4f5f6',
  'primary-foreground': '#111317',
  'secondary': 'oklch(0.274 0.006 0)',
  'secondary-foreground': '#f4f5f6',
  'muted': '#20242a',
  'muted-foreground': '#a4abb3',
  'accent': '#272c32',
  'accent-foreground': '#f4f5f6',
  'destructive': '#ff5268',
  'success': '#43b581',
  'success-foreground': '#06180F',
  'border': '#30353c',
  'control-border': '#717982',
  'input': '#383e46',
  'ring': 'oklch(0.552 0.016 0)',
  'brand': '#E31B36',
  'link': '#69bde0',
  'surface-1': 'oklch(14.1% .005 285.823)',
  'surface-2': '#1B1F25',
  'surface-3': '#262B32',
  'surface-border': '#30353c',
  'notice-construction': '#F59E0B',
  'notice-elevator': '#2DD4BF',
  'notice-stop-change': '#94A3B8',
  'notice-planned': '#60A5FA',
  'spot-warm': 'rgba(227, 27, 54, 0.16)',
  'spot-cool': 'rgba(46, 144, 194, 0.14)',
} as const
