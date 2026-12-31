<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import Rss from '@lucide/svelte/icons/rss'
  import { PUBLIC_API_BASE } from '$app/env/public'
  import { t, tMeta } from '#lib/i18n/index.js'
  import { feedUrl, FEED_MIME, type FeedFormat } from '#lib/feeds.js'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import PageIntro from '#lib/components/PageIntro.svelte'
  const formats: { format: FeedFormat; name: string }[] = [
    { format: 'rss', name: 'RSS 2.0' },
    { format: 'atom', name: 'Atom 1.0' },
  ]
</script>
<MetaTags title={tMeta('support.feedsTitle')} description={tMeta('support.feedsIntro')} canonical={canonicalUrl('/feeds')} />
<div class="max-w-3xl mx-auto space-y-5 pb-6">
  <PageIntro heading={t('support.feedsTitle')} />
  <p class="text-muted-foreground">{t('support.feedsIntro')}</p>
  <ul class="space-y-3">
    {#each formats as { format, name } (format)}
      {@const href = feedUrl(format, PUBLIC_API_BASE)}
      <li class="panel space-y-2">
        <h2 class="flex items-center gap-2 text-lg font-semibold"><Rss class="size-4 text-muted-foreground" aria-hidden="true" />{name}</h2>
        <a {href} type={FEED_MIME[format]} class="inline-flex min-h-11 items-center text-link underline">{t('support.feedsOpen', { format: name })}</a>
        <p class="text-sm text-muted-foreground">{t('support.feedsAddress')}: <code class="break-all select-all">{href}</code></p>
      </li>
    {/each}
  </ul>
  <section class="panel space-y-2">
    <h2 class="text-lg font-semibold">{t('support.feedsContentTitle')}</h2>
    <p>{t('support.feedsContent')}</p>
    <p class="text-sm text-muted-foreground">{t('support.feedsReader')}</p>
  </section>
  <p class="text-sm text-muted-foreground">{t('support.embedHelp')} <a href="/einbetten" class="text-link underline">{t('support.embedAction')}</a></p>
</div>
