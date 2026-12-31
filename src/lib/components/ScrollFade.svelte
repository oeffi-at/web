<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  ScrollFade.svelte — horizontal scrollbarer Streifen mit einem leichten
  Verlauf am rechten Rand, solange rechts noch etwas folgt (Filter-Pills,
  mobile Bottom-Nav). Passt alles hinein oder ist das Ende erreicht, gibt es
  weder Scrollen noch Verlauf.

  Die Farbe des Verlaufs kommt aus `fadeFrom` (CSS-Farbe, Standard die
  Seitenfarbe), damit er auf Karten und auf der schwebenden Navigation passt.
  Gemessen wird per ResizeObserver und Scroll-Event, nicht im Render-Takt.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'

  interface Props {
    children: Snippet
    /** Klassen für den scrollenden Innenbereich (z. B. `flex gap-1.5`). */
    class?: string
    /** Hintergrundfarbe, in die der Verlauf übergeht. */
    fadeFrom?: string
  }
  let { children, class: className = '', fadeFrom = 'var(--background)' }: Props = $props()

  let more = $state(false)

  function measure(node: HTMLElement) {
    const update = () => {
      more = node.scrollWidth - node.clientWidth - node.scrollLeft > 2
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    for (const child of node.children) observer.observe(child)
    node.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      node.removeEventListener('scroll', update)
    }
  }
</script>

<div class="relative min-w-0">
  <div
    {@attach measure}
    class="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden {className}"
  >
    {@render children()}
  </div>
  <div
    class="pointer-events-none absolute inset-y-0 right-0 w-10 transition-opacity duration-150
           {more ? 'opacity-100' : 'opacity-0'}"
    style="background: linear-gradient(to right, transparent, {fadeFrom});"
    aria-hidden="true"
    data-scroll-fade={more ? 'visible' : 'hidden'}
  ></div>
</div>
