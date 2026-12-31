<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Ein Hilfe-Thema (#lib/help.ts): Brotkrumen zur Übersicht, Inhalt aus
  HelpArticleBody, verwandte Themen derselben Kategorie und Kontakt.
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { t, tMeta } from '#lib/i18n/index.js'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import PageIntro from '#lib/components/PageIntro.svelte'
  import HelpArticleBody from '#lib/components/help/HelpArticleBody.svelte'
  import ChevronLeft from '@lucide/svelte/icons/chevron-left'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import { helpPath, relatedArticles } from '#lib/help.js'

  let { data } = $props()
  const article = $derived(data.article)
  const related = $derived(relatedArticles(article.id))
</script>
<MetaTags
  title={tMeta(`support.${article.titleKey}`) + ' · ' + tMeta('support.title')}
  description={tMeta(`support.${article.summaryKey}`)}
  canonical={canonicalUrl(`/hilfe/${article.id}`)}
/>
<div class="max-w-3xl mx-auto space-y-5 pb-6">
  <nav aria-label="Breadcrumb">
    <a href="/hilfe" class="inline-flex min-h-11 items-center gap-1 text-sm text-link hover:underline">
      <ChevronLeft class="size-4" aria-hidden="true" />{t('support.backToHelp')}
    </a>
  </nav>
  <PageIntro heading={t(`support.${article.titleKey}`)}>
    {#snippet subline()}{t(`support.${article.summaryKey}`)}{/snippet}
  </PageIntro>

  <article class="panel">
    <HelpArticleBody id={article.id} />
  </article>

  {#if related.length > 0}
    <section aria-labelledby="verwandt" class="space-y-2">
      <h2 id="verwandt" class="text-lg font-semibold">{t('support.relatedTitle')}</h2>
      <ul class="panel">
        {#each related as other (other.id)}
          <li>
            <a href={helpPath(other.id)} class="group flex min-h-11 items-center gap-2 py-1 no-underline text-foreground">
              <span class="flex-1 min-w-0">
                <span class="block text-link group-hover:underline">{t(`support.${other.titleKey}`)}</span>
                <span class="block text-xs text-muted-foreground">{t(`support.${other.summaryKey}`)}</span>
              </span>
              <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if article.id !== 'problem-melden'}
    <section class="panel space-y-1">
      <h2 class="font-semibold">{t('support.contactTitle')}</h2>
      <p class="text-sm text-muted-foreground">{t('support.contactBody')}</p>
      <a href={helpPath('problem-melden')} class="inline-flex min-h-11 items-center text-link underline">{t('support.reportTitle')}</a>
    </section>
  {/if}
</div>
