<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  LinePicker.svelte — Linienauswahl für den Einbett-Konfigurator: gewählte
  Linien als Chips, Eingabefeld mit Vorschlägen (↑/↓/Enter, Komma oder
  Leerzeichen übernimmt, Rücktaste entfernt die letzte). Ungültige Linien
  bleiben sichtbar und rot markiert, statt stillschweigend zu verschwinden —
  die Begründung zeigt der Aufrufer darunter.
-->
<script lang="ts">
  import X from '@lucide/svelte/icons/x'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    id: string
    value: string[]
    /** Vorschläge in Anzeige-Reihenfolge. */
    suggestions: string[]
    /** Linien, die rot markiert werden. */
    invalid?: ReadonlySet<string>
    describedby?: string
  }

  let { id, value = $bindable([]), suggestions, invalid = new Set(), describedby }: Props = $props()

  let query = $state('')
  let open = $state(false)
  let active = $state(0)
  let input: HTMLInputElement | undefined = $state()

  const normalized = $derived(query.trim().toUpperCase())
  const matches = $derived(
    suggestions
      .filter((s) => !value.includes(s) && (normalized === '' || s.toUpperCase().startsWith(normalized)))
      .slice(0, 12),
  )

  function add(raw: string) {
    const line = raw.trim().toUpperCase()
    if (line && /^[A-Z0-9]{1,6}$/.test(line) && !value.includes(line)) value = [...value, line]
    query = ''
    active = 0
  }

  function remove(line: string) {
    value = value.filter((l) => l !== line)
    input?.focus()
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      open = true
      active = Math.min(active + 1, Math.max(0, matches.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      active = Math.max(active - 1, 0)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      // Exakter Treffer vor markiertem Vorschlag: „1" soll 1 werden, nicht 10.
      const exact = suggestions.find((s) => s.toUpperCase() === normalized)
      if (exact) add(exact)
      else if (open && matches[active]) add(matches[active])
      else if (normalized) add(normalized)
    } else if (e.key === ',' || e.key === ' ') {
      e.preventDefault()
      if (normalized) add(normalized)
    } else if (e.key === 'Backspace' && query === '' && value.length > 0) {
      value = value.slice(0, -1)
    } else if (e.key === 'Escape') {
      open = false
    }
  }
</script>

<div class="relative">
  <div
    class="flex min-h-11 flex-wrap items-center gap-1.5 rounded-3xl bg-control shadow-control px-2 py-1.5 focus-within:ring-3 focus-within:ring-ring/30"
  >
    {#each value as line (line)}
      <span
        class="inline-flex items-center gap-0.5 rounded-md pr-0.5 {invalid.has(line) ? 'ring-2 ring-destructive' : ''}"
      >
        <LineBadge {line} size="sm" />
        <button
          type="button"
          onclick={() => remove(line)}
          class="inline-flex size-6 items-center justify-center rounded text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          aria-label={t('embed.builder.linesRemove', { line })}
        >
          <X class="size-3.5" aria-hidden="true" />
        </button>
      </span>
    {/each}
    <input
      bind:this={input}
      {id}
      type="text"
      role="combobox"
      aria-expanded={open && matches.length > 0}
      aria-controls="{id}-list"
      aria-autocomplete="list"
      aria-activedescendant={open && matches[active] ? `${id}-opt-${matches[active]}` : undefined}
      aria-describedby={describedby}
      autocomplete="off"
      autocapitalize="characters"
      spellcheck="false"
      placeholder={value.length === 0 ? t('embed.builder.linesPlaceholder') : ''}
      bind:value={query}
      oninput={() => {
        open = true
        active = 0
        // Eingefügte Listen („U1, U4") direkt übernehmen.
        if (/[,\s]/.test(query)) {
          const parts = query.split(/[,\s]+/)
          const rest = parts.pop() ?? ''
          for (const part of parts) add(part)
          query = rest
        }
      }}
      onfocus={() => (open = true)}
      onblur={() => {
        open = false
        if (normalized) add(normalized)
      }}
      {onkeydown}
      class="min-w-24 flex-1 bg-transparent px-1 text-base outline-none md:text-sm placeholder:text-muted-foreground"
    />
  </div>

  {#if open && matches.length > 0}
    <ul
      id="{id}-list"
      role="listbox"
      class="absolute z-20 mt-1 flex max-h-56 w-full flex-wrap gap-1.5 overflow-auto rounded-lg border bg-popover p-2 shadow-lg"
    >
      {#each matches as line, i (line)}
        <li id="{id}-opt-{line}" role="option" aria-selected={i === active}>
          <button
            type="button"
            tabindex="-1"
            onmousedown={(e) => {
              e.preventDefault()
              add(line)
            }}
            class="rounded-md p-0.5 {i === active ? 'ring-2 ring-ring' : ''}"
          >
            <LineBadge {line} size="md" />
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>
