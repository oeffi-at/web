<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  StationDisruptions.svelte — Bereich „Störungen“ der Haltestellenseite.

  Gliederung: dieselbe Haltestelle soll nie doppelt
  stehen, auch wenn dort gleichzeitig Gleisbau, Straßensanierung und eine
  Busumleitung laufen. Deshalb eine Karte je Meldung:

  - oben der rote Block mit den akuten Störungen (wie auf der Startseite),
  - darunter Bauarbeiten, Aufzüge, Haltestellenänderungen. Haltestellen-
    hinweise (#lib/stopNotices.ts), die laut `stop_notice.group` zu einer
    dieser Meldungen gehören, tauchen nicht einzeln auf. Ein Hinweis ohne solche Meldung ist eine
    eigene Karte, gleiche Texte nur einmal,
  - zuletzt die später geplanten Meldungen.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import type { Disruption } from '#lib/types/index.js'
  import { noticeType } from '#lib/noticeTypes.js'
  import type { StationDisruptionSections } from '#lib/stationDisruptions.js'
  import { t } from '#lib/i18n/index.js'
  import StationNoticeCard from '#lib/components/monitor/StationNoticeCard.svelte'
  import AcuteDisruptionsPanel from '#lib/components/AcuteDisruptionsPanel.svelte'
  import { localizeDisruption } from '#lib/disruptionLocalization.js'
  import { getLocale } from '#lib/i18n/index.js'
  import { stripLinePrefix } from '#lib/linePrefix.js'

  interface Props {
    /** Fertig gegliedert, siehe #lib/stationDisruptions.ts. */
    sections: StationDisruptionSections
  }
  let { sections }: Props = $props()

  const acute = $derived(sections.acute)
  const current = $derived(sections.current)
  const later = $derived(sections.later)
  const orphanBundles = $derived(sections.orphanBundles)
  const total = $derived(sections.total)
  const lineNames = (d: Disruption) => [...new Set(d.impacts.map((i) => i.line).filter((l): l is string => !!l))]

  function view(d: Disruption) {
    const view = localizeDisruption(d, getLocale())
    const lines = lineNames(d)
    const description = view.description && view.description.trim() !== view.title.trim() ? view.description : null
    // KI-Badge, sobald übersetzter Text sichtbar ist: Titel oder Kurztext.
    const provenance = view.titleTranslated || (view.state === 'translated' && description) ? view.provenance : null
    return { title: stripLinePrefix(view.title, lines), description, lines, provenance }
  }
</script>

<div class="space-y-5">
  <!-- Roter Block wie auf der Startseite (Variante C). -->
  {#if acute.length > 0}
  <div data-testid="station-acute">
    <AcuteDisruptionsPanel items={acute} stacked preview={3} />
  </div>
  {/if}

  {#if current.length > 0 || orphanBundles.length > 0}
    <section aria-labelledby="station-sites-heading">
      <h3 id="station-sites-heading" class="section-label text-muted-foreground mb-2 px-0.5">
        {t('monitor.sitesHeading')} <span class="font-medium normal-case tracking-normal">· {current.length + orphanBundles.length}</span>
      </h3>
      <ul class="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden" data-testid="station-sites">
        {#each current as d (d.id)}
          {@const v = view(d)}
          <li>
            <StationNoticeCard
              href={cityHref(`/stoerung/${d.id}`)}
              type={noticeType(d)}
              lines={v.lines}
              title={v.title}
              description={v.description}
              provenance={v.provenance}
              {d}
            />
          </li>
        {/each}
        {#each orphanBundles as bundle (bundle.key)}
          {@const first = bundle.items[0]!}
          <li>
            <StationNoticeCard
              href={cityHref(`/stoerung/${first.id}`)}
              type={noticeType(first)}
              lines={bundle.mentionedLines.length > 0 ? bundle.mentionedLines : bundle.lines}
              title={bundle.texts[0]?.text ?? first.title}
              description={bundle.texts.length > 1 ? bundle.texts.slice(1).map((x) => x.text).join(' · ') : null}
              d={first}
            />
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if later.length > 0}
    <section aria-labelledby="station-later-heading">
      <h3 id="station-later-heading" class="section-label text-muted-foreground mb-2 px-0.5">
        {t('monitor.laterHeading')} <span class="font-medium normal-case tracking-normal">· {later.length}</span>
      </h3>
      <ul class="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
        {#each later as d (d.id)}
          {@const v = view(d)}
          <li>
            <StationNoticeCard
              href={cityHref(`/stoerung/${d.id}`)}
              type="planned"
              lines={v.lines}
              title={v.title}
              description={v.description}
              provenance={v.provenance}
              {d}
            />
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if total === 0}
    <p class="rounded-xl border border-border bg-card px-4 py-3.5 text-sm text-muted-foreground">
      {t('monitor.noStationDisruptions')}
    </p>
  {/if}
</div>
