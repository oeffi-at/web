<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  /hilfe — Übersicht der Hilfe: Suche, häufige Aufgaben mit dem Weg zur
  passenden Seite, alle Themen nach Kategorien (#lib/help.ts) und Kontakt.
  Jedes Thema hat eine eigene Seite (/hilfe/[artikel]). Alte Links auf die
  frühere einseitige Hilfe (/hilfe#streckenvarianten, auch mit ?meldung=…)
  leitet die Übersicht auf das Thema um.
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { siteHref } from '#lib/site/current.js'
  import { onMount } from 'svelte'
  import { goto } from '$app/navigation'
  import { t, tMeta } from '#lib/i18n/index.js'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import PageIntro from '#lib/components/PageIntro.svelte'
  import { Input } from '#lib/components/ui/input/index.js'
  import Search from '@lucide/svelte/icons/search'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import { STATUS_PAGE_URL } from '#lib/statusPage.js'
  import { HELP_ARTICLES, HELP_CATEGORIES, helpPath, helpSearchKeys, legacyHelpPath, matchesHelpQuery } from '#lib/help.js'

  /** Aufgabe → Seite, dazu das passende Hilfethema (null = die Seite selbst ist die Hilfe). */
  const tasks = [
    ['/abfahrtsmonitor', 'taskDepartures', 'abfahrten'],
    ['/', 'taskNotices', 'stoerungen'],
    ['/linien', 'taskLines', 'streckenvarianten'],
    ['/archiv', 'taskArchive', null],
    ['/feeds', 'taskFeeds', null],
    ['/einbetten', 'taskEmbed', 'einbetten'],
    [STATUS_PAGE_URL, 'taskStatus', 'datenherkunft'],
    ['/hilfe/problem-melden', 'taskReport', null],
  ] as const

  const CATEGORY_LABEL = {
    unterwegs: 'support.categoryUnterwegs',
    meldungen: 'support.categoryMeldungen',
    daten: 'support.categoryDaten',
    einbetten: 'support.categoryEinbetten',
    kontakt: 'support.categoryKontakt',
  } as const

  let query = $state('')
  const matches = $derived(
    HELP_ARTICLES.filter((a) =>
      matchesHelpQuery(query, t(`support.${a.titleKey}`), t(`support.${a.summaryKey}`), ...helpSearchKeys(a.id).map((key) => t(`support.${key}`))),
    ),
  )

  // Beim Laden und bei einem Ankerwechsel auf derselben Seite (kein Neuladen).
  function redirectLegacyAnchor() {
    const target = legacyHelpPath(location.hash, location.search)
    if (target) goto(target, { replace: true })
  }
  onMount(() => {
    redirectLegacyAnchor()
    window.addEventListener('hashchange', redirectLegacyAnchor)
    return () => window.removeEventListener('hashchange', redirectLegacyAnchor)
  })
</script>
<MetaTags title={tMeta('support.title')} description={tMeta('support.intro')} canonical={canonicalUrl('/hilfe')} />
<div class="max-w-3xl mx-auto space-y-5 pb-5">
  <PageIntro heading={t('support.title')} />
  <p class="text-muted-foreground">{t('support.intro')}</p>

  <div class="relative">
    <label for="help-search" class="sr-only">{t('support.searchLabel')}</label>
    <Search class="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" aria-hidden="true" />
    <Input id="help-search" type="search" bind:value={query} placeholder={t('support.searchPlaceholder')} autocomplete="off" class="pl-9 h-11" />
  </div>

  {#if query.trim()}
    <section aria-live="polite" class="space-y-2">
      {#each matches as article (article.id)}
        <a href={helpPath(article.id)} class="panel flex items-center gap-3 no-underline text-foreground hover:bg-muted/60">
          <span class="flex-1 min-w-0">
            <span class="block font-semibold">{t(`support.${article.titleKey}`)}</span>
            <span class="block text-sm text-muted-foreground">{t(`support.${article.summaryKey}`)}</span>
          </span>
          <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </a>
      {:else}
        <p class="text-muted-foreground">{t('support.searchEmpty')}</p>
      {/each}
    </section>
  {:else}
    <section aria-labelledby="aufgaben" class="space-y-3">
      <h2 id="aufgaben" class="text-lg font-semibold">{t('support.tasksTitle')}</h2>
      <ul class="grid gap-2 sm:grid-cols-2">
        {#each tasks as [href, key, help] (key)}
          <li class="panel flex flex-col gap-1">
            <a href={siteHref(href)} class="-my-2 inline-flex min-h-11 items-center font-semibold text-link hover:underline">{t(`support.${key}`)}</a>
            <p class="text-sm text-muted-foreground">{t(`support.${key}Text`)}</p>
            {#if help}<a href={helpPath(help)} class="-mb-3 inline-flex min-h-11 items-center self-start text-xs text-link underline">{t('support.tasksHelp')}</a>{/if}
          </li>
        {/each}
      </ul>
    </section>

    <section aria-labelledby="themen" class="space-y-5">
      <h2 id="themen" class="text-lg font-semibold">{t('support.topicsTitle')}</h2>
      <div class="grid gap-5 sm:grid-cols-2">
        {#each HELP_CATEGORIES as category (category)}
          <div class="panel space-y-1">
            <h3 class="font-semibold">{t(CATEGORY_LABEL[category])}</h3>
            <ul>
              {#each HELP_ARTICLES.filter((a) => a.category === category) as article (article.id)}
                <li>
                  <a href={helpPath(article.id)} class="group flex min-h-11 items-center gap-2 py-1 no-underline text-foreground">
                    <span class="flex-1 min-w-0">
                      <span class="block text-link group-hover:underline">{t(`support.${article.titleKey}`)}</span>
                      <span class="block text-xs text-muted-foreground">{t(`support.${article.summaryKey}`)}</span>
                    </span>
                    <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </a>
                </li>
              {/each}
            </ul>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <section class="panel space-y-1">
    <h2 class="font-semibold">{t('support.contactTitle')}</h2>
    <p class="text-sm text-muted-foreground">{t('support.contactBody')}</p>
    <a href={helpPath('problem-melden')} class="-mb-2 inline-flex min-h-11 items-center text-link underline">{t('support.reportTitle')}</a>
  </section>
</div>
