<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import { SITE } from '#lib/site/cities.js'
  import { page } from '$app/state'
  import { t } from '#lib/i18n/index.js'
  import { STATUS_PAGE_URL } from '#lib/statusPage.js'

  let { title, description, kind = 'server' }: {
    title?: string; description?: string; kind?: 'server' | 'api'
  } = $props()
  const isApiUnavailable = $derived(kind === 'api' || (page.status === 503 &&
    ['line_route_fetch_failed', 'disruption_fetch_failed', 'monitor_station_fetch_failed'].includes(page.error?.message ?? '')))
  const isNotFound = $derived(kind !== 'api' && page.status === 404)
  const heading = $derived(title ?? t(isApiUnavailable ? 'errorPage.apiTitle' : isNotFound ? 'errorPage.pageNotFoundTitle' : 'errorPage.serverTitle'))
  const text = $derived(description ?? t(isApiUnavailable ? 'errorPage.apiText' : isNotFound ? 'errorPage.pageNotFoundText' : 'errorPage.serverText'))
</script>

<svelte:head>
  <title>{heading} – {SITE.name}</title>
  <meta name="robots" content="noindex, nofollow" />
  <meta name="description" content={text} />
  <link rel="stylesheet" href="/error.css" />
</svelte:head>

<section class="oeffi-error" aria-labelledby="error-heading">
  <div class="oeffi-error-card">
    <p class="oeffi-error-code">{isApiUnavailable && page.status < 400 ? t('errorPage.apiLabel') : t('errorPage.code', { status: page.status })}</p>
    <svg class="oeffi-error-route" viewBox="0 0 320 64" fill="none" aria-hidden="true">
  <path d="M24 32H118M202 32H296" stroke="currentColor" stroke-width="6" stroke-linecap="round" />
  <path d="M130 32H190" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 9" opacity=".35" />
  <circle cx="24" cy="32" r="9" fill="var(--error-card)" stroke="currentColor" stroke-width="5" />
  <circle cx="296" cy="32" r="9" fill="var(--error-card)" stroke="currentColor" stroke-width="5" />
  <rect x="140" y="12" width="40" height="40" rx="12" fill="var(--error-card)" stroke="currentColor" stroke-width="3" />
  <path d="M160 22V33M160 41V42" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
</svg>
    <h1 id="error-heading">{heading}</h1>
    <p class="oeffi-error-description">{text}</p>
    <div class="oeffi-error-actions">
      {#if isNotFound}
        <a class="oeffi-error-primary" href={cityHref('/')} data-sveltekit-reload>{t('errorPage.backHome')}</a>
      {:else}
        <a class="oeffi-error-primary" href={page.url.pathname + page.url.search} data-sveltekit-reload>{t('errorPage.retry')}</a>
      {/if}
    </div>
    <a class="oeffi-error-status" href={STATUS_PAGE_URL}>{t('errorPage.viewStatus')}</a>
  </div>
</section>
