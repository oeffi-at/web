<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import DisruptionListItem from '#lib/components/DisruptionListItem.svelte'
  import { exampleDisruption } from '../exampleDisruption.js'

  const { Story } = defineMeta({
    title: 'Bausteine/Meldungskarte',
    component: DisruptionListItem,
    parameters: {
      controls: { disable: true },
      docs: { description: { component: 'Eine Meldung in einer Liste. Die ganze Karte ist der Link zur Meldung. Der Punkt ist nur bei laufenden Störungen rot, sonst trägt er die Farbe der Meldungsart.\n\n**Nicht so:** weitere Buttons oder Links in die Karte legen, oder die Linie im Titel wiederholen.' } },
    },
  })
  const many = ['1', '2', '71', 'D', 'O', '18'].map((line) => ({ line, precision: 'line' as const }))
</script>

<Story name="Laufende Störung" asChild>
  <DisruptionListItem d={exampleDisruption()} withDescription>{#snippet meta()}seit 09:00{/snippet}</DisruptionListItem>
</Story>

<Story name="Im Akut-Block" asChild>
  <DisruptionListItem d={exampleDisruption()} variant="acute" withDescription>{#snippet meta()}seit 09:00{/snippet}</DisruptionListItem>
</Story>

<Story name="Bauarbeiten mit vielen Linien" asChild>
  <DisruptionListItem d={exampleDisruption({ kind: 'construction', title: 'Gleisbauarbeiten am Ring', impacts: many })} destructive={false} accentVar="--notice-construction" withDescription>{#snippet meta()}bis 30. Jänner{/snippet}</DisruptionListItem>
</Story>

<Story name="Aufzug in Wartung" asChild>
  <DisruptionListItem d={exampleDisruption({ kind: 'elevator', title: 'Karlsplatz', impacts: [{ line: 'U1', precision: 'stop' }], elevator_notice: 'maintenance' })} destructive={false} accentVar="--notice-elevator">{#snippet meta()}seit 09:00{/snippet}</DisruptionListItem>
</Story>

<Story name="Beendet" asChild>
  <DisruptionListItem d={exampleDisruption({ status: 'deleted', effective_end_time: '2026-01-05T09:30:00Z' })} withDescription>{#snippet meta()}09:00 bis 10:30{/snippet}</DisruptionListItem>
</Story>
