<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { t } from '#lib/i18n/index.js'
  import { variantLabels, visibleChoices, type VariantChoice } from '#lib/lineVariants.js'
  import HelpLink from '#lib/components/HelpLink.svelte'
  let { choices, selectedKey, onselect }: {
    choices: VariantChoice[]
    selectedKey: string
    onselect: (key: string) => void
  } = $props()
  // Reset per direction/line: the parent re-creates this component via {#key}.
  let expanded = $state(false)
  // Labels over all choices so numbering stays stable when expanding.
  const labels = $derived(new Map(variantLabels(choices, n => t('line.variantLabel', { n })).map((l, i) => [choices[i].key, l])))
  const visible = $derived(visibleChoices(choices, expanded, selectedKey))
  const hiddenCount = $derived(choices.length - visible.length)
  const grouped = $derived(visible.some(c => !c.common) && visible.some(c => c.common))
</script>
{#snippet option(choice: VariantChoice)}<option value={choice.key}>{labels.get(choice.key)}</option>{/snippet}
{#if choices.length > 1}
  <div class="mt-3 max-w-xl space-y-1">
    <p id="line-variant-hint" class="text-xs text-muted-foreground">{t('support.variantHint')} <HelpLink section="streckenvarianten" /></p>
    {#if visible.length > 1}
      <label for="line-variant" class="block text-sm font-medium">{t('support.routeVariant')}</label>
      <select id="line-variant" aria-describedby="line-variant-hint" value={selectedKey} onchange={e => onselect(e.currentTarget.value)}
        class="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring">
        {#if grouped}
          <optgroup label={t('support.variantsCommon')}>{#each visible.filter(c => c.common) as choice (choice.key)}{@render option(choice)}{/each}</optgroup>
          <optgroup label={t('support.variantsMore')}>{#each visible.filter(c => !c.common) as choice (choice.key)}{@render option(choice)}{/each}</optgroup>
        {:else}
          {#each visible as choice (choice.key)}{@render option(choice)}{/each}
        {/if}
      </select>
    {/if}
    {#if hiddenCount > 0 || expanded}
      <button type="button" aria-expanded={expanded} onclick={() => (expanded = !expanded)}
        class="inline-flex min-h-11 items-center text-sm text-link underline rounded focus-visible:outline-2 focus-visible:outline-ring">
        {expanded ? t('support.variantsShowFewer') : t('support.variantsShowAll', { count: choices.length })}
      </button>
    {/if}
  </div>
{/if}
