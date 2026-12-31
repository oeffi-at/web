<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import LineBadge from '#lib/components/LineBadge.svelte'

  const { Story } = defineMeta({
    title: 'Bausteine/Linien-Badge',
    component: LineBadge,
    args: { line: 'U1' },
    parameters: {
      docs: { description: { component: 'Zeigt eine Linie in ihrer Farbe. Überall verwenden, wo eine Linie genannt wird. Die Farbe kommt aus dem Liniennamen; `color` nur für Sonderfälle setzen, nie aus der API.\n\n**Nicht so:** Linienfarben für Flächen, Ränder oder Text außerhalb des Badges verwenden.' } },
    },
  })
  const ignoreContrast = { a11y: { options: { rules: { 'color-contrast': { enabled: false } } } } }
  const all = ['U1', 'U2', 'U3', 'U4', 'U6', 'WLB', '43', 'D', '13A', 'N25']
</script>

<Story name="Standard" />

<!-- Farben und weiße Schrift wie bei den Wiener Linien: U2, U3 und U4 bleiben
     bewusst unter 4,5:1 (CHANGELOG.md, „Linienfarben“). -->
<Story name="Alle Linienarten" asChild parameters={ignoreContrast}>
  <div class="row">{#each all as line (line)}<LineBadge {line} />{/each}</div>
</Story>

<Story name="Größen" asChild>
  <div class="row">{#each ['sm', 'md', 'lg', 'xl'] as const as size (size)}<LineBadge line="U6" {size} />{/each}</div>
</Story>

<Story name="Abgewählt" args={{ active: false, onclick: () => {} }} />

<style>
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
</style>
