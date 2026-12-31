<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import { page } from '$app/state'
  import { EMBED_HEIGHT_MESSAGE } from '#lib/embed/framing.js'

  let { children } = $props()
  let root: HTMLElement

  // height=auto: natürliche Höhe an die Gastseite melden (static/embed.js
  // passt den iframe an). Nur eine Zahl, keine Inhalte — deshalb an jede
  // Origin, die Gastseite ist ja gerade unbekannt.
  onMount(() => {
    if (page.url.searchParams.get('height') !== 'auto' || window.parent === window) return
    let last = -1
    const report = () => {
      const height = Math.ceil(root.getBoundingClientRect().height)
      if (height === last) return
      last = height
      window.parent.postMessage({ type: EMBED_HEIGHT_MESSAGE, height }, '*')
    }
    const observer = new ResizeObserver(report)
    observer.observe(root)
    report()
    return () => observer.disconnect()
  })
</script>

<svelte:head>
  <!-- Einbettungen sind Anzeigen für fremde Seiten, keine eigenen Suchtreffer. -->
  <meta name="robots" content="noindex" />
</svelte:head>

<!-- main: die Anzeige ist der Hauptinhalt des iframes (axe landmark-one-main). -->
<main bind:this={root}>
  {@render children()}
</main>
