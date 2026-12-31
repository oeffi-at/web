<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  /widgets — Landingpage der einbettbaren Anzeigen: Hero mit Live-Anzeige
  vom Karlsplatz, Stil-Galerie mit dem Vorbild je Stil (Fakten aus
  docs/EMBED_STYLES.md), Vorlagen für typische Einsätze, Weg in den
  Konfigurator (/einbetten) und zu den Nutzungsbedingungen (/lizenzen).

  Vorgerendert; die Haltestelle wird erst im Browser per Name aufgelöst
  (keine fest verdrahtete ID — die IDs folgen den Stammdaten, oeffi-api
  ADR-0033). Ohne eindeutigen Treffer zeigen die Anzeigen Beispieldaten.
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { onMount } from 'svelte'
  import { mode } from 'mode-watcher'
  import ArrowRight from '@lucide/svelte/icons/arrow-right'
  import Snowflake from '@lucide/svelte/icons/snowflake'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import { Button } from '#lib/components/ui/button/index.js'
  import { resolveStoredStation } from '#lib/api/monitor.js'
  import { DEFAULT_EMBED_OPTIONS, EMBED_SIZES, embedPath, embedQuery, type EmbedStyle } from '#lib/embed/options.js'
  import { BUILDER_DEFAULTS, EMBED_PRESET_IDS, builderQuery, presetConfig, type EmbedPresetId } from '#lib/embed/config.js'
  import { EMBED_PREVIEW_PATH } from '#lib/embed/framing.js'
  import { t, tMeta } from '#lib/i18n/index.js'
  import LiveFrame from './LiveFrame.svelte'

  /** Hero-Haltestelle: Umsteigeknoten mit U-Bahn, Bim und Bus — zeigt jeden Stil. */
  const HERO_STATION = { name: 'Karlsplatz', municipality: 'Wien' }

  /** Galerie in der Reihenfolge der Anzeigergeschichte, eigene Gestaltung zuletzt. */
  const GALLERY: { style: EmbedStyle; label: string; story: string }[] = [
    { style: 'segment', label: 'embed.builder.styleSegment', story: 'embed.landing.storySegment' },
    { style: 'tram', label: 'embed.builder.styleTram', story: 'embed.landing.storyTram' },
    { style: 'led', label: 'embed.builder.styleLed', story: 'embed.landing.storyLed' },
    { style: 'modern', label: 'embed.builder.styleModern', story: 'embed.landing.storyModern' },
    { style: 'mix', label: 'embed.builder.styleMix', story: 'embed.landing.storyMix' },
    { style: 'bahnhof', label: 'embed.builder.styleBahnhof', story: 'embed.landing.storyBahnhof' },
    { style: 'flughafen', label: 'embed.builder.styleFlughafen', story: 'embed.landing.storyFlughafen' },
    { style: 'oeffi', label: 'embed.builder.styleOeffi', story: 'embed.landing.storyOeffi' },
    { style: 'epaper', label: 'embed.builder.styleEpaper', story: 'embed.landing.storyEpaper' },
  ]
  const HOUSINGS = [
    ['red', 'embed.builder.housingRed'],
    ['blue', 'embed.builder.housingBlue'],
    ['grey', 'embed.builder.housingGrey'],
  ] as const

  const PRESETS: Record<EmbedPresetId, { label: string; hint: string }> = {
    verein: { label: 'embed.builder.presetVerein', hint: 'embed.builder.presetVereinHint' },
    hotel: { label: 'embed.builder.presetHotel', hint: 'embed.builder.presetHotelHint' },
    artikel: { label: 'embed.builder.presetArtikel', hint: 'embed.builder.presetArtikelHint' },
    display: { label: 'embed.builder.presetDisplay', hint: 'embed.builder.presetDisplayHint' },
  }

  /** `undefined` = wird aufgelöst, `null` = kein eindeutiger Treffer/Fehler → Beispieldaten. */
  let stationId = $state<number | null | undefined>(undefined)

  /** Wie im Konfigurator: Farbschema der Anzeigen folgt dem Seitenmodus. */
  const theme = $derived(mode.current === 'dark' ? 'dark' : 'light')

  function boardSrc(style: EmbedStyle, rows: number | null): string | null {
    if (stationId === undefined) return null
    const query = embedQuery({ ...DEFAULT_EMBED_OPTIONS, style, rows, theme, height: 'auto' }, 'departures')
    return (stationId === null ? EMBED_PREVIEW_PATH : embedPath('departures', stationId)) + query
  }

  function builderHref(style: EmbedStyle, housing?: (typeof HOUSINGS)[number][0]): string {
    const options = { ...BUILDER_DEFAULTS, style, ...(housing ? { housing } : {}) }
    return '/einbetten' + builderQuery({ kind: 'departures', stationId: stationId ?? null, options, code: 'script' })
  }

  const presetHref = (id: EmbedPresetId) => '/einbetten' + builderQuery(presetConfig(id, stationId ?? null))
  const frameTitle = (label: string) =>
    stationId ? t('embed.landing.liveTitle', { style: t(label) }) : t('embed.landing.demoTitle', { style: t(label) })

  const heroSrc = $derived(boardSrc('mix', null))

  onMount(() => {
    resolveStoredStation(HERO_STATION)
      .then((station) => (stationId = station?.id ?? null))
      .catch((e) => {
        console.error('widgets: hero station failed:', e)
        stationId = null
      })
  })
</script>

<MetaTags title={tMeta('embed.landing.title')} description={tMeta('embed.landing.metaDescription')} canonical={canonicalUrl('/widgets')} />

<div class="max-w-6xl mx-auto space-y-10 pb-8">
  <!-- ── Hero ── -->
  <section class="hero grid items-center gap-6 rounded-2xl p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
    <div class="space-y-4">
      <p class="eyebrow">{t('embed.landing.eyebrow')}</p>
      <h1 class="page-title text-balance">{t('embed.landing.heading')}</h1>
      <p class="text-muted-foreground text-pretty max-w-xl">{t('embed.landing.lead')}</p>
      <div class="flex flex-wrap gap-2">
        <Button href={builderHref('mix')} class="min-h-11">
          {t('embed.landing.ctaPrimary')}<ArrowRight class="size-4" aria-hidden="true" />
        </Button>
        <Button href="#stile" variant="outline" class="min-h-11">{t('embed.landing.ctaStyles')}</Button>
      </div>
    </div>
    <figure class="space-y-2">
      <div class="stage rounded-xl p-3 sm:p-4" class:stage-dark={theme === 'dark'}>
        {#if heroSrc}
          <LiveFrame src={heroSrc} title={frameTitle('embed.builder.styleMix')} initialHeight={EMBED_SIZES.mix.height} eager />
        {:else}
          <div class="placeholder" style:height="{EMBED_SIZES.mix.height}px" aria-hidden="true"></div>
        {/if}
      </div>
      <figcaption class="text-xs text-muted-foreground" aria-live="polite">
        {stationId === null ? t('embed.landing.heroFallback') : t('embed.landing.heroCaption')}
      </figcaption>
    </figure>
  </section>

  <!-- ── Stil-Galerie ── -->
  <section id="stile" class="scroll-mt-6 space-y-4">
    <div class="max-w-3xl space-y-1">
      <h2 class="text-2xl font-semibold text-balance">{t('embed.landing.stylesTitle')}</h2>
      <p class="text-muted-foreground">{t('embed.landing.stylesIntro')}</p>
      <!-- Klimatisiert ist eine öffi-Ergänzung (docs/EMBED_STYLES.md), kein Merkmal der Vorbilder. -->
      <p class="flex items-start gap-1.5 text-sm text-muted-foreground" data-note="snowflake">
        <Snowflake class="size-4 shrink-0 mt-0.5" aria-hidden="true" />{t('embed.landing.snowflakeNote')}
      </p>
    </div>
    <ol class="grid gap-4 md:grid-cols-2">
      {#each GALLERY as item, i (item.style)}
        {@const src = boardSrc(item.style, 3)}
        <li class="panel flex flex-col gap-3" data-style={item.style}>
          <div class="stage rounded-lg p-2 sm:p-3" class:stage-dark={theme === 'dark'}>
            {#if src}
              <LiveFrame {src} title={frameTitle(item.label)} initialHeight={Math.round(EMBED_SIZES[item.style].height * 0.8)} />
            {:else}
              <div class="placeholder" style:height="{Math.round(EMBED_SIZES[item.style].height * 0.8)}px" aria-hidden="true"></div>
            {/if}
          </div>
          <div class="flex items-baseline gap-2">
            <span class="step" aria-hidden="true">{i + 1}</span>
            <h3 class="text-lg font-semibold">{t(item.label)}</h3>
          </div>
          <p class="text-sm text-muted-foreground text-pretty">{t(item.story)}</p>
          <div class="mt-auto flex flex-wrap items-center gap-x-4">
            <a href={builderHref(item.style)} class="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-link underline">
              {t('embed.landing.styleStart')}<ArrowRight class="size-3.5" aria-hidden="true" />
            </a>
            {#if item.style === 'tram'}
              {#each HOUSINGS as [housing, label] (housing)}
                <a href={builderHref('tram', housing)} class="inline-flex min-h-11 items-center text-xs text-link underline">{t(label)}</a>
              {/each}
            {/if}
          </div>
        </li>
      {/each}
    </ol>
  </section>

  <!-- ── Vorlagen ── -->
  <section class="space-y-4">
    <div class="max-w-3xl space-y-1">
      <h2 class="text-2xl font-semibold">{t('embed.landing.usesTitle')}</h2>
      <p class="text-muted-foreground">{t('embed.landing.usesIntro')}</p>
    </div>
    <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {#each EMBED_PRESET_IDS as id (id)}
        <li class="panel flex flex-col gap-2">
          <h3 class="font-semibold">{t(PRESETS[id].label)}</h3>
          <p class="text-sm text-muted-foreground">{t(PRESETS[id].hint)}</p>
          <a href={presetHref(id)} data-preset={id} class="mt-auto inline-flex min-h-11 items-center gap-1 text-sm font-medium text-link underline">
            {t('embed.landing.usesStart')}<ArrowRight class="size-3.5" aria-hidden="true" />
          </a>
        </li>
      {/each}
    </ul>
  </section>

  <!-- ── So geht's + Bedingungen ── -->
  <div class="grid gap-4 lg:grid-cols-2">
    <section class="panel space-y-3">
      <h2 class="text-lg font-semibold">{t('embed.landing.howTitle')}</h2>
      <ol class="space-y-2 text-sm">
        {#each ['how1', 'how2', 'how3'] as key, i (key)}
          <li class="flex gap-3"><span class="step" aria-hidden="true">{i + 1}</span><span>{t(`embed.landing.${key}`)}</span></li>
        {/each}
      </ol>
    </section>
    <section class="panel space-y-2">
      <h2 class="text-lg font-semibold">{t('embed.landing.termsTitle')}</h2>
      <p class="text-sm text-muted-foreground">{t('embed.landing.terms')}</p>
      <a href="/lizenzen#einbettungen" class="inline-flex min-h-11 items-center text-sm text-link underline">{t('embed.landing.termsLink')}</a>
    </section>
  </div>

  <!-- ── Abschluss-CTA ── -->
  <section class="panel flex flex-wrap items-center justify-between gap-4">
    <div>
      <h2 class="text-lg font-semibold">{t('embed.landing.ctaTitle')}</h2>
      <p class="text-sm text-muted-foreground">{t('embed.landing.ctaText')}</p>
    </div>
    <Button href={builderHref('mix')} class="min-h-11">
      {t('embed.landing.ctaPrimary')}<ArrowRight class="size-4" aria-hidden="true" />
    </Button>
  </section>
</div>

<style>
  .hero {
    background:
      radial-gradient(120% 140% at 100% 0%, color-mix(in oklab, #e2001a 10%, transparent), transparent 60%),
      var(--card);
    border: 1px solid var(--border);
  }
  /* „Wand" hinter den Anzeigen wie im Konfigurator, damit jeder Stil wie montiert wirkt. */
  .stage {
    background:
      radial-gradient(circle at 1px 1px, color-mix(in oklab, var(--foreground) 12%, transparent) 1px, transparent 0) 0 0 / 14px 14px,
      var(--muted);
  }
  .stage.stage-dark {
    background:
      radial-gradient(circle at 1px 1px, rgba(255, 255, 255, 0.08) 1px, transparent 0) 0 0 / 14px 14px,
      #15181c;
  }
  .stage :global(iframe) {
    box-shadow: 0 10px 30px -12px rgba(0, 0, 0, 0.45);
  }
  .placeholder {
    border-radius: 6px;
    background: color-mix(in oklab, var(--foreground) 8%, transparent);
  }
  @media (prefers-reduced-motion: no-preference) {
    .placeholder {
      animation: pulse 1.6s ease-in-out infinite;
    }
  }
  @keyframes pulse {
    50% {
      opacity: 0.5;
    }
  }
  .step {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 999px;
    background: var(--muted);
    font-size: 0.75rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
</style>
