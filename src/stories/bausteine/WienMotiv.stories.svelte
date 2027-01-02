<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import WienMotiv from '#lib/components/WienMotiv.svelte'

  const { Story } = defineMeta({
    title: 'Bausteine/Wien-Motiv',
    component: WienMotiv,
    parameters: {
      docs: { description: { component: 'Himmel, Skyline und Flexity im Kopf der Startseite, im dunklen Aussehen bei Nacht. Reine Dekoration, darüber stehen Stand und Seitentitel.\n\n**Nicht so:** auf Unterseiten, hinter Karten oder mit kleinem grauem Text auf dem Himmel.' } },
    },
  })
</script>

<Story name="Startseite">
  {#snippet template()}
    <div style:overflow="hidden">
      <WienMotiv><h1 class="page-title pt-3 pb-3">Aktuelle Störungen in Wien</h1></WienMotiv>
    </div>
  {/snippet}
</Story>
