<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  IncidentBody.svelte — der Text eines Vorfalls (oeffi-api ADR-0047) auf
  einer Seite.

  Die Wiener Linien führen ein Ereignis oft als mehrere Meldungen: Phasen,
  oder eine gemeinsame Meldung mit Folgemeldungen je Linie. Auf jeder dieser
  Seiten steht hier alles, was gilt, ohne weiteren Klick. Gleicher Text je
  Linie wird ein Block mit allen Linien (incidentTextBlocks), was für mehr
  Linien gilt, steht oben. Beendete stehen eingeklappt darunter, ebenfalls
  mit vollem Text. Reihenfolge wie von der API (zuerst
  gesehen zuerst). Texte kommen unübersetzt aus der API (`lang="de"`).
-->
<script lang="ts">
  import LineBadge from '#lib/components/LineBadge.svelte'
  import * as Accordion from '#lib/components/ui/accordion/index.js'
  import { formatDateTime } from '#lib/i18n/datetime.js'
  import { t } from '#lib/i18n/index.js'
  import { incidentTextBlocks, type IncidentTextBlock } from '#lib/incident.js'
  import type { Incident } from '#lib/types/index.js'

  interface Props {
    incident: Incident
  }
  let { incident }: Props = $props()

  const blocks = $derived(incidentTextBlocks(incident))
</script>

{#snippet entry(block: IncidentTextBlock, muted: boolean)}
  <div class="space-y-1.5" data-testid="incident-block">
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span class="flex flex-wrap items-center gap-1">
        {#each block.lines as line (line)}
          <LineBadge {line} size="sm" />
        {/each}
      </span>
      {#if muted && block.endedAt}
        <span class="text-xs text-muted-foreground">{t('disruption.incidentEndedAt', { time: formatDateTime(block.endedAt) })}</span>
      {:else if block.start}
        <span class="text-xs text-muted-foreground">{t('disruption.incidentSince', { time: formatDateTime(block.start) })}</span>
      {/if}
    </div>
    <p class="text-sm {muted ? 'text-muted-foreground' : ''}" lang="de">{block.text}</p>
  </div>
{/snippet}

<div class="space-y-5" data-testid="incident-body">
  {#each blocks.running as block, i (block.ids[0])}
    {#if i > 0}<hr class="border-border" />{/if}
    {@render entry(block, false)}
  {/each}

  {#if blocks.ended.length > 0}
    <Accordion.Root type="single" class="rounded-lg border border-border" data-testid="incident-ended">
      <Accordion.Item value="ended" class="border-b-0">
        <Accordion.Trigger class="px-3 py-2 text-sm hover:no-underline" level={3}>
          {t(blocks.ended.length === 1 ? 'disruption.incidentEndedOne' : 'disruption.incidentEnded', { count: blocks.ended.length })}
        </Accordion.Trigger>
        <Accordion.Content class="px-3 pb-3 space-y-5">
          {#each blocks.ended as block (block.ids[0])}
            {@render entry(block, true)}
          {/each}
        </Accordion.Content>
      </Accordion.Item>
    </Accordion.Root>
  {/if}
</div>
