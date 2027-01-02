<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Rechte Spalte der Startseite ab `lg`: die gewählte Meldung mit demselben
  Inhalt wie ihre Seite (/stoerung/[id], `embedded`). Daten und Code der Seite
  lädt erst der Browser und nur, wenn die Spalte sichtbar ist (`load`); am
  Handy kostet sie nichts. Bis dahin hält ein Platzhalter die Breite.
-->
<script lang="ts">
  import { preloadData } from '$app/navigation'
  import { page } from '$app/state'
  import { untrack } from 'svelte'
  import { cityHref } from '#lib/site/current.js'
  import { t } from '#lib/i18n/index.js'
  import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right'
  import type { Component, ComponentProps } from 'svelte'
  import type MeldungPage from '../stoerung/[id]/+page.svelte'

  interface Props {
    id: string
    /** `last_changed_at` der Meldung: ändert es sich, lädt die Spalte neu. */
    stamp: string
    load: boolean
  }
  let { id, stamp, load }: Props = $props()

  type PageProps = ComponentProps<typeof MeldungPage>
  let shown = $state.raw<{ id: string; View: Component<PageProps>; data: PageProps['data'] } | null>(null)
  let failedId = $state<string | null>(null)
  let pane = $state<HTMLElement>()

  const href = $derived(cityHref(`/stoerung/${encodeURIComponent(id)}`))

  async function fetchNotice(url: string) {
    const [{ default: View }, first] = await Promise.all([import('../stoerung/[id]/+page.svelte'), preloadData(url)])
    // Zusammengelegte Meldungen leiten auf die gültige weiter.
    const result = first.type === 'redirect' ? await preloadData(first.location) : first
    if (result.type !== 'loaded' || result.status !== 200) throw new Error(`notice: ${result.type} ${result.status}`)
    return { View, data: result.data as PageProps['data'] }
  }

  $effect(() => {
    if (!load) return
    const wanted = id
    let stale = false
    failedId = null
    // Der Stand in der Adresse umgeht den Zwischenspeicher von preloadData, wenn sich die Meldung geändert hat.
    const url = untrack(() => shown?.id) === wanted ? `${href}?stand=${encodeURIComponent(stamp)}` : href
    fetchNotice(url).then(
      (result) => {
        if (stale) return
        if (shown?.id !== wanted) pane?.scrollTo({ top: 0 })
        shown = { id: wanted, ...result }
      },
      (e) => {
        if (stale) return
        console.error('notice pane failed:', e)
        if (shown?.id !== wanted) failedId = wanted
      },
    )
    return () => (stale = true)
  })
</script>

<!-- Scrollt für sich und bleibt beim Scrollen der Liste stehen, unter der
     kompakten Filterleiste (h-11). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<section
  bind:this={pane}
  class="panel-large hidden lg:block lg:sticky lg:top-14 max-h-[calc(100dvh-4.5rem)] min-h-96 overflow-y-auto overscroll-contain
         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
  aria-label={t('home.paneLabel')}
  aria-busy={load && shown?.id !== id && failedId !== id}
  tabindex="0"
  data-testid="notice-pane"
>
  {#if failedId === id}
    <p class="m-0 text-sm text-muted-foreground">{t('home.paneFailed')}</p>
    <a class="mt-3 inline-flex min-h-11 items-center gap-1 text-sm text-link" {href} data-own-page>{t('home.paneOpen')}<ArrowUpRight class="size-4" aria-hidden="true" /></a>
  {:else if shown?.id === id}
    {#key shown.id}
      <shown.View data={shown.data} params={page.params as PageProps['params']} embedded />
    {/key}
  {:else}
    <div class="space-y-3" aria-hidden="true">
      <div class="h-7 w-24 rounded-md bg-muted animate-pulse"></div>
      <div class="h-8 w-2/3 rounded-md bg-muted animate-pulse"></div>
      <div class="h-40 rounded-lg bg-surface-inset"></div>
    </div>
  {/if}
</section>
