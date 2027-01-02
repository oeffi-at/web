<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { cityHref, cityName, cityTextMeta, currentCity } from '#lib/site/current.js'
  import { onMount, onDestroy } from 'svelte'
  import { get } from 'svelte/store'
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import { MediaQuery } from 'svelte/reactivity'
  import * as Alert from '#lib/components/ui/alert/index.js'
  import AlertCircleIcon from '@lucide/svelte/icons/alert-circle'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import { Spinner } from '#lib/components/ui/spinner/index.js'
  import WienMotiv from '#lib/components/WienMotiv.svelte'
  import PageIntro from '#lib/components/PageIntro.svelte'
  import DisruptionListItem from '#lib/components/DisruptionListItem.svelte'
  import NoticeCategoryRow from '#lib/components/NoticeCategoryRow.svelte'
  import ActiveFilterChips from '#lib/components/ActiveFilterChips.svelte'
  import FilterPanel from '#lib/components/FilterPanel.svelte'
  import MeldungPane from './MeldungPane.svelte'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import FilterPills from '#lib/components/FilterPills.svelte'
  import FilterBar from '#lib/components/FilterBar.svelte'
  import SectionHeader from '#lib/components/SectionHeader.svelte'
  import WeatherHeatNotice from '#lib/components/WeatherHeatNotice.svelte'
  import AcuteDisruptionsPanel from '#lib/components/AcuteDisruptionsPanel.svelte'
  import ScrollFade from '#lib/components/ScrollFade.svelte'
  import MapPinned from '@lucide/svelte/icons/map-pin'
  import { disruptions, loading, loadedOnce, error, loadDisruptions, seedDisruptions } from '#lib/stores/disruptions.js'
  import { summaryToDisruption } from '#lib/api/overview.js'
  import type { PageData } from './$types'
  import { context, startLivePolling } from '#lib/stores/live.js'
  import { appState, toggleLine, toggleNoticeType, allLines, noneLines, toggleMode } from '#lib/stores/app.svelte.js'
  import { t, tMeta, getLocale } from '#lib/i18n/index.js'
  import { categoryLabel } from '#lib/categoryLabel.js'
  import { hasTextUpdate } from '#lib/disruptionEntries.js'
  import { stationLabel } from '#lib/stationLabel.js'
  import { formatRelative } from '#lib/i18n/datetime.js'
  import type { UpdateStatus } from '#lib/i18n/datetime.js'
  import { filterDisruptions, countByMode } from '#lib/filterDisruptions.js'
  import { findRelatedGroups, groupWithRelated, relatedNeighbours } from '#lib/relatedDisruptions.js'
  import RelatedGroupItem from '#lib/components/RelatedGroupItem.svelte'
  import StopNoticeBundle from '#lib/components/StopNoticeBundle.svelte'
  import { bundleStopNoticesByStation, isAttachedStopNotice, isStopNotice, standaloneFollowerIds, typeSectionItems } from '#lib/stopNotices.js'
  import { stopNoticesSummary } from '#lib/stopNoticesSummary.js'
  import { campaignEntries, isCampaign } from '#lib/campaigns.js'
  import MyLinesSection from '#lib/components/MyLinesSection.svelte'
  import { countsOnModePill } from '#lib/modePillCount.js'
  import { fetchLines } from '#lib/api/disruptions.js'
  import { lineModeMap } from '#lib/lineModes.js'
  import { noticeType } from '#lib/noticeTypes.js'
  import type { NoticeType } from '#lib/noticeTypes.js'
  import { groupByNoticeType, NOTICE_GROUP_META } from '#lib/noticeGroups.js'
  import { SECTION_COMPARATORS } from '#lib/sectionSort.js'
  import { modeFilterItems } from '#lib/filterPillItems.js'
  import { toSearchParams, applyFromSearchParams, type FilterUrlDimensions } from '#lib/filterUrl.js'
  import type { Disruption, Line } from '#lib/types/index.js'

  // ── Filter ↔ URL: einmalig beim Mount aus der URL übernehmen, danach
  // fortlaufend zurückschreiben (siehe filterUrl.ts zur Begründung der
  // einseitigen Bindung) — macht einen gefilterten Zustand teilbar/reload-fest.
  // `urlSynced`-Wächter: ob onMount vor dem ersten $effect-Lauf feuert, ist
  // zwischen Svelte-Effekttypen nicht garantiert — ohne den Wächter könnte
  // der Schreib-Effekt einmal VOR dem Lesen laufen und dabei die gerade erst
  // aus einem geteilten Link übernommenen Query-Parameter sofort wieder
  // entfernen (leerer appState → leere URL → goto strippt die echten Werte,
  // bevor applyFromSearchParams sie überhaupt gelesen hat). ──
  // Die Startseite filtert nur nach Verkehrsmittel, Linie und Meldungsart.
  // Status, Zeitraum und Meldungsgruppe gibt es hier nicht mehr (sie bleiben
  // dem Archiv): bei aktuellen Meldungen brachten sie nichts und machten das
  // Filterfenster unübersichtlich. `appState` ist aber ein Singleton, das
  // sich die Seiten teilen — was im Archiv gesetzt wurde, darf hier nicht
  // unsichtbar weiterwirken. Deshalb liest die Seite nie `appState` direkt,
  // sondern `homeFilter` mit genau ihren drei Dimensionen.
  const URL_DIMS: FilterUrlDimensions = { modes: true, lines: true, noticeTypes: true }
  const NO_STATUS = new Set<never>()
  const NO_CATS = new Set<number>()
  const homeFilter = $derived({
    selectedModes: appState.selectedModes,
    selectedLines: appState.selectedLines,
    selectedNoticeTypes: appState.selectedNoticeTypes,
    selectedStatus: NO_STATUS,
    selectedCats: NO_CATS,
    dateFrom: null,
    dateTo: null,
  })
  const activeChips = $derived([
    ...[...appState.selectedLines].map((line) => ({ key: `line:${line}`, label: t('filter.lineChip', { line }) })),
    ...[...appState.selectedNoticeTypes].map((type) => ({ key: `type:${type}`, label: NOTICE_GROUP_META[type].label() })),
  ])
  const homeFilterCount = $derived(appState.selectedLines.size + appState.selectedNoticeTypes.size)
  function resetHomeFilter() {
    appState.selectedModes = new Set()
    appState.selectedLines = new Set()
    appState.selectedNoticeTypes = new Set()
  }
  let urlSynced = $state(false)
  onMount(() => {
    applyFromSearchParams(page.url.searchParams, URL_DIMS)
    urlSynced = true
  })
  $effect(() => {
    if (!urlSynced) return
    const params = toSearchParams(URL_DIMS)
    const next = params.toString()
    if (next === page.url.searchParams.toString()) return
    // Voller Pfad: bei geöffneter Meldung steht deren Adresse in der Adresszeile (selectNotice).
    goto(next ? `${page.url.pathname}?${next}` : page.url.pathname, { replace: true, reset: false }).then(scrollToResults)
  })

  // ── Serverseitig gerenderte Daten (oeffi-api ADR-0051) ──
  // Der Server liefert Meldungen, Linien und Kontext aus GET /v1/overview mit
  // (+page.server.ts). Bis der Browser sie in die Stores übernommen hat
  // (onMount), rendert die Seite direkt aus `data` — auf dem Server wie beim
  // Hydrieren dasselbe HTML. Fehlt `data.overview` (API beim Rendern nicht
  // erreichbar), lädt die Seite wie früher im Browser.
  let { data }: { data: PageData } = $props()
  const serverDisruptions = $derived(data.overview ? data.overview.overview.disruptions.map(summaryToDisruption) : null)
  const loadedDisruptions = $derived($loadedOnce || !serverDisruptions ? $disruptions : serverDisruptions)
  // Aktionen (oeffi-api ADR-0050, „Kein Platz für Gewalt“) sind keine Meldung:
  // eine eigene Zeile je Text statt eines Eintrags unter den Haltestellenhinweisen.
  const campaigns = $derived(campaignEntries(loadedDisruptions))
  const allDisruptions = $derived(loadedDisruptions.filter((d) => !isCampaign(d)))
  const liveContext = $derived($context ?? data.overview?.overview.context ?? null)

  // ── Live-Daten: übernehmen bzw. laden, danach nur bei /context-Revisionswechsel neu ──
  let stopPolling: (() => void) | null = null
  onMount(() => {
    if (serverDisruptions) {
      seedDisruptions(serverDisruptions)
      if (!get(context)) context.set(data.overview!.overview.context)
    } else {
      loadDisruptions()
    }
    stopPolling = startLivePolling(() => loadDisruptions())
  })
  onDestroy(() => stopPolling?.())

  // ── Linien-Referenzdaten (Modus-Zuordnung für Fahrzeugtyp-Filter/-Farbe) ──
  let fetchedLines = $state<Line[]>([])
  const lines = $derived(fetchedLines.length > 0 ? fetchedLines : (data.overview?.overview.lines ?? []))
  onMount(async () => {
    if (lines.length > 0) return
    try {
      fetchedLines = await fetchLines()
    } catch (e) {
      console.error('fetchLines failed:', e)
    }
  })
  const lineModeByName = $derived(lineModeMap(lines))

  // ── Kompakte Filterleiste, sobald die volle Leiste oben aus dem
  // Sichtfenster gescrollt ist ── (Filter sollen beim
  // langen Scrollen erreichbar bleiben, aber nicht dauerhaft die volle,
  // zweizeilige Fläche einnehmen). IntersectionObserver auf einem
  // 1px-Sentinel an der Unterkante der vollen Leiste statt
  // scroll-Listener/getBoundingClientRect — kein Layout-Thrashing, läuft
  // außerhalb des Render-Takts. Attachment (`{@attach}`) statt einer
  // `use:`-Action — der Svelte-5-idiomatische Weg für reinen DOM-Zugriff
  // ohne wiederverwendbare Parameter.
  //
  // Die Kompaktzeile ist bewusst `fixed`, nicht `sticky` mit wechselndem
  // Inhalt in derselben Box (frühere Version): eine `sticky`-Box behält
  // ihren Platzhalter im normalen Fluss, auch während sie oben "klebt" —
  // schrumpft ihr Inhalt beim Umschalten (volle Leiste → Kompaktzeile),
  // schrumpft genau an dieser Stelle die reservierte Flusshöhe, aller
  // Inhalt darunter rutscht nach oben, der Browser gleicht das per
  // Scroll-Anchoring durch Zurückscrollen aus — wodurch der Sentinel wieder
  // sichtbar wird, die Leiste erneut aufklappt und sich das Ganze im
  // Render-Takt wiederholt (beobachtetes Zittern/Zurückspringen genau an
  // der Andockstelle). `fixed` nimmt die Kompaktzeile komplett aus dem
  // Fluss: ihr Erscheinen ändert nie die Dokumenthöhe an der Sentinel-
  // Position, nur der separate Platzhalter direkt darunter wächst/schrumpft
  // — der liegt hinter dem Sentinel und verschiebt dessen Position damit
  // nie (gleiches Muster wie BottomNav.svelte: fixed + Platzhalter).
  let filterStuck = $state(false)
  function stickySentinel(node: HTMLElement) {
    const observer = new IntersectionObserver(([entry]) => (filterStuck = !entry.isIntersecting))
    observer.observe(node)
    return () => observer.disconnect()
  }

  // ── Derived data ───────────────────────────────────────────────────────────

  // Zugehörige Meldungen werden unter einem Eintrag eingeklappt, nie
  // ausgeblendet (vorher verschwanden die per Straßennamen zugeordneten
  // Kurzmeldungen seit Redesign V2 ganz aus der Liste). Quellen: `related`
  // der API (oeffi-api ADR-0040) und die Straßennamen-Heuristik, die auf dem
  // vollständigen aktiven Datensatz läuft (nicht erst nach Pill-Filter-
  // Anwendung), damit die Zuordnung unabhängig von der Auswahl stabil
  // bleibt — außer der Status-Dimension (ADR-0035). Gruppiert wird erst je
  // Abschnitt (groupList), damit eine akute Meldung nie unter einer
  // Ankündigung aus einem anderen Abschnitt verschwindet.
  const relatedGroups = $derived(
    findRelatedGroups(allDisruptions),
  )
  const neighbours = $derived(relatedNeighbours(allDisruptions, relatedGroups))

  // Kein eigenes Suchfeld mehr: gesucht wird im Kopf (GlobalSearch, findet
  // auch Meldungen), gefiltert hier nur über Pills und „Weitere Filter“.
  const visibleDisruptions = $derived<Disruption[]>(filterDisruptions(allDisruptions, homeFilter, lineModeByName))

  // Gerendert als ruhige, sticky Abschnittsüberschrift pro Gruppe (kein
  // Accordion mehr) — die Meldungsart ist auf der Startseite reine
  // Gliederung, keine eigene Filter-Ebene (Mockup 1), eine zusätzliche
  // aufklappbare Gruppen-Karte wäre eine überflüssige zweite Klick-Ebene
  // ("eine Interaktionsebene zu viel").
  // Haltestellenhinweise („Störung Kurz“) laufen nicht durch die
  // Meldungsarten: sie stehen in einem eigenen Abschnitt, eine Karte je
  // Haltestelle (#lib/stopNotices.ts) — sonst stünden die Texte einzelner
  // Bahnsteiganzeiger gleichrangig neben echten Störungen.
  // Ohne Hinweise, die bei einem eigenständigen Hinweis eingeklappt stehen
  // (standaloneFollowerIds) — die erscheinen mit ihm unter „Akut“.
  const followerIds = $derived(standaloneFollowerIds(allDisruptions))
  const stopNotices = $derived(visibleDisruptions.filter((d) => isAttachedStopNotice(d) && !followerIds.has(d.id)))
  // `others`: alle übrigen aktiven Meldungen, nicht nur die gefilterten —
  // wozu ein Hinweis gehört, hängt nicht von der Filterauswahl ab.
  const stopNoticeBundles = $derived(
    bundleStopNoticesByStation(stopNotices, allDisruptions.filter(d => !isStopNotice(d))),
  )
  // Hinweise für die Abschnitte bei gewählter Meldungsart: alle übrigen
  // Filter gelten, die Meldungsart nicht — ein Hinweis zur Baustelle ist
  // selbst keine Bauarbeit, gehört aber eingeklappt zu ihr (groupList).
  const filterNotices = $derived(
    filterDisruptions(allDisruptions, { ...homeFilter, selectedNoticeTypes: new Set() }, lineModeByName)
      .filter((d) => isAttachedStopNotice(d)),
  )
  const noticeTypeFilterActive = $derived(appState.selectedNoticeTypes.size > 0)
  const disruptionGroups = $derived(
    groupByNoticeType(typeSectionItems(visibleDisruptions, allDisruptions, noticeTypeFilterActive), noticeType, (type) => SECTION_COMPARATORS[type])
  )

  // ── Progressive Disclosure: pro Abschnitt zunächst nur SECTION_PREVIEW
  // Meldungen zeigen ("Wall of Meldungen" bei 150+
  // gleichzeitig gerenderten Karten) statt der früheren Accordion-Ebene, die
  // dafür ursprünglich entfernt wurde — hier keine neue Klick-Ebene für die
  // *Gruppe*, nur eine Fortsetzung derselben Liste. ──
  const SECTION_PREVIEW = 20
  // ACUTE_PREVIEW gilt nur für die akute Gruppe (Redesign, Mockup 1: "Nur
  // wenige akute Einträge direkt zeigen") — eine eigene, kleinere Zahl statt
  // SECTION_PREVIEW selbst zu senken, das bliebe für alle Gruppen gültig
  // (z. B. nach dem Aufklappen einer nicht-akuten Gruppe unten).
  const ACUTE_PREVIEW = 5
  const STOP_NOTICE_PREVIEW = 5
  let stopNoticesExpanded = $state(false)
  let expandedSections = $state(new Set<NoticeType>())
  function expandSection(type: NoticeType) {
    expandedSections = new Set(expandedSections).add(type)
  }

  // "Akut" ist immer eine eigene, prominente Liste; jede andere Meldungsart
  // rendert direkt als eigene, vollständige Liste darunter (Korrektur nach
  // Review: die frühere Kachel-Zwischenebene — Icon+Zahl+"Anzeigen ›" mit
  // Klick-zum-Aufdecken — wurde ganz entfernt. Die eigentliche Schutzmaßnahme
  // gegen eine "Wall of Meldungen" bleibt bestehen: SECTION_PREVIEW/
  // ACUTE_PREVIEW oben begrenzen jede einzelne Gruppe unabhängig von dieser
  // Kachel-Frage).
  const acuteGroup = $derived(disruptionGroups.find((g) => g.type === 'acute'))
  const otherGroups = $derived(disruptionGroups.filter((g) => g.type !== 'acute'))

  // UX-Korrektur: nicht-akute Meldungsarten dürfen nicht mehr direkt als
  // volle Liste (SECTION_PREVIEW=20) rendern — nur noch als kompakte
  // Zusammenfassungszeile (NoticeCategoryRow). Klick darauf setzt
  // appState.selectedNoticeTypes exakt auf diese eine Art (nicht togglen)
  // und versetzt die Seite dadurch selbst in einen gefilterten Zustand —
  // keine Inline-Expansion, keine Navigation nach /archiv (Nutzerentscheidung).

  // Unterscheidet "keine Störungen" von "durch Filter/Suche auf null
  // reduziert" für den Empty-State-Text unten.
  const hasActiveFiltering = $derived(
    appState.selectedModes.size > 0 ||
    appState.selectedLines.size > 0 ||
    appState.selectedNoticeTypes.size > 0
  )

  const availableLines = $derived(
    [...new Set(allDisruptions.flatMap(d => d.impacts.map(i => i.line).filter((l): l is string => l !== null)))]
      .sort((a, b) => a.localeCompare(b, 'de'))
  )
  // Zähler-Basis für die Fahrzeugtyp-Pills: dieselben Meldungen wie
  // visibleDisruptions (zugehörige Meldungen zählen mit, sie sind nur
  // eingeklappt), die eigene Dimension aus der Filterung herausgenommen
  // (countByMode) — jede
  // Pill-Zahl beantwortet so "wie viele bekomme ich, wenn ich das wähle"
  // unter den sonst aktiven Filtern. Vorher zählte dieser Block über das
  // ungefilterte, nicht um verwandte Meldungen bereinigte `allDisruptions`,
  // während die Abschnitte über `visibleDisruptions` liefen — die Differenz
  // war ein Zahlenwiderspruch (Kopfzeile 158,
  // Pills 101+32+25+4=162).
  const countBase = $derived(allDisruptions)
  // Bis zum ersten abgeschlossenen Abruf (auch im vorgerenderten HTML) und
  // bei einem erneuten Laden ohne Daten: Ladeplatzhalter statt „keine
  // Störungen“.
  const awaitingFirstList = $derived((!$loadedOnce && !serverDisruptions) || ($loading && allDisruptions.length === 0))
  // Welche Meldungen zählen: #lib/modePillCount.ts.
  const modeCounts = $derived(
    countByMode(countBase, homeFilter, lineModeByName, (d) => countsOnModePill(d)),
  )
  const modeItems = $derived(modeFilterItems(modeCounts))

  // ── Quellenstatus: schlechtester Status unter den disruptions-relevanten Quellen ──
  // ÖBB zählt mit, seit der Feed standardmäßig aktiv ist (oeffi-api ADR-0042).
  const RELEVANT_SOURCES = ['wl_traffic', 'wl_news', 'oebb']
  const sourceStatus = $derived.by<UpdateStatus | null>(() => {
    const relevant = (liveContext?.sources ?? []).filter(s => RELEVANT_SOURCES.includes(s.source))
    if (relevant.length === 0) return null
    if (relevant.some(s => s.status === 'error')) return 'error'
    if (relevant.some(s => s.status === 'stale')) return 'stale'
    return 'ok'
  })
  // „Live · Stand 22:39“ über der H1 — die Uhrzeit des Servers, in Wiener
  // Ortszeit der Anzeige (getLocale bestimmt nur das Format).
  const standTime = $derived(
    liveContext?.server_time
      ? new Intl.DateTimeFormat(getLocale(), { hour: '2-digit', minute: '2-digit' }).format(new Date(liveContext.server_time))
      : '–',
  )
  const LIVE_KEY = { ok: 'home.liveAt', stale: 'home.liveStale', error: 'home.liveError' } as const

  // Akut-Block: Einträge mit eingeklappten zugehörigen Meldungen
  // (RelatedGroupItem), die Karte selbst rendert das Panel per Snippet.
  const acuteEntries = $derived(acuteGroup ? groupWithRelated(acuteGroup.items, neighbours) : [])
  const acuteEntryByLead = $derived(new Map(acuteEntries.map((entry) => [entry.lead.id, entry])))

  // ── Ab `lg` zwei Spalten: links die Liste, rechts die gewählte Meldung ──
  // Ein Klick auf eine Meldung öffnet sie rechts (Shallow Routing): In der
  // Adresszeile steht die Adresse der Meldung, Neuladen und Teilen führen auf
  // ihre Seite, Zurück geht zur vorigen Auswahl. Ohne Auswahl steht rechts der
  // erste Eintrag. Ohne akute Meldung und Filter gibt es nichts
  // vorzuschlagen, dann bleibt es bei der einspaltigen Übersicht.
  const wide = new MediaQuery('width >= 64rem', false)
  const firstNoticeId = $derived(
    noticeTypeFilterActive
      ? (disruptionGroups[0] ? groupWithRelated(disruptionGroups[0].items, neighbours)[0]?.lead.id : undefined)
      : acuteEntries[0]?.lead.id,
  )
  const paneId = $derived(page.state.meldung ?? firstNoticeId)
  const selectedId = $derived(wide.current ? paneId : undefined)
  const paneStamp = $derived(allDisruptions.find((d) => d.id === paneId)?.last_changed_at ?? '')

  // Die Zeile „Bauarbeiten“ steht weit unten, die gefilterte Liste beginnt oben.
  // Gescrollt wird erst nach dem goto des Filters, das die Position sonst zurücksetzt.
  let results = $state<HTMLElement>()
  let showResultsTop = false
  function openNoticeType(type: NoticeType) {
    showResultsTop = true
    appState.selectedNoticeTypes = new Set([type])
  }
  function scrollToResults() {
    if (showResultsTop && results && results.getBoundingClientRect().top < 0) results.scrollIntoView({ block: 'start' })
    showResultsTop = false
  }

  function selectNotice(event: MouseEvent) {
    if (!wide.current || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]')
    const prefix = cityHref('/stoerung/')
    if (!link || link.target || link.dataset.ownPage !== undefined || !link.pathname.startsWith(prefix)) return
    event.preventDefault()
    const meldung = decodeURIComponent(link.pathname.slice(prefix.length))
    if (meldung !== page.state.meldung) goto(link.href, { shallow: true, state: { meldung } })
  }
</script>

<MetaTags
  title={cityTextMeta('homeTitle')}
  description={cityTextMeta('homeMetaDescription')}
  canonical={canonicalUrl(cityHref('/'))}
/>

<!-- Die Breitenbegrenzung/Zentrierung kommt jetzt aus der gemeinsamen
     Layout-Achse (page-shell in +layout.svelte, layout.css) statt aus
     einem seiteneigenen max-w-Wrapper — dieselben Kanten wie Header und
     Footer, statt einer schmalen, isolierten Spalte auf breiten
     Desktop-Screens. -->

  <!-- ── Seitenkopf + Status: Ebene 1 — sichtbarer Titel statt sr-only-h1,
       Meldungsanzahl/Aktualisierungszeit/Quellenstatus direkt darunter in
       einer kompakten Zeile (Redesign V2, Seite 1, Punkte 1-2). ── -->
{#snippet intro()}
  <PageIntro heading={t('home.heading', { city: cityName() })}>
    {#snippet kicker()}
      <span class="flex items-center gap-1.5 text-foreground" aria-live="polite">
        {#if awaitingFirstList}
          <Spinner class="size-3" />
          {t('home.updating')}
        {:else}
          <span
            class="size-1.5 rounded-full inline-block {
              sourceStatus === 'ok'    ? 'bg-green-500' :
              sourceStatus === 'stale' ? 'bg-yellow-500' :
              sourceStatus === 'error' ? 'bg-destructive' :
                                          'bg-muted-foreground'
            }"
            aria-hidden="true"
          ></span>
          {t(LIVE_KEY[sourceStatus ?? 'ok'], { time: standTime })}
        {/if}
      </span>
    {/snippet}
  </PageIntro>
{/snippet}

  <!-- Das Motiv zeigt Wien, andere Städte haben nur den Titel. -->
  {#if currentCity() === 'wien'}<WienMotiv>{@render intro()}</WienMotiv>{:else}{@render intro()}{/if}

  <!-- Live-Status-Warnung als eigene, klar umrandete Box statt als
       Text-Anhängsel an die Zeitangabe (ging darin optisch unter). -->
  {#if sourceStatus === 'stale' || sourceStatus === 'error'}
    <div class="pb-2">
      <Alert.Root
        variant={sourceStatus === 'error' ? 'destructive' : 'default'}
        class={sourceStatus === 'stale' ? 'border-yellow-500/40 bg-yellow-500/10' : ''}
      >
        <AlertCircleIcon class={sourceStatus === 'stale' ? 'text-yellow-600 dark:text-yellow-500' : ''} />
        <Alert.Description class={sourceStatus === 'stale' ? 'text-yellow-700 dark:text-yellow-400' : ''}>
          {sourceStatus === 'stale' ? t('errors.liveDataWarning') : t('errors.liveDataCritical')}
        </Alert.Description>
      </Alert.Root>
    </div>
  {/if}

  <!-- ── Filter: Ebene 2 — Werkzeug, kein Hauptinhalt. Dauerhaft im Fluss,
       niemals sticky/fixed: ihre Höhe darf sich nie ändern, während sie
       den Sentinel direkt darunter beeinflussen könnte (siehe Kommentar bei
       filterStuck oben). Kein eigener Kasten (war zu dominant, früheres
       Feedback: "fast wichtiger als die Störungen selbst"). ── -->
  <div class="pb-3 pt-1">
    <FilterBar
      showSearch={false}
      onOpenMore={() => (appState.filterOpen = true)}
      moreCount={homeFilterCount}
      showSecondaryFilters={false}
      onReset={resetHomeFilter}
    >
      {#snippet primary()}
        <ScrollFade class="py-2 -my-2">
          <FilterPills
            bare
            items={modeItems}
            selected={appState.selectedModes}
            onToggle={toggleMode}
            onClear={() => (appState.selectedModes = new Set())}
            ariaLabel={t('filter.vehicleType')}
            showCounts
          />
        </ScrollFade>
      {/snippet}
    </FilterBar>
    <!-- Alle aktiven Filter an einer Stelle, einzeln entfernbar: gewählte
         Linien und Meldungsarten. Ein Filterzustand ist keine neue
         Navigationsebene — entfernt der letzte Chip den letzten Filter, zeigt
         die Seite von selbst wieder die Übersicht. -->
    {#if activeChips.length > 0}
      <div class="pt-2">
        <ActiveFilterChips
          items={activeChips}
          onRemove={(key) => {
            if (key.startsWith('line:')) toggleLine(key.slice(5))
            else toggleNoticeType(key.slice(5) as NoticeType)
          }}
        />
      </div>
    {/if}
  </div>

  <!-- 1px-Wächter mit echter Fläche (h-px statt Nullhöhe, sonst behandelt
       IntersectionObserver ihn als Sonderfall) direkt an der Unterkante der
       vollen Filterleiste — markiert den Moment, in dem sie oben aus dem
       Sichtfenster verschwunden ist. -->
  <div {@attach stickySentinel} class="h-px" aria-hidden="true"></div>

  {#if filterStuck}
    <!-- fixed statt sticky — Begründung siehe Kommentar bei filterStuck. -->
    <div class="fixed top-0 left-0 right-0 z-30 bg-background/95 backdrop-blur-md border-b border-border/60">
      <div class="page-shell h-11 flex items-center gap-2 overflow-x-auto">
        <FilterPills
          compact
          items={modeItems}
          selected={appState.selectedModes}
          onToggle={toggleMode}
          onClear={() => (appState.selectedModes = new Set())}
          ariaLabel={t('filter.vehicleType')}
        />
        <span class="hidden sm:inline text-xs text-muted-foreground ml-auto shrink-0 pl-2">
          {visibleDisruptions.length === 1
            ? t('home.countOne', { count: visibleDisruptions.length })
            : t('home.count', { count: visibleDisruptions.length })}
        </span>
      </div>
    </div>
    <!-- Platzhalter: reserviert den Platz der fixed Kompaktzeile im Fluss —
         liegt hinter dem Sentinel oben, verschiebt dessen Position also nie
         (Muster wie BottomNav.svelte). -->
    <div class="h-11" aria-hidden="true"></div>
  {/if}

  <WeatherHeatNotice weather={liveContext?.weather} />

  <!-- ── Error ── -->
  {#if $error}
    <div class="py-5">
      <Alert.Root variant="destructive">
        <AlertCircleIcon />
        <Alert.Title>{t('errors.loadFailed')}</Alert.Title>
        <Alert.Description>{t($error)}</Alert.Description>
      </Alert.Root>
    </div>
  {/if}

  <!-- ── Ergebnisse: Ebene 3 — soll visuell dominieren, siehe Gruppenkopf-
       und Karten-Styling weiter unten ── -->
  <!-- Mindestens bildschirmhoch: der Platzhalter steht schon im
       vorgerenderten HTML, und die Fußzeile liegt damit von Anfang an
       unterhalb des sichtbaren Bereichs, statt beim Eintreffen der Liste
       nach unten zu springen (Lighthouse: Layout Shift durch den Footer). -->
  {#if awaitingFirstList}
  <div class="py-5 space-y-2 min-h-screen">
    {#each Array(5) as _, i (i)}
      <div class="h-16 rounded-xl border bg-muted animate-pulse"></div>
    {/each}
  </div>

{:else if visibleDisruptions.length === 0}
  <!-- Nach einem fehlgeschlagenen Abruf steht oben nur die Fehlermeldung:
       „Keine Meldungen aktuell“ wäre dann eine falsche Aussage. -->
  {#if !$error}
  <div class="flex flex-col items-center justify-center py-20 text-muted-foreground gap-2">
    <TriangleAlert class="size-8 opacity-30" aria-hidden="true" />
    <p class="text-sm">{t(hasActiveFiltering ? 'empty.filtered' : 'empty.disruption')}</p>
  </div>
  {/if}

{:else}
  <!-- Ein Snippet statt einer weiteren Komponente: teilt die Vorschau-/
       "Alle anzeigen"-/Abschnittskopf-Logik zwischen der Akut-Liste und
       einer nachträglich aufgeklappten Kategorie-Liste, ohne die
       Wall-of-Meldungen-Begrenzung (SECTION_PREVIEW/ACUTE_PREVIEW) zu
       duplizieren. Ersetzt das frühere Accordion vollständig durch
       direkt-verlinkte `DisruptionListItem`-Zeilen (Redesign V2, Seite 1). -->
  {#snippet groupList(group: (typeof disruptionGroups)[number])}
    <!-- Vorschau und "Alle anzeigen" zählen Einträge (Meldung samt ihrer
         eingeklappten zugehörigen Meldungen), der Abschnittskopf weiterhin
         alle Meldungen. -->
    <!-- Bei gewählter Meldungsart gibt es den Abschnitt „Hinweise an
         Haltestellen" nicht. Hinweise, die zu einer Meldung dieser Art
         gehören (z. B. „Kein Betrieb" zur Baustelle), hängen dann eingeklappt
         an ihr, statt ganz zu fehlen. In der Übersicht stehen sie im eigenen
         Abschnitt und würden hier doppelt erscheinen. -->
    {@const attachedNotices = noticeTypeFilterActive
      ? filterNotices.filter(n => group.items.some(d => d.id === n.stop_notice?.group))
      : []}
    {@const entries = groupWithRelated([...group.items, ...attachedNotices], neighbours)}
    {@const previewCount = group.type === 'acute' ? ACUTE_PREVIEW : SECTION_PREVIEW}
    {@const previewed = expandedSections.has(group.type) ? entries : entries.slice(0, previewCount)}
    {@const remaining = entries.length - previewed.length}
    <!-- Sticky, deutlich erkennbare Abschnittsüberschrift statt
         aufklappbarer Gruppen-Karte (eine
         Interaktionsebene zu viel — die Meldungsart ist über die
         Filter-Pills oben bereits wählbar). Entfällt ganz, sobald ohnehin
         nur eine Gruppe übrig ist, z. B. bei aktivem Meldungsart-Filter —
         dort wäre sie redundant (auch als Sticky-Fläche). `top-11` = Höhe
         der kompakten Filterleiste direkt darüber (h-11) — beide bilden
         zusammen einen einzigen, flachen Sticky-Stapel statt zwei
         gestapelter großer Flächen. -->
    {#snippet showAllAction()}
      {#if remaining > 0}
        <button
          type="button"
          onclick={() => expandSection(group.type)}
          class="min-h-11 inline-flex items-center text-link bg-transparent border-none cursor-pointer font-[inherit] normal-case tracking-normal
                 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >{t('home.showAll')}</button>
      {/if}
    {/snippet}

    {#if disruptionGroups.length > 1 || noticeTypeFilterActive}
      <!-- Header bleibt auch bei nur einer übrigen Gruppe sichtbar, wenn ein
           Meldungsart-Filter aktiv ist (z. B. Klick auf eine
           NoticeCategoryRow) — sonst gäbe es keinen Platz für Label/Count
           und das "Zurück zur Übersicht"-Control oben bliebe die einzige
           Orientierung. -->
      <SectionHeader
        label={group.meta.label()}
        count={group.items.length}
        Icon={group.meta.Icon}
        sticky
        stickyTop="top-11"
        action={showAllAction}
      />
    {:else if remaining > 0}
      <!-- Einzelne Gruppe: kein Abschnittskopf (siehe oben), "Alle anzeigen"
           braucht trotzdem einen sichtbaren Platz — sonst verschwindet die
           Möglichkeit, über die 20er-Vorschau hinaus zu blättern, komplett
           (z. B. bei aktivem Meldungsart- oder Verkehrsmittel-Filter mit nur
           noch einer übrigen Gruppe). -->
      <div class="flex justify-end py-1.5 text-xs font-medium">
        {@render showAllAction()}
      </div>
    {/if}

    <!-- Jede Zeile ist jetzt selbst der Link zu /stoerung/{id} (Redesign V2:
         "Ein Klick auf Titel, freie Fläche oder Pfeil öffnet unmittelbar die
         Detailseite") — kein Accordion, keine zweite Klick-Ebene mehr. -->
    <div class="space-y-2.5 pb-2">
      {#each previewed as entry (entry.lead.id)}
        <RelatedGroupItem group={entry}>
        {#snippet item(d, chainLines)}
        <!-- Rechts nur die Zeit. „Update" steht als Kennzeichen in der
             Kontextzeile, die Bestätigungszahl nur noch auf der Detailseite —
             drei Angaben nebeneinander sprengten die Zeile am Handy. -->
        <DisruptionListItem {d} selected={d.id === selectedId} destructive={group.meta.destructive} accentVar={group.meta.accentVar} withDescription stationLabel={stationLabel(d)} updated={hasTextUpdate(d)} badgeLines={chainLines}>
          {#snippet meta()}
            {@const when = hasTextUpdate(d) ? d.description_changed_at : d.start_time}
            {#if when}{formatRelative(when)}{/if}
          {/snippet}
        </DisruptionListItem>
        {/snippet}
        </RelatedGroupItem>
      {/each}
    </div>
  {/snippet}

  <!-- Der Klick wird nur abgefangen, bedient werden weiterhin die Links selbst. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div bind:this={results} class="scroll-mt-14 {paneId ? 'lg:grid lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-start lg:gap-5' : ''}" onclick={selectNotice}>
  <div class="min-w-0">
  {#if noticeTypeFilterActive}
    <!-- ── Gefilterter Zustand (Klick auf eine NoticeCategoryRow oder
         Meldungsart-Auswahl im Filterfenster — dieselbe
         appState.selectedNoticeTypes-Quelle für beide Wege). Die aktiven
         Filter stehen als Chips unter der Filterleiste (activeChips). ── -->
    {#each disruptionGroups as group (group.type)}
      {@render groupList(group)}
    {:else}
      <!-- Die gewählte Meldungsart enthält nur Haltestellenhinweise, und die
           stehen in der Übersicht, nicht in den Meldungsarten. -->
      <p class="px-3 py-5 text-sm text-muted-foreground">{t('empty.filtered')}</p>
    {/each}
  {:else}
    <!-- ── Meine Linien (Task E1): nur mit gemerkten Linien, erst im Browser ── -->
    <MyLinesSection disruptions={allDisruptions} />

    <!-- ── Akut: hellrote Fläche mit eigenem Kopf („Variante C“) ── -->
    {#if acuteGroup}
      <div class="pb-5">
        <AcuteDisruptionsPanel
          items={acuteGroup.items}
          entries={acuteEntries.map((entry) => entry.lead)}
          count={acuteEntries.length}
          modeCountItems={acuteEntries.map((entry) => ({ impacts: [entry.lead, ...entry.members, ...entry.incidentMembers].flatMap((d) => d.impacts) }))}
          {lineModeByName}
          preview={ACUTE_PREVIEW}
          stacked
        >
          {#snippet item(lead)}
            <RelatedGroupItem group={acuteEntryByLead.get(lead.id)!}>
              {#snippet item(d, chainLines)}
                <DisruptionListItem {d} variant="acute" selected={d.id === selectedId} withDescription stationLabel={stationLabel(d)} updated={hasTextUpdate(d)} badgeLines={chainLines}>
                  {#snippet meta()}
                    {@const when = hasTextUpdate(d) ? d.description_changed_at : d.start_time}
                    {#if when}{formatRelative(when)}{/if}
                  {/snippet}
                </DisruptionListItem>
              {/snippet}
            </RelatedGroupItem>
          {/snippet}
        </AcuteDisruptionsPanel>
      </div>
    {:else if stopNoticeBundles.length > 0}
      <!-- Ohne den Satz begänne die Seite mit den Haltestellenhinweisen und
           läse sich, als wären sie die akuten Störungen. -->
      <p class="mb-5 panel-flush px-5 py-3 text-sm text-muted-foreground">{t('home.noAcute')}</p>
    {/if}

    {#if campaigns.length > 0}
      <ul class="mb-5 space-y-1 panel-flush px-5 py-3 text-sm" aria-label={t('home.campaignLabel')}>
        {#each campaigns as campaign (campaign.id)}
          <li>
            <span class="text-muted-foreground">{t(campaign.provider === 'wiener-linien' ? 'home.campaignLabel' : 'home.campaignLabelOther')}:</span>
            <a class="font-medium underline-offset-2 hover:underline" href={cityHref(`/stoerung/${campaign.id}`)}>{campaign.title}</a>
            {#if campaign.stationCount > 0}
              <span class="text-muted-foreground">· {t(campaign.stationCount === 1 ? 'home.campaignStationsOne' : 'home.campaignStations', { count: campaign.stationCount })}</span>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}

    <!-- Ohne rechte Spalte stehen Haltestellenhinweise und weitere Meldungen ab `lg` nebeneinander. -->
    <div class="grid grid-cols-1 gap-x-5 gap-y-2 {paneId ? '' : 'lg:grid-cols-2 lg:items-start'}">
    <!-- ── Hinweise an Haltestellen: eine Zeile je Haltestelle, nur Name,
         Art und betroffene Linien (kein Meldungstitel) ── -->
    {#if stopNoticeBundles.length > 0}
      {@const shownBundles = stopNoticesExpanded ? stopNoticeBundles : stopNoticeBundles.slice(0, STOP_NOTICE_PREVIEW)}
      {#snippet showAllStopNotices()}
        {#if shownBundles.length < stopNoticeBundles.length}
          <button
            type="button"
            onclick={() => (stopNoticesExpanded = true)}
            class="min-h-11 inline-flex items-center text-link bg-transparent border-none cursor-pointer font-[inherit] normal-case tracking-normal
                   focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >{t('home.showAll')}</button>
        {/if}
      {/snippet}
      <div>
        <SectionHeader
          label={t('home.stopNoticesHeading')}
          Icon={MapPinned}
          detail={selectedId ? undefined : stopNoticesSummary(stopNotices.length, stopNoticeBundles.length)}
          action={showAllStopNotices}
        />
        <div class="panel-flush overflow-hidden divide-y divide-border/60" data-testid="stop-notices">
          {#each shownBundles as bundle (bundle.key)}
            <StopNoticeBundle {bundle} />
          {/each}
        </div>
      </div>
    {/if}

    <!-- ── Jede weitere Meldungsart nur als kompakte Zusammenfassungszeile;
         volle Listen erst nach Klick, über den gefilterten Zustand oben. ── -->
    {#if otherGroups.length > 0}
      <div>
        <SectionHeader label={t('home.otherNoticesHeading')} />
        <div class="panel-flush overflow-hidden [&>button:last-child]:border-b-0">
        {#each otherGroups as group (group.type)}
          <NoticeCategoryRow
            label={group.meta.label()}
            count={group.items.length}
            type={group.type}
            accentVar={group.meta.accentVar}
            onclick={() => openNoticeType(group.type)}
          />
        {/each}
        </div>
      </div>
    {/if}
    </div>
  {/if}
  </div>
  {#if paneId}<MeldungPane id={paneId} stamp={paneStamp} load={wide.current} />{/if}
  </div>
{/if}

<!-- ── Filter Panel: Verkehrsmittel/Status/Zeitraum/Meldungsgruppe/Linien in einer Fläche ── -->
<FilterPanel
  bind:open={appState.filterOpen}
  showModes={false}
  showStatus={false}
  showDateRange={false}
  showCategories={false}
  {modeItems}
  selectedModes={appState.selectedModes}
  onToggleMode={toggleMode}
  onClearModes={() => (appState.selectedModes = new Set())}
  onToggleStatus={() => {}}
  onSetDatePreset={() => {}}
  lines={availableLines}
  {lineModeByName}
  selectedLines={appState.selectedLines}
  selectedNoticeTypes={appState.selectedNoticeTypes}
  onToggleLine={toggleLine}
  onToggleCat={() => {}}
  onToggleNoticeType={toggleNoticeType}
  onAllLines={allLines}
  onNoneLines={noneLines}
  onApply={() => (appState.filterOpen = false)}
  onResetAll={resetHomeFilter}
/>
