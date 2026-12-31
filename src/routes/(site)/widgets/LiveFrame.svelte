<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Eingebettete Anzeige auf /widgets: Höhe wie auf einer Gastseite mit
  static/embed.js — nur Nachrichten der eigenen Origin aus genau diesem
  iframe (mehrere Anzeigen auf derselben Seite).
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import { EMBED_HEIGHT_MESSAGE } from '#lib/embed/framing.js'

  interface Props {
    src: string
    title: string
    /** Starthöhe, bis die Anzeige ihre Höhe meldet. */
    initialHeight: number
    eager?: boolean
  }
  let { src, title, initialHeight, eager = false }: Props = $props()

  let frame: HTMLIFrameElement | undefined = $state()
  let height = $state<number | null>(null)

  onMount(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame?.contentWindow) return
      const data = event.data as { type?: string; height?: number } | null
      if (data?.type === EMBED_HEIGHT_MESSAGE && typeof data.height === 'number' && data.height > 0) {
        height = Math.min(data.height, 2000)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  })
</script>

<iframe
  bind:this={frame}
  {src}
  {title}
  loading={eager ? 'eager' : 'lazy'}
  style:height="{height ?? initialHeight}px"
  class="block w-full border-0"
></iframe>
