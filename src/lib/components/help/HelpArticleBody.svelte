<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Inhalt eines Hilfe-Themas (/hilfe/<id>). Inhalte nur aus belegtem
  Verhalten: Aktualisierung 20 s (StationMonitor) bzw. 30 s (live.ts),
  Klima/Barrierefrei laut Wiener Linien (oeffi-api
  monitor-realtime-mapping), Quellen wie /lizenzen.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import { CITY_PATHS, SITE } from '#lib/site/cities.js'
  import { t } from '#lib/i18n/index.js'
  import { STATUS_PAGE_URL } from '#lib/statusPage.js'
  import NoticeTypeIcon from '#lib/components/NoticeTypeIcon.svelte'
  import ReportProblem from '#lib/components/ReportProblem.svelte'
  import { NOTICE_GROUP_ORDER } from '#lib/noticeGroups.js'

  let { id }: { id: string } = $props()

  // Dieselben Listen wie die Suche der Übersicht (helpSearchKeys).
  import { DEPARTURE_FAQ as departureFaq, EMBED_FAQ as embedFaq, FAQ as faq, GLOSSARY as glossary, GOOGLE_STEPS as googleSteps, HOMESCREEN_BROWSERS as homescreenBrowsers, SOURCES as sources } from '#lib/help.js'

  /** Adresse, unter der Google die Seite führt: `wien.öffi.at`, nach dem Umzug `öffi.at`. */
  const siteAddress = SITE.origin.slice('https://'.length)
</script>
<div class="space-y-3">
  {#if id === 'verkehrsdaten'}
    <p>{t('support.trafficBody')}</p><p>{t('support.trafficDelay')}</p>
    <p>{t('support.feedsHelp')} <a href="/feeds" class="text-link underline">{t('support.feedsTitle')}</a></p>
    <p>{t('support.embedHelp')} <a href="/hilfe/einbetten" class="text-link underline">{t('support.embedTitle')}</a></p>
  {:else if id === 'datenherkunft'}
    <p>{t('support.sourcesIntro')}</p>
    <dl class="space-y-2">
      {#each sources as source}<div><dt class="font-medium">{t(`support.source${source}`)}</dt><dd class="text-sm text-muted-foreground">{t(`support.source${source}Text`)}</dd></div>{/each}
    </dl>
    <p>{t('support.sourcesChain')}</p>
    <p>{t('support.sourcesFreshness')}</p>
    <div class="flex flex-wrap gap-x-5">
      <a href={STATUS_PAGE_URL} class="inline-flex min-h-11 items-center text-link underline">{t('support.sourcesStatusLink')}</a>
      <a href="/lizenzen#datenquellen" class="inline-flex min-h-11 items-center text-link underline">{t('support.sourcesLicenseLink')}</a>
    </div>
  {:else if id === 'abfahrten'}
    <dl class="space-y-3">
      {#each departureFaq as item}<div><dt class="font-medium">{t(`support.departures${item}Q`)}</dt><dd class="mt-1 text-sm text-muted-foreground">{t(`support.departures${item}A`)}</dd></div>{/each}
    </dl>
  {:else if id === 'stoerungen'}
    <p>{t('support.noticesBody')}</p>
    <dl class="space-y-3">
      {#each NOTICE_GROUP_ORDER as type}<div><dt><NoticeTypeIcon {type} showLabel /></dt><dd class="mt-1 text-sm text-muted-foreground">{t(`support.${type}`)}</dd></div>{/each}
    </dl>
    <p>{t('support.statusBody')}</p>
  {:else if id === 'streckenvarianten'}
    <p>{t('support.variantsBody')}</p><p>{t('support.variantsDetails')}</p>
  {:else if id === 'uebersetzungen'}
    <p>{t('support.translationsBody')}</p><p>{t('support.translationsDetails')}</p>
  {:else if id === 'statistik-hinweise'}
    <p><strong>{t('support.statsNotesFanoutHead')}</strong> {t('support.statsNotesFanoutBody')}</p>
    <p><strong>{t('support.statsNotesJuneHead')}</strong> {t('support.statsNotesJuneBody')}</p>
  {:else if id === 'in-der-naehe'}
    <p>{t('support.nearbyBody')}</p><p>{t('support.nearbyDetails')}</p>
  {:else if id === 'einbetten'}
    <dl class="space-y-3">
      {#each embedFaq as key}<div><dt class="font-medium">{t(`support.embed${key}Q`)}</dt><dd class="mt-1 text-sm text-muted-foreground">{t(`support.embed${key}A`)}</dd></div>{/each}
    </dl>
    <div class="flex flex-wrap gap-x-5">
      <a href="/einbetten" class="inline-flex min-h-11 items-center text-link underline">{t('support.embedAction')}</a>
      <a href="/widgets" class="inline-flex min-h-11 items-center text-link underline">{t('embed.builder.galleryLink')}</a>
      <a href="/lizenzen#einbettungen" class="inline-flex min-h-11 items-center text-link underline">{t('support.embedTerms')}</a>
    </div>
  {:else if id === 'faq'}
    <dl class="space-y-3">
      {#each faq as item}<div><dt class="font-medium">{t(`support.faq${item}Q`)}</dt><dd class="mt-1 text-sm text-muted-foreground">{t(`support.faq${item}A`)}{#if item === 'Ended'} <a href={cityHref('/archiv')} class="text-link underline">{t('support.faqEndedLink')}</a>{/if}</dd></div>{/each}
    </dl>
  {:else if id === 'glossar'}
    <dl class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {#each glossary as term}<div><dt class="font-medium">{t(`support.term${term}`)}</dt><dd class="text-sm text-muted-foreground">{t(`support.term${term}Text`)}</dd></div>{/each}
    </dl>
  {:else if id === 'problem-melden'}
    <ReportProblem />
  {:else if id === 'andere-staedte'}
    <p>{t('support.citiesOpen')}</p>
    <p>{t('support.citiesVienna')}</p>
    <p>{t('support.citiesOthers')}</p>
    <p>{t('support.citiesFuture')}</p>
    <a href="/hilfe/datenherkunft" class="inline-flex min-h-11 items-center text-link underline">{t('support.citiesSourcesLink')}</a>
  {:else if id === 'meine-linien'}
    <p>{t('support.myLinesBody')}</p>
    <p>{t('support.myLinesStorage')}</p>
    <p>{t('support.myLinesTransfer')} <a href="/einstellungen" class="text-link underline">{t('settings.heading')}</a></p>
  {:else if id === 'google'}
    <p>{t('support.googleBody', { address: siteAddress })}</p>
    <ol class="list-decimal space-y-1 pl-5">
      {#each googleSteps as step}<li>{t(`support.${step}`, { address: siteAddress })}</li>{/each}
    </ol>
    <a href="https://www.google.com/preferences/source" rel="noopener noreferrer" class="inline-flex min-h-11 items-center text-link underline">{t('support.googleAction')}</a>
    <p class="text-sm text-muted-foreground">{t('support.googleNote', { address: siteAddress })}</p>
  {:else if id === 'homescreen'}
    <p>{t('support.homescreenIntro')}</p>
    <dl class="space-y-3">
      {#each homescreenBrowsers as browser}<div><dt class="font-medium">{t(`support.homescreen${browser}Title`)}</dt><dd class="mt-1 text-sm text-muted-foreground">{t(`support.homescreen${browser}Text`)}</dd></div>{/each}
      <div><dt class="font-medium">{t('support.homescreenRemoveTitle')}</dt><dd class="mt-1 text-sm text-muted-foreground">{t('support.homescreenRemoveText')}</dd></div>
    </dl>
    {#if CITY_PATHS}<p>{t('support.homescreenMoved')}</p>{/if}
    <p class="text-sm text-muted-foreground">{t('support.homescreenStorage')} {t('support.homescreenNote')}</p>
  {/if}
</div>
