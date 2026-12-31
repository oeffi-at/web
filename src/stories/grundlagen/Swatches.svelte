<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Farbtabelle für Storybook. Eigene Styles statt Tailwind-Klassen: Tailwind
  liest auch diesen Ordner und nähme neue Klassen ins CSS der Website auf.
-->
<script lang="ts">
  type Tokens = Record<string, string | { $value: string; $description?: string }>
  let { light, dark }: { light: Tokens; dark: Tokens } = $props()

  const token = (tokens: Tokens, name: string) => {
    const entry = tokens[name]
    return typeof entry === 'object' ? entry : { $value: '', $description: undefined }
  }
  /** `{color.background}` → Wert des Ziels. */
  const resolve = (tokens: Tokens, name: string): string => {
    const value = token(tokens, name).$value
    const ref = value.match(/^\{color\.(.+)\}$/)
    return ref ? resolve(tokens, ref[1]) : value
  }
  const names = $derived(Object.keys(light).filter((name) => !name.startsWith('$')))
</script>

<table>
  <thead><tr><th>Name</th><th>Hell</th><th>Dunkel</th><th>Verwendung</th></tr></thead>
  <tbody>
    {#each names as name (name)}
      <tr>
        <td><code>{name}</code></td>
        {#each [light, dark] as tokens, i (i)}
          <td><span class="swatch" style:background={resolve(tokens, name)}></span><code>{resolve(tokens, name)}</code></td>
        {/each}
        <td>{token(light, name).$description ?? ''}</td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  table { border-collapse: collapse; font-size: 0.875rem; }
  th, td { text-align: left; padding: 0.5rem 1rem 0.5rem 0; border-bottom: 1px solid var(--border); vertical-align: top; }
  code { font-size: 0.8125rem; }
  .swatch { display: inline-block; width: 2.5rem; height: 1.5rem; margin-right: 0.5rem; vertical-align: middle; border: 1px solid var(--muted-foreground); border-radius: var(--radius); }
</style>
