<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  DepartureRow.svelte — aus dem `platformCard`-Snippet
  in abfahrtsmonitor/+page.svelte herausgezogen (unverändertes Markup/
  Verhalten, nur als eigene, testbare Komponente).

  Eine Steig-Zeile, wiederverwendet für Steige mit UND ohne Abfahrt — eine
  kompakte Abfahrtstafel-Zeile statt einer großen Plattformkarte. Reihenfolge:
  Linie links, Richtung als Haupttext, spätere Zeiten als Sekundärzeile
  darunter, nächste Abfahrt rechts groß. Das Barrierefrei-Piktogramm steht
  nur einmal, wenn ALLE Abfahrten dieses Steigs barrierefrei sind (der
  Normalfall), statt an jeder einzelnen Zeit. Das Klimatisiert-Piktogramm
  (`air_conditioned`, Eigenschaft des einzelnen Fahrzeugs) steht dagegen
  immer an derselben Stelle: neben der nächsten Abfahrt, wenn genau dieses
  Fahrzeug klimatisiert ist — nie mal neben der Richtung, mal neben der Zeit.
  `null` heißt „Quelle sagt nichts" und wird nie als „nicht klimatisiert"
  dargestellt.

  Steig/Bahnsteig bewusst NICHT im Default-Layout (UX-Korrektur): ein
  nicht-null `platform.rbl` beweist nicht, dass `platform_label` für
  Fahrgäste ein sinnvoller physischer Bahnsteig ist (nur, dass Wiener
  Linien diesen Steig überhaupt in Echtzeit überwacht — siehe die frühere
  rbl===0-Sonderfall-Doku bei ÖBB-Gleisen an Multimodalknoten). Rohdaten
  (`platform.platform_label`, `platform.rbl`) bleiben unverändert im
  Typ/API-Layer erhalten, falls ein späterer Detail-/Expanded-Zustand pro
  Abfahrt sie einmal fahrgastrelevant aufbereitet — nur diese Default-Row
  zeigt sie nicht an. Ebenso kein Bike-Icon: `MonitorDeparture` hat kein
  entsprechendes Feld, keine erfundene Präzision.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import Accessibility from '@lucide/svelte/icons/accessibility'
  import Snowflake from '@lucide/svelte/icons/snowflake'
  import NoticeTypeIcon from '#lib/components/NoticeTypeIcon.svelte'
  import { noticeType } from '#lib/noticeTypes.js'
  import { NOTICE_GROUP_META } from '#lib/noticeGroups.js'
  import Moon from '@lucide/svelte/icons/moon'
  import { isNightLine } from '#lib/lineModes.js'
  import { lineNameToSlug } from '#lib/lineSlug.js'
  import { t, getLocale } from '#lib/i18n/index.js'
  import { localizeDisruption } from '#lib/disruptionLocalization.js'
  import type { MonitorPlatform, Disruption } from '#lib/types/index.js'

  interface Props {
    platform: MonitorPlatform
    /** Aktuell sichtbare Meldungen dieser Linie — vom Aufrufer vorgefiltert
        (alertsByLine.get(platform.line_name) ?? []). */
    lineAlerts?: Disruption[]
    /** Meldung genau für diese Haltestelle, wenn hier keine Abfahrt kommt
        (z. B. eine Sperre an dieser Haltestelle) — ersetzt dann den allgemeinen Text. */
    stationNotice?: Disruption
  }
  let { platform, lineAlerts = [], stationNotice }: Props = $props()

  const alertTypes = $derived([...new Set(lineAlerts.map(d => noticeType(d)))])
  const towards = $derived(platform.departures[0]?.towards ?? null)
  const allBarrierFree = $derived(platform.departures.length > 0 && platform.departures.every((d) => d.barrier_free))
  const next = $derived(platform.departures[0])
  const laterDepartures = $derived(platform.departures.slice(1))
</script>

<div class="px-5 py-3 flex items-center gap-3">
  {#if isNightLine(platform.line_name)}
    <span class="relative inline-flex shrink-0">
      <LineBadge marker line={platform.line_name} size="md" />
      <span
        class="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-background border border-border"
        title={t('lines.nightLine')}
      >
        <Moon class="size-2.5 text-muted-foreground" aria-hidden="true" />
        <span class="sr-only">{t('lines.nightLine')}</span>
      </span>
    </span>
  {:else}
    <LineBadge line={platform.line_name} size="md" />
  {/if}

  <div class="flex-1 min-w-0">
    <div class="flex items-center gap-1.5 flex-wrap">
      {#if towards}
        <span class="text-sm font-semibold truncate">{t('monitor.towards', { towards })}</span>
      {/if}
      {#if allBarrierFree}
        <Accessibility class="size-3.5 text-muted-foreground shrink-0" aria-label={t('monitor.barrierFree')} />
      {/if}
      <!-- Störung direkt an der betroffenen Linie statt nur in einem
           globalen Block, den man selbst zuordnen muss. -->
      {#if lineAlerts.length > 0}
        <!-- Bei genau einer Meldung direkt dorthin, bei mehreren zur
             Linienseite (zeigt dort alle aktuellen Meldungen dieser Linie)
             statt immer nur zur zufälligen ersten zu verlinken, obwohl die
             Zahl mehr verspricht. Sichtbares Wort statt nur einer nackten
             Zahl neben dem Icon — der volle Satz bleibt zusätzlich im
             aria-label für Screenreader. -->
        <a
          href={lineAlerts.length === 1 ? cityHref(`/stoerung/${lineAlerts[0].id}`) : cityHref(`/linie/${lineNameToSlug(platform.line_name)}`)}
          class="relative after:absolute after:-inset-x-1 after:-inset-y-3 inline-flex items-center gap-1 rounded-full border border-border bg-surface-inset
                 px-1.5 py-0.5 text-xs font-medium text-foreground hover:bg-surface-inset/80
                 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          aria-label={t(lineAlerts.length === 1 ? 'monitor.lineAlertsOne' : 'monitor.lineAlerts', { count: lineAlerts.length }) + ': ' + alertTypes.map(type => NOTICE_GROUP_META[type].label()).join(', ')}
        >
          {#each alertTypes as type}<NoticeTypeIcon {type} decorative />{/each}
          {lineAlerts.length} {t(lineAlerts.length === 1 ? 'monitor.lineAlertsShortOne' : 'monitor.lineAlertsShort')}
        </a>
      {/if}
    </div>
    {#if !next && stationNotice}
      <a
        href={cityHref(`/stoerung/${stationNotice.id}`)}
        class="block text-xs text-foreground mt-0.5 underline underline-offset-2 hover:text-primary
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {t('monitor.noDeparturesStationNotice', { title: localizeDisruption(stationNotice, getLocale()).title })}
      </a>
    {:else if !next}
      <p class="text-xs text-muted-foreground mt-0.5">{t('monitor.noDepartures')}</p>
    {:else if laterDepartures.length > 0}
      <p class="text-xs text-muted-foreground mt-0.5 truncate">
        {#each laterDepartures as dep, i (i)}{i > 0 ? ' · ' : ''}{dep.countdown <= 0 ? t('monitor.now') : dep.countdown}{/each}
      </p>
    {/if}
  </div>

  {#if next}
    <span class="text-xl sm:text-2xl font-bold text-foreground shrink-0 inline-flex items-center gap-1.5">
      {next.countdown <= 0 ? t('monitor.now') : t('monitor.minutes', { count: next.countdown })}
      {#if !allBarrierFree && next.barrier_free}
        <Accessibility class="size-4 text-muted-foreground" aria-label={t('monitor.barrierFree')} />
      {/if}
      {#if next.air_conditioned === true}
        <Snowflake class="size-4 text-muted-foreground" aria-label={t('monitor.airConditioned')} />
      {/if}
    </span>
  {/if}
</div>
