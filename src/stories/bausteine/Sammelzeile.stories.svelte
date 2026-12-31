<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import NoticeCategoryRow from '#lib/components/NoticeCategoryRow.svelte'

  const { Story } = defineMeta({
    title: 'Bausteine/Sammelzeile',
    component: NoticeCategoryRow,
    args: { label: 'Bauarbeiten', count: 12, type: 'construction', accentVar: '--notice-construction', onclick: () => {} },
    parameters: {
      docs: { description: { component: 'Fasst alle Meldungen einer Art zusammen, auf der Startseite unter „Weitere Meldungen“: Symbol, Name, Anzahl, Pfeil. Die ganze Zeile ist ein Button und öffnet die Liste dieser Meldungsart.\n\n**Nicht so:** für akute Störungen verwenden. Die stehen einzeln als Meldungskarte, Rot kommt hier nicht vor.' } },
    },
  })
  const rows = [
    { label: 'Bauarbeiten', count: 12, type: 'construction', accentVar: '--notice-construction' },
    { label: 'Aufzugsstörungen', count: 7, type: 'elevator', accentVar: '--notice-elevator' },
    { label: 'Haltestellenänderung', count: 3, type: 'stop_change', accentVar: '--notice-stop-change' },
    { label: 'Geplant', count: 5, type: 'planned', accentVar: '--notice-planned' },
  ] as const
</script>

<Story name="Standard" />

<Story name="Alle Meldungsarten" asChild>
  {#each rows as row (row.type)}<NoticeCategoryRow {...row} onclick={() => {}} />{/each}
</Story>
