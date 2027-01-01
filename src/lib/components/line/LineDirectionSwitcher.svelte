<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Handverdrahtete Buttons statt der ungenutzten ui/tabs-Primitives — echtes
  <button>, explizites aria-pressed, statt einer neuen Konvention.
-->
<script lang="ts">
  import type { MonitorLineRouteDirection } from '#lib/types/index.js'
  import { t } from '#lib/i18n/index.js'
  import { directionDisplayLabel } from '#lib/directionLabel.js'

  interface Props {
    directions: Pick<MonitorLineRouteDirection, 'code' | 'label' | 'to'>[]
    selectedCode: string
    onselect: (code: string) => void
  }

  let { directions, selectedCode, onselect }: Props = $props()
</script>

{#if directions.length > 1}
  <div
    class="inline-flex flex-wrap rounded-lg bg-muted p-1 gap-1"
    role="group"
    aria-label={t('line.directionSwitcher')}
  >
    {#each directions as direction, i (direction.code)}
      {@const active = direction.code === selectedCode}
      <button
        type="button"
        aria-pressed={active}
        onclick={() => onselect(direction.code)}
        class="min-h-11 rounded-md px-3 text-sm font-medium transition-colors
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
               {active ? 'bg-segment-active text-foreground shadow-sm font-semibold' : 'text-muted-foreground hover:text-foreground'}"
      >
        {directionDisplayLabel(direction, i, {
          towards: (to) => t('line.directionTowards', { to }),
          fallback: (n) => t('line.directionFallback', { n }),
        })}
      </button>
    {/each}
  </div>
{/if}
