<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import StatusChip from '#lib/components/StatusChip.svelte'

  const { Story } = defineMeta({
    title: 'Bausteine/Statusanzeige',
    component: StatusChip,
    parameters: {
      docs: { description: { component: 'Sagt, ob eine Meldung läuft, geplant oder beendet ist. Der Text steht immer dabei, die Farbe allein genügt nicht.\n\n**Nicht so:** in Listen mit nur laufenden Meldungen; dort reicht der rote Punkt der Meldungskarte.' } },
    },
  })
</script>

<Story name="Aktiv" args={{ status: 'active' }} />
<Story name="Geplant" args={{ status: 'planned' }} />
<Story name="Beendet" args={{ status: 'ended' }} />
