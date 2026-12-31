// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Preview } from '@storybook/sveltekit'
import '../src/routes/layout.css'

const preview: Preview = {
  tags: ['autodocs'],
  globalTypes: {
    theme: {
      description: 'Hell oder dunkel',
      toolbar: {
        icon: 'mirror',
        dynamicTitle: true,
        items: [
          { value: 'light', title: 'Hell' },
          { value: 'dark', title: 'Dunkel' },
        ],
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [
    (story, { globals }) => {
      // Wie mode-watcher auf der Website: Klasse `dark` am <html>.
      document.documentElement.classList.toggle('dark', globals.theme === 'dark')
      document.documentElement.lang = 'de-AT'
      return story()
    },
  ],
  parameters: {
    backgrounds: { disable: true },
    options: { storySort: { order: ['Grundlagen', 'Bausteine'] } },
  },
}

export default preview
