<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Neuerungen als vertikale Zeitleiste im Stil des Linienverlaufs
  (LineRouteStop.svelte): eine durchgehende Linie in Markenfarbe, je Tag
  eine „Station" mit Punkt, daneben eine Karte mit allen Neuerungen dieses
  Tages. Neueste und älteste Station sind wie Endstationen größer.
-->
<script lang="ts">
  import { getLocale, t } from '#lib/i18n/index.js'
  import { siteHref } from '#lib/site/current.js'
  import { groupByDay, changelogDate, type ChangelogEntry } from '#lib/changelog.js'
  let { entries }: { entries: readonly ChangelogEntry[] } = $props()
  const language = $derived(getLocale() === 'en' ? 'en' : 'de')
  const days = $derived(groupByDay(entries))
</script>
{#if days.length > 0}
  <ol class="timeline">
    {#each days as day, i (day.date)}
      <li class="stop" class:terminus={i === 0 || i === days.length - 1}>
        <span class="dot" aria-hidden="true"></span>
        <h2 class="text-base font-bold leading-snug pt-0.5">
          <time datetime={day.date}>{changelogDate(day.date, getLocale())}</time>
        </h2>
        <article class="panel mt-2 divide-y divide-border">
          {#each day.entries as entry, j (j)}
            <section class="space-y-2 py-3 first:pt-0 last:pb-0">
              <h3 class="text-lg font-semibold">{entry.title[language]}</h3>
              <ul class="list-disc pl-5 space-y-1">{#each entry.changes[language] as change}<li>{change}</li>{/each}</ul>
              {#if entry.href}<a href={siteHref(entry.href)} class="inline-flex min-h-11 items-center text-link underline">{t('support.learnMore')}</a>{/if}
            </section>
          {/each}
        </article>
      </li>
    {/each}
  </ol>
{:else}<p class="text-muted-foreground">{t('support.newsEmpty')}</p>{/if}

<style>
  .timeline {
    --track: var(--brand);
    --axis: 9px;
    list-style: none;
    margin: 0;
    padding: 0 0 0 30px;
  }
  .stop {
    position: relative;
    padding-bottom: 1.75rem;
  }
  .stop:last-child {
    padding-bottom: 0;
  }
  /* Achse je Station in zwei Hälften wie im Linienverlauf: vor und nach dem Punkt. */
  .stop::before,
  .stop::after {
    content: '';
    position: absolute;
    left: calc(var(--axis) - 30px - 2px);
    width: 4px;
    background: var(--track);
  }
  .stop::before {
    top: 0;
    height: 0.75rem;
  }
  .stop::after {
    top: 0.75rem;
    bottom: 0;
  }
  .stop:first-child::before,
  .stop:last-child::after {
    display: none;
  }
  .dot {
    position: absolute;
    left: calc(var(--axis) - 30px - 7px);
    top: calc(0.75rem - 7px);
    width: 14px;
    height: 14px;
    border-radius: 9999px;
    background: var(--background);
    border: 3px solid var(--track);
    z-index: 1;
  }
  /* Neueste und älteste Station als Endstationen: größer und gefüllt. */
  .terminus .dot {
    left: calc(var(--axis) - 30px - 10px);
    top: calc(0.75rem - 10px);
    width: 20px;
    height: 20px;
    background: var(--track);
    border-color: var(--background);
    box-shadow: 0 0 0 2px var(--track);
  }
</style>
