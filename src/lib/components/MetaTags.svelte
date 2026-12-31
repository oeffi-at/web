<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import pkg from '../../../package.json'
  import { PUBLIC_API_BASE } from '$app/env/public'
  import { feedUrl, FEED_MIME } from '#lib/feeds.js'
  import { tMeta } from '#lib/i18n/index.js'
  import { SITE } from '#lib/site/cities.js'
  import { THEME_COLOR } from '#lib/themeColor.js'
  interface Props {
    title: string;
    description: string;
    canonical: string;
    noindex?: boolean;
    /** 'article' for single-report pages (Google News/rich-result eligible) — default 'website' for everything else. */
    type?: 'website' | 'article';
    /** ISO-8601, required together with `type: 'article'` — maps to article:published_time. */
    publishedTime?: string;
    /** ISO-8601 — maps to article:modified_time. */
    modifiedTime?: string;
    /** maps to article:section (Kategorie/Rubrik). */
    section?: string;
    /** Absolute URL of a 1200×630 PNG share image (og:image, twitter summary_large_image). */
    image?: string;
    /** Alt text for the share image. */
    imageAlt?: string;
  }
  let { title, description, canonical, noindex = false, type = 'website', publishedTime, modifiedTime, section, image, imageAlt }: Props = $props();

  const siteName = SITE.name;
  const fullTitle = $derived(title === siteName ? title : `${title} – ${siteName}`);
</script>

<svelte:head>
  <title>{fullTitle}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={canonical} />
  {#if noindex}
    <meta name="robots" content="noindex, nofollow" />
  {/if}

  <!-- Favicon / App Icons -->
  <link rel="icon" type="image/svg+xml" href="/favicon.svg?=v{pkg.version}">
  <link rel="icon" href="/favicon.ico?=v{pkg.version}" sizes="any">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?=v{pkg.version}">
  <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?=v{pkg.version}">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?=v{pkg.version}">
  <!-- Homescreen/Web-App (Hinweis: InstallHint.svelte, Anleitung: /hilfe/homescreen) -->
  <link rel="manifest" href="/manifest.webmanifest">
  <meta name="apple-mobile-web-app-title" content="öffi.at">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <!-- Wie die Kopfzeile, nicht die Markenfarbe; Umschalten per Hand: syncThemeColor (#lib/themeColor.ts) -->
  <meta name="theme-color" media="(prefers-color-scheme: light)" content={THEME_COLOR.light}>
  <meta name="theme-color" media="(prefers-color-scheme: dark)" content={THEME_COLOR.dark}>
  <meta name="msapplication-TileColor" content="#FFFFFF">

  <!-- Backend disruption feeds (oeffi-api ADR-0036), German content only -->
  <link rel="alternate" type={FEED_MIME.rss} title={tMeta('support.feedsAlternate', { format: 'RSS' })} href={feedUrl('rss', PUBLIC_API_BASE)} />
  <link rel="alternate" type={FEED_MIME.atom} title={tMeta('support.feedsAlternate', { format: 'Atom' })} href={feedUrl('atom', PUBLIC_API_BASE)} />

  <!-- Open Graph -->
  <meta property="og:title" content={fullTitle} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={canonical} />
  <meta property="og:type" content={type} />
  <meta property="og:site_name" content={siteName} />
  <meta property="og:locale" content="de_AT" />
  {#if image}
    <meta property="og:image" content={image} />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    {#if imageAlt}<meta property="og:image:alt" content={imageAlt} />{/if}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content={image} />
  {/if}
  {#if type === 'article'}
    {#if publishedTime}<meta property="article:published_time" content={publishedTime} />{/if}
    {#if modifiedTime}<meta property="article:modified_time" content={modifiedTime} />{/if}
    {#if section}<meta property="article:section" content={section} />{/if}
  {/if}
</svelte:head>
