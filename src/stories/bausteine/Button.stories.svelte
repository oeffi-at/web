<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import { Button } from '#lib/components/ui/button/index.js'

  const { Story } = defineMeta({
    title: 'Bausteine/Button',
    component: Button,
    parameters: {
      docs: { description: { component: 'Löst eine Aktion aus. Höchstens ein `default`-Button je Bereich, alles Weitere `outline` oder `ghost`. Für einen Wechsel auf eine andere Seite `href` setzen, dann ist es ein echter Link.\n\n**Nicht so:** `destructive` für gewöhnliche Aktionen; Rot steht für Störungen und fürs Löschen.' } },
    },
  })
  const variants = ['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'] as const
  const sizes = ['xs', 'sm', 'default', 'lg'] as const
</script>

<Story name="Varianten" asChild>
  <div class="row">{#each variants as variant (variant)}<Button {variant}>{variant}</Button>{/each}</div>
</Story>

<Story name="Größen" asChild>
  <div class="row">{#each sizes as size (size)}<Button {size}>{size}</Button>{/each}</div>
</Story>

<Story name="Gesperrt" asChild>
  <Button disabled>Speichern</Button>
</Story>

<style>
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
</style>
