<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import light from '../../../design/tokens/color.light.json'
  import dark from '../../../design/tokens/color.dark.json'
  import Swatches from './Swatches.svelte'

  const { Story } = defineMeta({
    title: 'Grundlagen/Farben',
    component: Swatches,
    parameters: {
      controls: { disable: true },
      docs: { description: { component: 'Alle Farben aus `design/tokens/`, links hell, rechts dunkel. Im Code nie den Hexwert verwenden, sondern die Klasse (`bg-card`, `text-muted-foreground`) oder die Variable (`var(--link)`). Rot (`destructive`) ist für akute Störungen reserviert, Knöpfe und Links sind fast schwarz (`primary`, `link`). Links im Text sind unterstrichen.' } },
    },
  })
</script>

<Story name="Alle Farben" args={{ light: light.color, dark: dark.color }} />
