<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  DisruptionListItem.svelte — Zeile einer Meldung in Listen (Meldungskarte).

  Die ganze Zeile IST der Link zu /stoerung/{id} —
  kein Accordion, kein separater ID-Badge-Link, der erst nach dem Aufklappen
  erscheint. Ein Klick auf Titel, Beschreibung, freie Fläche oder Pfeil
  navigiert unmittelbar. Inhalt: Statuspunkt,
  Linien-Badges mit "+N"-Überlauf, ÖBB-Fallback, optionale Beschreibung,
  Meta-Snippet für Zeit/Update. Akute, noch aktive Meldungen erkennt man am
  roten Statuspunkt und am Warn-Icon; der frühere rote Rand links ist
  entfallen (Design „Ruhig“: die Linienfarbe trägt die Karte, nicht ein
  Alarmrahmen um jede Zeile).

  Ab `sm` zwei Zeilen: Zeile 1 = Linien-Badges + Titel links, `meta` (nur die
  Zeit) rechts. Zeile 2 = Kontext links (bevorzugt `stationLabel`, sonst `description` als
  Fallback — nie beides gleichzeitig, nie eine Wiederholung des Titels),
  Chevron rechts. Kein separates "Details"-Label mehr — der Pfeil allein
  markiert die Klickbarkeit, die ganze Zeile bleibt ohnehin der Link. Unter
  `sm` steht der Titel in einer eigenen Zeile (siehe Markup).

  Wird auf der Startseite verwendet; das Archiv übernimmt dieselbe Komponente
  (Phase C) mit `flatOnDesktop`, statt weiter eigenes Zeilen-Markup zu
  duplizieren — auf Mobil bleibt es dieselbe Kartenzeile, ab `sm` wird daraus
  eine ruhige, tabellenartige Zeile mit Trennlinie statt eigener Box
  (Redesign V2, Seite 3: "Desktop als ruhige listen- oder tabellenartige
  Darstellung, Mobile als kompakte Kartenzeilen").
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import { textWithoutLinePrefix } from '#lib/incident.js'
  import NoticeTypeIcon from '#lib/components/NoticeTypeIcon.svelte'
  import { noticeType } from '#lib/noticeTypes.js'

  import type { Snippet } from 'svelte'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import LineBadge from './LineBadge.svelte'
  import TranslationBadge from './TranslationBadge.svelte'
  import ElevatorNoticePill from './ElevatorNoticePill.svelte'
  import { localizeDisruption } from '#lib/disruptionLocalization.js'
  import { displayStatus } from '#lib/disruptionLifecycle.js'
  import { stripLinePrefix } from '#lib/linePrefix.js'
  import type { Disruption } from '#lib/types/index.js'
  import { t, getLocale } from '#lib/i18n/index.js'

  interface Props {
    d: Disruption
    /** Roter Statuspunkt bei aktiven Meldungen — nur für tatsächlich
        beeinträchtigende Meldungsarten (group.meta.destructive), sonst
        neutral. Beendete Meldungen bleiben immer neutral. */
    destructive?: boolean
    maxLines?: number
    /** Kurzbeschreibung unter dem Titel — weggelassen, wenn leer (z. B.
        Aufzugsmeldungen ohne Fließtext). Kommt aus derselben lokalisierten
        Ansicht wie der Titel, damit nie ein englischer Titel über einem
        deutschen Text steht (oeffi-api ADR-0034). */
    withDescription?: boolean
    /** Ab `sm`: flache Trennlinie statt eigener Karte (Archiv-Desktop). */
    flatOnDesktop?: boolean
    /** z. B. "Karlsplatz" — nur gesetzt, wenn oeffi-api ADR-0027 eine kleine,
        konkrete Stationsmenge liefert (location_scope==='stations'). Nie
        erzwungen bei vielen Stationen oder 'line'/'unresolved' — das wäre
        eine erfundene Präzision, die die Daten nicht hergeben (PR5.1 Teil D). */
    stationLabel?: string
    /** CSS-Custom-Property-Name (NoticeGroupMeta.accentVar)
        für den Statuspunkt nicht-akuter, noch aktiver Meldungen (z. B. in der
        gefilterten Kategorie-Ansicht der Startseite) — gibt derselben
        Meldungsart dieselbe Akzentfarbe wie ihr NoticeCategoryRow-Icon, statt
        eines pauschal grauen Punkts für jede nicht-akute Meldungsart. */
    accentVar?: string
    /** Linien, die die Seite ohnehin nennt (Linienseite: die eigene) — sie
        erscheinen nicht noch einmal als Badge in jeder Zeile. */
    hideLines?: readonly string[]
    /** Ersetzt die Linien-Badges: beim führenden Eintrag eines Vorfalls die
        Linien aller zugehörigen Meldungen (RelatedGroup.lines). */
    badgeLines?: readonly string[]
    /** Kennzeichnet in der Kontextzeile, dass sich der Text geändert hat. */
    updated?: boolean
    /** `acute`: Karte im roten Akut-Block (AcuteDisruptionsPanel) — Punkt,
        Linien und Zeit oben, darunter Titel und Kontext über die volle
        Breite, ohne Meldungsart-Symbol (der Block sagt bereits „Störung“). */
    variant?: 'default' | 'acute'
    /** Steht gerade in der rechten Spalte der Startseite. */
    selected?: boolean
    meta: Snippet
  }
  let { d, destructive = true, maxLines = 4, withDescription = false, flatOnDesktop = false, stationLabel, accentVar, hideLines = [], badgeLines, updated = false, variant = 'default', selected = false, meta }: Props = $props()

  // Sichtbare Sprache (disruptionLocalization.ts): Titel, Kurztext und
  // KI-Kennzeichnung aus einer Ansicht; `d` selbst bleibt deutsch.
  const view = $derived(localizeDisruption(d, getLocale()))
  // Steht der Eintrag für mehrere Linien (Vorfall, zugehörige Meldungen),
  // passt „Linie 1: …“ am Textanfang nicht zu den Badges: ohne Präfix.
  const description = $derived(
    withDescription && view.description
      ? badgeLines && view.lang === 'de' ? textWithoutLinePrefix(view.description) : view.description
      : undefined,
  )
  const lines = $derived(d.impacts.map(i => i.line).filter((l): l is string => l !== null))
  const shownLines = $derived((badgeLines ?? lines).filter((line) => !hideLines.includes(line)))
  // „48A: Verkehrsüberlastung" hinter dem Badge 48A wiederholt nur die Linie.
  const title = $derived(lines.length > 0 ? stripLinePrefix(view.title, lines) : view.title)
  const hasBadges = $derived(shownLines.length > 0 || d.provider === 'oebb')
  // Bei Aufzügen ist der Titel der Stationsname — dieselbe Angabe darunter wäre eine Wiederholung.
  const context = $derived(stationLabel && stationLabel.trim() !== title.trim() ? stationLabel : description)
  // KI-Badge nur, wenn tatsächlich übersetzter Text sichtbar ist: der Titel,
  // oder Zeile 2, sofern dort die Beschreibung statt `stationLabel` steht (bei
  // Aufzügen ist nur der Body übersetzt, der Titel ist der Stationsname).
  const badgeProvenance = $derived(
    view.provenance && (view.titleTranslated || (context !== stationLabel && description)) ? view.provenance : null,
  )

  // Effektiver Status statt rohem `d.status` (ADR-0035): das Archiv liefert
  // unter „Beendet" bewusst auch Meldungen, die die Datenbank noch als
  // `active` führt — die dürfen weder rot markiert noch als „Aktiv" vorgelesen
  // werden. Rot nur bei tatsächlich laufenden Meldungen: auch eine geplante
  // (Beginn in der Zukunft) ist nie „akut".
  const status = $derived(displayStatus(d))
  const isEnded = $derived(status === 'ended')
  const isAcuteMarked = $derived(destructive && status === 'active')
  const dotStyle = $derived(
    !isEnded && !isAcuteMarked && accentVar ? `background-color: var(${accentVar});` : undefined,
  )
  const hasElevatorNotice = $derived(d.kind === 'elevator' && d.elevator_notice != null)
  const STATUS_LABEL_KEY = { active: 'status.active', planned: 'status.planned', ended: 'status.ended' } as const
</script>

{#snippet badges()}
  {#if shownLines.length > 0}
    <span class="flex items-center gap-1 shrink-0">
      {#each shownLines.slice(0, maxLines) as line (line)}
        <LineBadge {line} size="sm" />
      {/each}
      {#if shownLines.length > maxLines}
        <span class="text-xs text-muted-foreground self-center">+{shownLines.length - maxLines}</span>
      {/if}
    </span>
  {:else if d.provider === 'oebb'}
    <span
      class="inline-flex items-center justify-center px-1.5 font-bold leading-none shrink-0
             h-[22px] min-w-[26px] text-xs rounded-xs"
      style="background-color: #e2001a; color: #ffffff;"
    >
      ÖBB
    </span>
  {/if}
{/snippet}

<!-- Unter `sm` drei Zeilen: (1) Art, Linien-Badges, rechts die Zeit,
     (2) der Titel über die volle Breite, (3) Kontext und Pfeil. Vorher
     teilten sich Badges, Titel und Meta eine Zeile; bei drei Linien blieb
     dem Titel eine Wortbreite und die Meta überlappte die Badges. Ab `sm`
     stehen Badges, Titel und Meta wieder in einer Zeile (per `order`). -->
<a
  href={cityHref(`/stoerung/${d.id}`)}
  aria-current={selected ? 'true' : undefined}
  class="group flex flex-col gap-1.5 no-underline text-inherit transition-colors hover:bg-muted/40
         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
         py-3
         {variant === 'acute' ? `h-full rounded-lg px-3 ${selected ? 'bg-card ring-2 ring-inset ring-foreground dark:bg-surface-inset' : 'bg-card dark:bg-surface-inset'}` : flatOnDesktop ? 'max-sm:panel-flush px-5 sm:border-b sm:border-border sm:px-1' : `panel-flush px-5 ${selected ? 'ring-2 ring-inset ring-foreground' : ''}`}"
>
{#if variant === 'acute'}
  <div class="flex items-center gap-2 min-h-[22px]">
    <span class="size-2 rounded-full shrink-0 {isEnded ? 'bg-muted-foreground' : isAcuteMarked ? 'bg-destructive' : 'bg-muted-foreground/60'}" aria-hidden="true"></span>
    <span class="sr-only">{t(STATUS_LABEL_KEY[status])}</span>
    {@render badges()}
    <span class="ml-auto shrink-0 text-xs text-muted-foreground">{@render meta()}</span>
  </div>
  <span class="text-card-title font-semibold" lang={view.lang === 'de' ? 'de' : 'en'}>{title}</span>
  {#if badgeProvenance}
    <span><TranslationBadge provenance={badgeProvenance} /></span>
  {/if}
  {#if context || updated}
    <p class="m-0 text-sm text-muted-foreground line-clamp-2" lang={context === stationLabel || view.lang === 'de' ? 'de' : 'en'}>
      {#if updated}<span class="font-semibold text-foreground" lang={getLocale() === 'en' ? 'en' : 'de'}>{t('status.update')}</span>{#if context}{' · '}{/if}{/if}{context ?? ''}
    </p>
  {/if}
{:else}
  <div class="flex flex-wrap sm:items-start gap-x-2 gap-y-1.5 {hasBadges ? 'items-center' : 'items-start'}">
    <div class="shrink-0 flex items-center sm:mt-1.5 {hasBadges ? '' : 'mt-1.5'}">
      <span
        class="size-2 rounded-full inline-block {
          isEnded                 ? 'bg-muted-foreground' :
          isAcuteMarked           ? 'bg-destructive' :
          accentVar               ? '' :
                                     'bg-muted-foreground/60'
        }"
        style={dotStyle}
        aria-hidden="true"
      ></span>
      <span class="sr-only">{t(STATUS_LABEL_KEY[status])}</span>
    </div>

    <NoticeTypeIcon type={noticeType(d)} />

    {@render badges()}

    <!-- Eigene Zeile nur, wenn Badges davor stehen; sonst bliebe über dem
         Titel eine Zeile, in der nur Punkt und Icon stehen. -->
    <div class="min-w-0 flex flex-col gap-1 {hasBadges ? 'order-3 basis-full sm:order-none sm:basis-0 sm:flex-1' : 'flex-1'}">
      <span class="text-card-title font-medium" lang={view.lang === 'de' ? 'de' : 'en'}>{title}</span>
      {#if badgeProvenance || hasElevatorNotice}
        <span class="flex flex-wrap items-center gap-1.5">
          <!-- Aufzug: Wartung oder Störung auf einen Blick (oeffi-api ADR-0046). -->
          <ElevatorNoticePill {d} />
          {#if badgeProvenance}<TranslationBadge provenance={badgeProvenance} />{/if}
        </span>
      {/if}
    </div>

    <div class="ml-auto shrink-0 text-xs text-muted-foreground sm:pt-0.5 {hasBadges ? 'order-2 sm:order-none' : ''}">
      {@render meta()}
    </div>
  </div>

  <!-- Kontext: bevorzugt die betroffene Station/der Abschnitt, sonst die
       Beschreibung als Fallback — nie beides gleichzeitig, nie die
       Wiederholung des Titels. -->
  {#if context || updated}
    <div class="flex items-start gap-2 sm:pl-5.5">
      <p class="flex-1 min-w-0 text-xs text-muted-foreground line-clamp-2" lang={context === stationLabel || view.lang === 'de' ? 'de' : 'en'}>
        {#if updated}<span class="font-semibold text-foreground" lang={getLocale() === 'en' ? 'en' : 'de'}>{t('status.update')}</span>{#if context}{' · '}{/if}{/if}{context ?? ''}
      </p>
      <ChevronRight class="size-4 shrink-0 mt-0.5 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
    </div>
  {:else}
    <div class="flex justify-end">
      <ChevronRight class="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
    </div>
  {/if}
{/if}
</a>
