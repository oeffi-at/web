<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { currentPath, siteHref } from '#lib/site/current.js'
  import { t } from '#lib/i18n/index.js'
  import { NAV_ITEMS } from '#lib/navItems.js'
  import ScrollFade from './ScrollFade.svelte'

  const navItems = $derived(
    NAV_ITEMS.map(item => ({
      ...item,
      href: siteHref(item.href),
      active: currentPath() === item.href ||
        (item.href === '/abfahrtsmonitor' && currentPath().startsWith('/haltestelle/')),
    })),
  )
</script>

<!-- Nur mobil: ab `sm` übernimmt die Header-Navigation (+layout.svelte).
     Schwebend und abgerundet über dem Inhalt, horizontal scrollbar wie die
     Filter-Pills: passt nicht alles hinein, zeigt ein Verlauf am rechten
     Rand, dass es weitergeht (ScrollFade). Passt alles hinein (breitere
     Handys), ist die Leiste nur so breit wie ihre Einträge und steht mittig,
     statt rechts eine leere Fläche zu lassen. Der aktive Eintrag ist eine
     ruhige Pill, Rot bleibt den Störungen vorbehalten. `data-bottom-nav` misst der Homescreen-Hinweis, um nicht
     darüber zu liegen. -->
<nav data-bottom-nav
  aria-label={t('nav.label')}
  class="sm:hidden fixed z-40 left-3 right-3 mx-auto w-fit max-w-[calc(100%-1.5rem)]
         bottom-[calc(env(safe-area-inset-bottom,0px)+0.5rem)]
         rounded-full bg-floating backdrop-blur-md shadow-floating overflow-hidden"
>
  <ScrollFade class="flex items-stretch gap-1 p-1" fadeFrom="var(--card)">
    {#each navItems as { href, active, label, Icon, openShape } (href)}
      <a
        {href}
        aria-current={active ? 'page' : undefined}
        class="flex flex-col items-center justify-center gap-[3px] no-underline shrink-0
               min-h-12 w-[4.6rem] px-1 py-1 transition-colors rounded-full
               focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring
               {active ? 'text-foreground font-semibold bg-muted' : 'text-muted-foreground'}"
      >
        <Icon class="size-[22px] {active && !openShape ? 'icon-tint' : ''}" aria-hidden="true" />
        <span class="max-w-full truncate text-xs font-medium">{label()}</span>
      </a>
    {/each}
  </ScrollFade>
</nav>

<!-- Platzhalter, damit der Inhalt nicht unter der schwebenden Navigation verschwindet — nur mobil. -->
<div class="h-[calc(5.25rem+env(safe-area-inset-bottom,0px))] sm:h-0 shrink-0"></div>
