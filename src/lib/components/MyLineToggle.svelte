<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Stern zum Merken einer Linie (Task E1, „Meine Linien“). Gespeichert nur im
  Browser; vor dem Hydrieren ist der Stern leer und gesperrt (ein Klick ginge
  sonst verloren), danach zeigt er den Stand.
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import Star from '@lucide/svelte/icons/star'
  import { myLines } from '#lib/stores/myLines.svelte.js'
  import { t } from '#lib/i18n/index.js'

  let { line }: { line: string } = $props()

  let mounted = $state(false)
  onMount(() => {
    myLines.load()
    mounted = true
  })
  const saved = $derived(myLines.loaded && myLines.has(line))
</script>

<button
  type="button"
  onclick={() => { myLines.load(); myLines.toggle(line) }}
  disabled={!mounted}
  aria-pressed={saved}
  title={saved ? t('myLines.remove', { line }) : t('myLines.add', { line })}
  class="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-transparent bg-control shadow-control text-sm font-medium cursor-pointer shrink-0
         hover:bg-muted/50 disabled:cursor-default disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
  data-testid="my-line-toggle"
>
  <Star class="size-4 {saved ? 'fill-amber-400 text-amber-500' : 'text-muted-foreground'}" aria-hidden="true" />
  <span>{saved ? t('myLines.saved') : t('myLines.save')}</span>
</button>
