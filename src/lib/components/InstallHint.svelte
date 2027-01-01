<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Dezenter Hinweis, öffi.at am Homescreen abzulegen — nur am Handy, nicht
  beim ersten Seitenaufruf, nach dem Wegklicken lange weg. Regeln und
  Speicherung: #lib/installHint.ts. Anleitung je Browser: /hilfe/homescreen.

  Schwebt knapp über der BottomNav statt im Seitenfluss: ein nachträglich
  eingeschobener Block würde den Inhalt verschieben (Layout Shift). Die
  Höhe der Navigation wird gemessen (`data-bottom-nav`), damit der Hinweis
  sie auch dann nicht überdeckt, wenn sie ihre Form ändert.
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import { fly } from 'svelte/transition'
  import { afterNavigate } from '$app/navigation'
  import { page } from '$app/state'
  import XIcon from '@lucide/svelte/icons/x'
  import ShareIcon from '@lucide/svelte/icons/share'
  import EllipsisVerticalIcon from '@lucide/svelte/icons/ellipsis-vertical'
  import { Button } from '#lib/components/ui/button/index.js'
  import { t } from '#lib/i18n/index.js'
  import {
    MOBILE_QUERY, SHOW_AFTER_MS,
    dismissedState, installPlatform, isHintExcludedPath, isHintSuppressed, isStandalone,
    readInstallHintState, writeInstallHintState,
    type InstallPlatform,
  } from '#lib/installHint.js'
  import pkg from '../../../package.json'

  /** Chromium-Ereignis, nicht in lib.dom.d.ts. */
  interface BeforeInstallPromptEvent extends Event {
    prompt(): Promise<void>
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
  }

  let eligible = $state(false)    // Handy, nicht installiert, nicht weggeklickt
  let ready = $state(false)       // Seitenwechsel oder Wartezeit erreicht
  let closed = $state(false)
  let platform = $state<InstallPlatform>(null)
  let deferredPrompt: BeforeInstallPromptEvent | null = null
  let bottomOffset = $state<number | null>(null)
  let reduceMotion = $state(false)

  const visible = $derived(eligible && ready && !closed && platform !== null && !isHintExcludedPath(page.url.pathname))

  // Erst nach dem ersten Seitenwechsel ('enter' ist der erste Aufruf).
  afterNavigate(({ type }) => {
    if (type !== 'enter') ready = true
  })

  function close(state = dismissedState(Date.now())) {
    closed = true
    writeInstallHintState(localStorage, state)
  }

  async function install() {
    const prompt = deferredPrompt
    if (!prompt) return
    deferredPrompt = null
    try {
      await prompt.prompt()
      const { outcome } = await prompt.userChoice
      // Abgelehnt zählt wie Wegklicken; angenommen meldet zusätzlich appinstalled.
      close(outcome === 'accepted' ? { installed: true } : undefined)
    } catch (e) {
      // Dialog nicht verfügbar (z. B. schon verbraucht): wie Wegklicken behandeln.
      console.error('beforeinstallprompt failed:', e)
      close()
    }
  }

  onMount(() => {
    const mobile = matchMedia(MOBILE_QUERY)
    reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const ua = navigator.userAgent
    const update = () => {
      eligible = mobile.matches && !isStandalone(window) && !isHintSuppressed(readInstallHintState(localStorage), Date.now())
      platform = installPlatform(ua, navigator.maxTouchPoints, deferredPrompt !== null)
    }
    update()

    const onPrompt = (event: Event) => {
      deferredPrompt = event as BeforeInstallPromptEvent
      update()
      // Browser-eigene Infoleiste nur unterdrücken, wenn unser Hinweis an
      // ihre Stelle tritt — auf Desktop, in Embeds usw. bleibt sie erhalten.
      if (eligible && !isHintExcludedPath(page.url.pathname)) event.preventDefault()
    }
    const onInstalled = () => close({ installed: true })
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    mobile.addEventListener('change', update)
    const timer = setTimeout(() => (ready = true), SHOW_AFTER_MS)

    // Abstand zur BottomNav messen (die Navigation selbst bleibt unverändert).
    const nav = document.querySelector<HTMLElement>('[data-bottom-nav]')
    const measure = () => {
      if (!nav) return
      const top = nav.getBoundingClientRect().top
      bottomOffset = top > 0 && top < window.innerHeight ? Math.round(window.innerHeight - top) : null
    }
    const observer = nav && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    if (nav) observer?.observe(nav)
    measure()
    window.addEventListener('resize', measure)

    return () => {
      clearTimeout(timer)
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      mobile.removeEventListener('change', update)
      window.removeEventListener('resize', measure)
      observer?.disconnect()
    }
  })
</script>

{#if visible}
  <aside
    aria-label={t('installHint.regionLabel')}
    class="install-hint sm:hidden fixed inset-x-3 z-30 mx-auto max-w-md
           rounded-2xl border border-border bg-surface-2/95 backdrop-blur-md shadow-lg
           flex items-start gap-3 p-3 pr-1.5"
    style:bottom={bottomOffset !== null ? `${bottomOffset + 8}px` : undefined}
    transition:fly={{ y: reduceMotion ? 0 : 16, duration: reduceMotion ? 0 : 220 }}
  >
    <img src="/favicon.svg?=v{pkg.version}" alt="" aria-hidden="true" width="40" height="40" class="size-10 shrink-0 rounded-xl border border-border" />
    <div class="min-w-0 flex-1 text-sm">
      <p class="font-semibold leading-tight">{t('installHint.title')}</p>
      {#if platform === 'prompt'}
        <p class="mt-0.5 text-muted-foreground">{t('installHint.body')}</p>
        <div class="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
          <Button size="sm" onclick={install}>{t('installHint.install')}</Button>
          <a href="/hilfe/homescreen" class="inline-flex min-h-11 items-center text-link underline">{t('installHint.howto')}</a>
        </div>
      {:else}
        <p class="mt-0.5 text-muted-foreground">
          {#if platform === 'ios'}
            {t('installHint.iosBefore')}
            <ShareIcon class="inline size-4 align-[-3px]" aria-hidden="true" />
            {t('installHint.iosAfter')}
          {:else}
            {t('installHint.androidBefore')}
            <EllipsisVerticalIcon class="inline size-4 align-[-3px]" aria-hidden="true" />
            {t('installHint.androidAfter')}
          {/if}
        </p>
        <a href="/hilfe/homescreen" class="inline-flex min-h-11 items-center text-link underline">{t('installHint.howto')}</a>
      {/if}
    </div>
    <button
      type="button"
      onclick={() => close()}
      aria-label={t('installHint.close')}
      class="size-11 shrink-0 -mt-1.5 rounded-lg flex items-center justify-center text-muted-foreground
             hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <XIcon class="size-4" aria-hidden="true" />
    </button>
  </aside>
{/if}

<style>
  /* Ohne gemessene Navigation (z. B. vor dem ersten Messen): Platz für die
     BottomNav samt Safe Area freihalten. */
  .install-hint {
    bottom: calc(4.75rem + env(safe-area-inset-bottom, 0px));
  }
</style>
