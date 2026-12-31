<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { t, tMeta } from '#lib/i18n/index.js'
  import { changelog } from '#lib/changelog.js'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import PageIntro from '#lib/components/PageIntro.svelte'
  import ChangelogList from '#lib/components/ChangelogList.svelte'
</script>
<MetaTags title={tMeta('support.newsTitle')} description={tMeta('support.newsIntro')} canonical={canonicalUrl('/neuerungen')} />
<div class="max-w-3xl mx-auto space-y-5 pb-6">
  <PageIntro heading={t('support.newsTitle')} />
  <p class="text-muted-foreground">{t('support.newsIntro')}</p>
  <ChangelogList entries={changelog} />
</div>
