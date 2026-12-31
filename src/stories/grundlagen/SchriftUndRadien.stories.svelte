<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import scale from '../../../design/tokens/scale.json'

  const { Story } = defineMeta({
    title: 'Grundlagen/Schrift, Abstände und Radien',
    parameters: {
      controls: { disable: true },
      docs: { description: { component: 'Eine Schrift für alles: Inter. Überschriften und Beschriftungen haben feste Stile (`page-title`, `section-label`, `eyebrow`), damit sie auf jeder Seite gleich aussehen. Alle Radien leiten sich vom Grundradius `--radius` ab. Dieselben Stufen bekommt die Android-App.\n\n**Nicht so:** Schriftgrößen in Pixel direkt in eine Komponente schreiben.' } },
    },
  })
  /** Einträge einer Token-Gruppe ohne `$type` und `$description`. */
  const entries = <T,>(group: object) => Object.entries(group).filter(([name]) => !name.startsWith('$')) as [string, T][]
  type TextToken = { $value: { fontSize: string; fontWeight: number; lineHeight: number; letterSpacing: string }; $description: string }
  const text = entries<TextToken>(scale.text)
  const space = entries<{ $value: string }>(scale.space)
  const radii = entries<{ $value: number }>(scale.radius)
</script>

<Story name="Schriftstile" asChild>
  <div class="samples">
    <p class="eyebrow">eyebrow: Live · Stand 14:05</p>
    <p class="page-title">page-title: Störungen</p>
    <p class="section-label">section-label: Bauarbeiten</p>
    <p>Fließtext: Die Linie U4 fährt derzeit in unregelmäßigen Abständen.</p>
  </div>
</Story>

<Story name="Textstile" asChild>
  <div class="samples">
    {#each text as [name, { $value: v, $description }] (name)}
      <div>
        <span style:font-size={v.fontSize} style:font-weight={v.fontWeight} style:line-height={v.lineHeight} style:letter-spacing={v.letterSpacing}>{$description}</span>
        <code>{name}: {parseFloat(v.fontSize) * 16} px, {v.fontWeight}</code>
      </div>
    {/each}
  </div>
</Story>

<Story name="Abstände" asChild>
  <div class="spaces">
    {#each space as [name, { $value }] (name)}<div><code>{name}</code><span style:width={$value}></span></div>{/each}
  </div>
</Story>

<Story name="Radien" asChild>
  <div class="radii">
    {#each radii as [name, { $value }] (name)}
      <div><span style:border-radius={`calc(var(--radius) * ${$value})`}></span><code>{name}</code></div>
    {/each}
  </div>
</Story>

<style>
  .samples { display: grid; gap: 1.5rem; }
  .samples div { display: grid; gap: 0.25rem; }
  .samples code { color: var(--muted-foreground); font-size: 0.75rem; }
  .spaces { display: grid; gap: 0.5rem; }
  .spaces div { display: flex; align-items: center; gap: 0.75rem; }
  .spaces code { width: 2rem; }
  .spaces span { height: 1rem; background: var(--muted-foreground); }
  .radii { display: flex; flex-wrap: wrap; gap: 1.5rem; }
  .radii div { display: grid; gap: 0.5rem; }
  .radii span { width: 5rem; height: 5rem; background: var(--surface-3); border: 1px solid var(--muted-foreground); }
</style>
