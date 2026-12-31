// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { StorybookConfig } from '@storybook/sveltekit'

// Storybook liest die SvelteKit-Konfiguration mit, und die verlangt eine
// API-Adresse. Die Bausteine rufen keine API auf, ein Platzhalter genügt.
process.env.PUBLIC_API_BASE ??= 'http://localhost:3000'

const config: StorybookConfig = {
  framework: '@storybook/sveltekit',
  stories: ['../src/stories/**/*.stories.svelte'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
  // Karten, Schriftpakete und App-Symbole aus static/ (über 80 MB) braucht hier
  // niemand. Als Funktion, weil das Framework den Ordner sonst selbst ergänzt.
  staticDirs: async () => [],
  core: { disableTelemetry: true },
}

export default config
