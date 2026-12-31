<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import FilterPills from '#lib/components/FilterPills.svelte'
  import { modeFilterItems } from '#lib/filterPillItems.js'
  import type { ModeBucket } from '#lib/lineModes.js'

  const { Story } = defineMeta({
    title: 'Bausteine/Filter-Pillen',
    component: FilterPills,
    parameters: {
      controls: { disable: true },
      docs: { description: { component: 'Mehrfachauswahl in einer Reihe, zum Beispiel nach Verkehrsmittel. „Alle“ hebt die Auswahl auf. Zahlen zeigen, wie viele Treffer eine Auswahl insgesamt hätte, nicht die gefilterte Menge.\n\n**Nicht so:** für Seitenwechsel oder für mehr als etwa sechs Einträge.' } },
    },
  })
  const items = modeFilterItems({ u_bahn: 3, tram: 12, bus: 8, rail: 2 })
</script>

<script lang="ts">
  let selected = $state(new Set<ModeBucket>(['tram']))
  function toggle(id: ModeBucket) {
    const next = new Set(selected)
    if (!next.delete(id)) next.add(id)
    selected = next
  }
</script>

<Story name="Mit Zahlen" asChild>
  <FilterPills {items} {selected} onToggle={toggle} onClear={() => (selected = new Set())} ariaLabel="Verkehrsmittel" showCounts />
</Story>

<Story name="Kompakt" asChild>
  <FilterPills {items} {selected} onToggle={toggle} onClear={() => (selected = new Set())} ariaLabel="Verkehrsmittel" compact />
</Story>
