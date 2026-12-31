<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Schematischer Linienverlauf, als zusammenhängendes Linienobjekt gestaltet
  (PR5.1-Hardening): eine durchgehende, echt gefärbte Achse statt einer
  Liste loser Datensätze. Mobile und Desktop zeigen beide dieselbe eine
  gewählte Richtung, umgeschaltet über denselben LineDirectionSwitcher —
  nur die Markup-Struktur pro Richtung unterscheidet sich (vertikale
  Timeline vs. horizontaler Netzplan, siehe LineRouteDiagram.svelte's
  `mode`-Prop), kein Duplikat der eigentlichen Diagramm-Logik.

  lineColor kommt bewusst NICHT aus route.line.color (oeffi-api ADR-0025:
  das ist ein modes.color_default-Wert, EIN Farbwert pro Verkehrsmittel-Typ,
  keine echte Pro-Linien-Farbe — der bestätigte "U4 wird teilweise rot"-Bug)
  — sondern aus derselben Tabelle, die LineBadge längst intern korrekt
  verwendet (#lib/lineColor), damit Header-Badge, Routen-Achse,
  Stationspunkte und Transfer-Badges überall dieselbe reale Farbe zeigen.
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { cityHref, cityName, cityNameMeta } from '#lib/site/current.js'
  import { displayStatus } from '#lib/disruptionLifecycle.js'
  import { variantChoices, defaultVariant } from '#lib/lineVariants.js'
  import LineVariantSelect from '#lib/components/line/LineVariantSelect.svelte'

  import type { PageProps } from './$types'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import LineDirectionSwitcher from '#lib/components/line/LineDirectionSwitcher.svelte'
  import LineRouteDiagram from '#lib/components/line/LineRouteDiagram.svelte'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import DisruptionListItem from '#lib/components/DisruptionListItem.svelte'
  import RelatedGroupItem from '#lib/components/RelatedGroupItem.svelte'
  import StopNoticeBundle from '#lib/components/StopNoticeBundle.svelte'
  import { bundleStopNoticesByStation, isAttachedStopNotice, isStopNotice } from '#lib/stopNotices.js'
  import { stopNoticesSummary } from '#lib/stopNoticesSummary.js'
  import AcuteDisruptionsPanel from '#lib/components/AcuteDisruptionsPanel.svelte'
  import NoticeTypeIcon from '#lib/components/NoticeTypeIcon.svelte'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import Archive from '@lucide/svelte/icons/archive'
  import { groupWithRelated, relatedNeighbours } from '#lib/relatedDisruptions.js'
  import StatusChip from '#lib/components/StatusChip.svelte'
  import ContextMapCard from '#lib/components/ContextMapCard.svelte'
  import Clock from '@lucide/svelte/icons/clock'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import { lineNameToSlug } from '#lib/lineSlug.js'
  import { lineColor as resolveLineColor } from '#lib/lineColor.js'
  import { isNightLine } from '#lib/lineModes.js'
  import Moon from '@lucide/svelte/icons/moon'
  import Building2 from '@lucide/svelte/icons/building-2'
  import { operatorPath } from '#lib/operatorPage.js'
  import MyLineToggle from '#lib/components/MyLineToggle.svelte'
  import { otherLinesAlongRoute } from '#lib/otherLines.js'
  import { noticeType } from '#lib/noticeTypes.js'
  import { stationLabel } from '#lib/stationLabel.js'
  import { NOTICE_GROUP_META, NOTICE_GROUP_ORDER } from '#lib/noticeGroups.js'
  import EditorialNoticeBanner from '#lib/components/EditorialNoticeBanner.svelte'
  import { t, tMeta } from '#lib/i18n/index.js'
  import type { MonitorLineRouteStop } from '#lib/types/index.js'
  import type { MapSegment } from '#lib/routeMapData.js'
  import LineRouteStopDepartures from '#lib/components/line/LineRouteStopDepartures.svelte'
  import X from '@lucide/svelte/icons/x'
  import { resolveIncidentRoute } from '#lib/incidentRoute.js'
  import { directionDisplayLabel } from '#lib/directionLabel.js'

  let { data }: PageProps = $props()
  const route = $derived(data.route)
  const disruptions = $derived(data.disruptions)
  // Gliederung wie die Startseite (Variante C): akute Störungen im roten
  // Block, Haltestellenhinweise als eine Zeile je Haltestelle (nur Name und
  // Linien, StopNoticeBundle), alles Übrige eingeklappt je
  // Meldungsart — Aufzugsmeldungen dominierten sonst die Liste einer
  // U-Bahn-Linie (U1: 9 von 11).
  const lineNeighbours = $derived(relatedNeighbours(disruptions))
  const stopNotices = $derived(disruptions.filter((d) => isAttachedStopNotice(d)))
  const acuteDisruptions = $derived(
    disruptions.filter((d) => !isAttachedStopNotice(d) && noticeType(d) === 'acute' && displayStatus(d) === 'active'),
  )
  const otherEntries = $derived(
    groupWithRelated(disruptions.filter((d) => !isAttachedStopNotice(d) && !acuteDisruptions.includes(d)), lineNeighbours, {
      canGroup: (lead, member) => noticeType(lead) === noticeType(member),
    }),
  )
  const stopNoticeBundles = $derived(
    bundleStopNoticesByStation(stopNotices, disruptions.filter((d) => !isStopNotice(d))),
  )
  const otherGroups = $derived(
    NOTICE_GROUP_ORDER.map((type) => ({ type, entries: otherEntries.filter((e) => noticeType(e.lead) === type) }))
      .filter((g) => g.entries.length > 0),
  )
  const routeStops = $derived(defaultVariant(variantChoices(route.directions[0]?.variants ?? []))?.variant.stops ?? [])
  const routeTitle = $derived(
    routeStops.length >= 2 ? `${routeStops[0]!.name} – ${routeStops[routeStops.length - 1]!.name}` : null,
  )
  const notices = $derived(data.notices)
  const lineName = $derived(route.line.name)
  const lineColor = $derived(resolveLineColor(lineName))

  // $effect statt $state(route...) initialisieren: SvelteKit behält diese
  // Komponente bei einer Client-seitigen Navigation zwischen zwei
  // /linie/[slug]-Seiten bei (kein Remount) — ohne den Effekt bliebe eine
  // zuvor gewählte Richtung über einen Linienwechsel hinweg bestehen.
  let selectedDirectionCode = $state('')
  $effect(() => {
    selectedDirectionCode = route.directions[0]?.code ?? ''
    variantSelection = null
  })
  const selectedDirection = $derived(
    route.directions.find((d) => d.code === selectedDirectionCode) ?? route.directions[0],
  )

  let variantSelection = $state<{ scope: string; key: string } | null>(null)
  const variantScope = $derived(`${lineName}:${selectedDirection?.code ?? ''}`)
  // Only this direction's variants; directionless variants belong to no direction (ADR-0038).
  const choices = $derived(variantChoices(selectedDirection?.variants ?? []))
  const selectedChoice = $derived(
    (variantSelection?.scope === variantScope ? choices.find(c => c.key === variantSelection?.key) : undefined)
      ?? defaultVariant(choices),
  )
  const selectedVariant = $derived(selectedChoice?.variant)
  function selectVariant(key: string) { variantSelection = { scope: variantScope, key } }

  const diagramHeading = $derived(selectedDirection ? directionDisplayLabel(selectedDirection,
      Math.max(route.directions.indexOf(selectedDirection), 0), {
        towards: to => t('line.diagramHeading', { direction: to }),
        fallback: n => t('line.directionFallback', { n }),
      }) : t('support.routeVariant'))

  const canonical = $derived(canonicalUrl(cityHref(`/linie/${lineNameToSlug(lineName)}`)))
  const metaTitle = $derived(tMeta('line.metaTitle', { line: lineName, city: cityNameMeta() }))
  const metaDescription = $derived(tMeta('line.metaDescription', { line: lineName, city: cityNameMeta() }))

  // Map and diagram share the selected backend variant. Ambiguous routes
  // have no trustworthy order and are not drawn.
  const mapSegments = $derived.by((): MapSegment[] =>
    (selectedVariant ? [selectedVariant] : [])
      .filter((v) => !v.ambiguous && v.stops.length > 0)
      .map((v) => ({
        lineName,
        color: lineColor,
        stops: v.stops.map((s) => ({ id: s.station_id, name: s.name, lat: s.lat, lon: s.lon, transfers: s.transfers })),
        affectedIds: affectedStationIdsForSelectedDirection,
        badges: false,
      })),
  )

  const archiveHref = $derived(cityHref(`/archiv?lines=${encodeURIComponent(lineName)}`))

  // "Andere Linien hier" (PR6) — nutzt die pro Station bereits vorhandenen
  // Umsteige-Daten (dieselben, die der Netzplan selbst schon als Transfer-
  // Badges zeigt), keine neue Backend-Fläche.
  const otherLines = $derived(otherLinesAlongRoute(route.directions, lineName))
  // Begrenzung analog zur Startseite (Redesign, SECTION_PREVIEW) — eine
  // stark vernetzte Linie wie U4 hat hier über 70 Umsteigelinien, was ohne
  // Deckel die Seite ausufern lässt.
  const OTHER_LINES_PREVIEW = 20
  let otherLinesExpanded = $state(false)
  const otherLinesPreviewed = $derived(
    otherLinesExpanded ? otherLines : otherLines.slice(0, OTHER_LINES_PREVIEW),
  )

  // Strukturierte Daten (PR6) — folgt exakt demselben Einbettungs-/
  // Escaping-Muster wie das bestehende NewsArticle-JSON-LD auf
  // /stoerung/[id] (docs/GOOGLE_NEWS.md), hier als einfache BreadcrumbList
  // Start → aktuelle Linie.
  const breadcrumbJsonLd = $derived({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: tMeta('app.name'), item: canonicalUrl(cityHref('/')) },
      { '@type': 'ListItem', position: 2, name: tMeta('line.heading', { line: lineName, city: cityNameMeta() }), item: canonical },
    ],
  })

  // vormals ein direktionaler Vorfilter über die vom
  // Feed gemeldeten directions[]-Codes — dieselbe Fehlerklasse wie der in
  // Phase 3 auf der Störungsdetailseite behobene Fehler ("3 betroffene
  // Haltestellen im Text, nur 1 Marker im Diagramm"): eine Station, die eine
  // Meldung nur für einen ANDEREN Richtungscode führt, wäre hier verloren
  // gegangen, obwohl sie ein echter Stop der gerade gezeigten Richtung ist.
  //
  // Jetzt dieselbe Auflösungs-Engine wie auf der Störungsdetailseite
  // (incidentRoute.ts) — pro aktiver Störung einmal aufgerufen, mit einer
  // Präferenz für die gerade gewählte Richtung. Eine Störung trägt nur bei,
  // wenn diese Präferenz auch tatsächlich griff (rendering.directionCode
  // stimmt mit der gewählten Richtung überein) — sonst hätte diese Störung
  // für die andere Richtung eine bessere/andere Abdeckung, und ihre
  // Stationen hier mit hineinzunehmen wäre wieder das alte "beide Panels
  // markieren, nur weil beide bedient werden"-Problem, das der ursprüngliche
  // Kommentar hier schon ausdrücklich verbieten wollte.
  const affectedStationIdsForSelectedDirection = $derived.by(() => {
    const ids = new Set<number>()
    if (!selectedDirection) return ids
    for (const d of disruptions) {
      if (d.location_scope !== 'stations') continue
      const res = resolveIncidentRoute(d.affected_stations, route, { preferDirectionCode: selectedDirection.code })
      if (res.rendering?.directionCode !== selectedDirection.code) continue
      for (const p of res.placed) ids.add(p.station_id)
    }
    return ids
  })

  // Ein einziges, fest verankertes Detailpanel für den Linienplan (Desktop)
  // statt eines frei schwebenden Popups pro Station — der State lebt hier,
  // nicht in LineRouteDesktopTrack.
  let selectedStop = $state<MonitorLineRouteStop | null>(null)
  $effect(() => {
    void variantScope
    void selectedVariant
    selectedStop = null
  })
  function selectStop(stop: MonitorLineRouteStop) {
    selectedStop = selectedStop?.station_id === stop.station_id ? null : stop
  }
</script>

<MetaTags title={metaTitle} description={metaDescription} {canonical} />

<svelte:head>
  {@html `<script type="application/ld+json">${JSON.stringify(breadcrumbJsonLd).replace(/</g, '\\u003c')}</script>`}
</svelte:head>

<div class="flex items-center gap-3.5 pt-1">
  {#if isNightLine(lineName)}
    <span class="relative inline-flex shrink-0">
      <LineBadge marker line={lineName} size="xl" />
      <span
        class="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-background border border-border"
        title={t('lines.nightLine')}
      >
        <Moon class="size-2.5 text-muted-foreground" aria-hidden="true" />
        <span class="sr-only">{t('lines.nightLine')}</span>
      </span>
    </span>
  {:else}
    <span class="shrink-0"><LineBadge line={lineName} size="xl" /></span>
  {/if}
  <div class="min-w-0 flex-1">
    <h1 class="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight">
      {#if routeTitle}<span class="sr-only">{t('line.heading', { line: lineName, city: cityName() })}: </span>{routeTitle}{:else}{t('line.heading', { line: lineName, city: cityName() })}{/if}
    </h1>
    {#if routeStops.length > 0}<p class="text-sm text-muted-foreground mt-0.5">{t('line.stationCount', { count: routeStops.length })}</p>{/if}
  </div>
  <!-- „Meine Linien“ (Task E1): Linie merken, nur im Browser. -->
  <MyLineToggle line={lineName} />
  {#if acuteDisruptions.length > 0}
    <span class="hidden sm:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-destructive/10 text-destructive text-xs font-semibold shrink-0">
      <span class="size-1.5 rounded-full bg-destructive" aria-hidden="true"></span>
      {acuteDisruptions.length === 1 ? t('monitor.acuteCountOne') : t('monitor.acuteCount', { count: acuteDisruptions.length })}
    </span>
  {/if}
</div>

<EditorialNoticeBanner {notices} />

{#if disruptions.length > 0}
  <h2 class="sr-only">
    {t('line.disruptionsHeading')} · {disruptions.length === 1
      ? t('home.countOne', { count: disruptions.length })
      : t('home.count', { count: disruptions.length })}
  </h2>
  {#if acuteDisruptions.length > 0}
    <!-- Akute Störungen so auffällig wie auf der Startseite (gemeinsamer Block). -->
    <div class="mt-4" data-testid="line-acute">
      <!-- Ohne hideLines: sonst stünde in der Karte nur der rote Punkt ohne Badge. -->
      <AcuteDisruptionsPanel items={acuteDisruptions} preview={3}>
        {#snippet extra(d)}
          {#if d.location_scope === 'stations' && d.affected_stations.length > 0}
            <span class="px-1 text-xs text-muted-foreground">
              {d.affected_stations.length === 1 ? t('line.affectedStationsOne') : t('line.affectedStations', { count: d.affected_stations.length })}
            </span>
          {/if}
        {/snippet}
      </AcuteDisruptionsPanel>
    </div>
  {/if}
  <div class="mt-5 grid gap-x-7 gap-y-5 lg:grid-cols-2 lg:items-start">
    {#if stopNoticeBundles.length > 0 || otherGroups.length > 0}
      <div class="contents">
        {#if stopNoticeBundles.length > 0}
          <section aria-labelledby="line-stop-notices-heading">
            <h3 id="line-stop-notices-heading" class="section-label text-muted-foreground mb-2 px-0.5 flex flex-wrap items-center gap-x-1.5">
              <NoticeTypeIcon type="stop_change" decorative />
              {t('home.stopNoticesHeading')}
              <span class="font-medium normal-case tracking-normal">· {stopNoticesSummary(stopNotices.length, stopNoticeBundles.length)}</span>
            </h3>
            <!-- Eine Zeile je Haltestelle (Name, Art, Linien, kein Meldungstitel). Führt in den Bereich Störungen der Haltestelle. -->
            <div class="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border/60" data-testid="stop-notices">
              {#each stopNoticeBundles as bundle (bundle.key)}
                <StopNoticeBundle {bundle} />
              {/each}
            </div>
          </section>
        {/if}

        {#if otherGroups.length > 0}
          <section aria-labelledby="line-other-heading">
            <h3 id="line-other-heading" class="section-label text-muted-foreground mb-2 px-0.5">{t('line.otherNoticesHeading')}</h3>
            <!-- Je Meldungsart ein Accordion. Zugehörige Meldungen (oeffi-api
                 ADR-0040) stehen eingeklappt unter dem ersten Eintrag, nur
                 innerhalb derselben Meldungsart. -->
            <div class="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
              {#each otherGroups as group (group.type)}
                <details class="group/acc" data-testid="line-notice-group-{group.type}">
                  <summary
                    class="flex items-center gap-2.5 px-3.5 py-3 min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden
                           hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  >
                    <NoticeTypeIcon type={group.type} decorative />
                    <span class="flex-1 text-sm font-medium">{NOTICE_GROUP_META[group.type].label()}</span>
                    <span class="text-sm text-muted-foreground tabular-nums">{group.entries.reduce((n, e) => n + 1 + e.members.length, 0)}</span>
                    <ChevronDown class="size-4 text-muted-foreground transition-transform group-open/acc:rotate-180" aria-hidden="true" />
                  </summary>
                  <div class="space-y-1.5 px-2 pb-2">
                    {#each group.entries as entry (entry.lead.id)}
                      <RelatedGroupItem group={entry}>
                        {#snippet item(d, chainLines)}
                          <!-- Die eigene Linie steht im Seitenkopf, nicht noch einmal in
                               jeder Zeile; „Aktiv" ist hier der Normalfall und wird nur
                               genannt, wenn eine Meldung geplant oder beendet ist. -->
                          <DisruptionListItem
                            {d}
                            destructive={NOTICE_GROUP_META[noticeType(d)].destructive}
                            withDescription
                            stationLabel={stationLabel(d)}
                            maxLines={2}
                            hideLines={[lineName]}
                            badgeLines={chainLines}
                          >
                            {#snippet meta()}
                              {#if displayStatus(d) !== 'active'}<StatusChip {d} />{/if}
                            {/snippet}
                          </DisruptionListItem>
                        {/snippet}
                      </RelatedGroupItem>
                    {/each}
                  </div>
                </details>
              {/each}
            </div>
          </section>
        {/if}
      </div>
    {/if}
  </div>
{/if}

<h2 class="section-label text-muted-foreground mt-6 mb-2 px-0.5">{t('line.routeHeading')}</h2>
<div class="flex flex-wrap items-center gap-3 justify-between lg:justify-start">
  <div>
    {#if selectedDirection}
      <LineDirectionSwitcher
        directions={route.directions}
        selectedCode={selectedDirection.code}
        onselect={(code) => { selectedDirectionCode = code; variantSelection = null }}
      />
    {/if}
  </div>
</div>

{#key variantScope}
  <LineVariantSelect {choices} selectedKey={selectedChoice?.key ?? ''} onselect={selectVariant} />
{/key}

{#if mapSegments.length > 0}
  <div class="mt-3">
    <ContextMapCard subtitle={t('map.cardSubtitleLine')} segments={mapSegments} />
  </div>
{/if}

<!-- Mobile und Desktop per CSS (lg:hidden / hidden lg:block), nicht per
     JS-Breitenabfrage: der Server kennt die Bildschirmbreite nicht, ein
     JS-Umschalten würde bei der Hydration den DOM-Baum austauschen. -->
<div class="mt-3 lg:hidden rounded-xl border border-border bg-card px-3 py-2">
  {#if selectedVariant}
    <LineRouteDiagram
      variant={selectedVariant}
      {lineColor}
      affectedStationIds={affectedStationIdsForSelectedDirection}
      mode="mobile"
    />
  {/if}
</div>

<!-- Desktop: dieselbe gewählte Richtung wie mobil, nur als Netzplan statt
     vertikaler Timeline (LineRouteDiagram mode="desktop") — kein Duplikat
     der Richtungslogik, nur eine andere Markup-Struktur. `panel-flush` (Phase 1) statt des wiederholten "rounded-xl border" —
     flush statt panel, weil Kopfzeile/Diagramm/Detailpanel je eigenes
     Padding mit unterschiedlichen Trennlinien brauchen. Kopfzeile nennt nur
     die Richtung, KEINE "Letzte Aktualisierung"-Zeile: die Routendaten
     werden einmal beim Seitenaufbau geladen, es gibt keinen echten
     Zeitstempel dafür — eine erfundene Angabe wäre genau die
     verbotene Scheinpräzision. -->
<div class="mt-5 hidden lg:block panel-flush">
  {#if selectedVariant}
    <div class="px-4 pt-3 pb-2.5 border-b border-border">
      <p class="section-label text-muted-foreground">
        {diagramHeading}
      </p>
    </div>
    <div class="p-4">
      <LineRouteDiagram
        variant={selectedVariant}
        {lineColor}
        affectedStationIds={affectedStationIdsForSelectedDirection}
        mode="desktop"
        selectedStopId={selectedStop?.station_id ?? null}
        onSelectStop={selectStop}
      />
    </div>
  {/if}

  {#if selectedStop}
    <div class="p-4 border-t border-border">
      <div class="flex items-center justify-between mb-2">
        <span class="text-sm font-semibold">{selectedStop.name}</span>
        <button
          type="button"
          onclick={() => (selectedStop = null)}
          aria-label={t('filter.close')}
          class="text-muted-foreground hover:text-foreground rounded
                 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <X class="size-4" aria-hidden="true" />
        </button>
      </div>
      <LineRouteStopDepartures stop={selectedStop} />
    </div>
  {/if}
</div>

{#if !selectedVariant}<p class="mt-4 text-sm text-muted-foreground">{t('support.emptyRoute')}</p>{/if}

<!-- Zwei große CTA-Panels (`panel`-Utility
     statt des wiederholten "rounded-xl border p-4"). Beide Ziele existieren
     bereits real, keine neue Seite/kein neuer Endpoint. Die frühere dritte
     Aufzugs-Kachel (verlinkte auf die inzwischen entfernte /karte, gefiltert
     auf Aufzugs-Kategorien) ist ersatzlos entfallen (Phase 6) —
     Aufzugsstörungen dieser Linie stehen bereits vollständig in der
     Störungsliste oben auf der Seite. -->
<ul class="mt-5 rounded-xl border border-border bg-card divide-y divide-border overflow-hidden sm:grid sm:divide-y-0 sm:divide-x {data.operator ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}">
  {#each [
    { href: cityHref('/abfahrtsmonitor'), Icon: Clock, title: t('line.departuresTileTitle'), subtitle: t('line.departuresTileSubtitle') },
    { href: archiveHref, Icon: Archive, title: t('line.disruptionsTileTitle'), subtitle: t('line.disruptionsTileSubtitle') },
    // Betreiberseite.
    ...(data.operator
      ? [{ href: cityHref(operatorPath(data.operator.slug)), Icon: Building2, title: t('line.operatorTileTitle', { name: data.operator.name }), subtitle: t('line.operatorTileSubtitle') }]
      : []),
  ] as tile (tile.href)}
    <li>
      <a
        href={tile.href}
        class="flex items-center gap-3 px-3.5 py-3 no-underline text-inherit transition-colors hover:bg-muted/40
               focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <tile.Icon class="size-4 shrink-0" aria-hidden="true" />
        <span class="flex-1 min-w-0">
          <span class="block text-sm font-medium">{tile.title}</span>
          <span class="block text-xs text-muted-foreground">{tile.subtitle}</span>
        </span>
        <ChevronRight class="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
      </a>
    </li>
  {/each}
</ul>

<!-- "Andere Linien hier" (PR6) — Entdeckungspfad zu Linien, die diese Linie
     kreuzt, ans Ende gestellt (die Kacheln oben sind aktionsorientiert,
     dieses Modul ist "weiterstöbern"). Jetzt als eigenes Panel (Phase 8). -->
{#if otherLines.length > 0}
  <div class="mt-5 rounded-xl border border-border bg-card p-3.5">
    <h2 class="flex items-center justify-between gap-2 section-label text-muted-foreground mb-2.5">
      {t('line.otherLinesHeading')}
      {#if otherLines.length > OTHER_LINES_PREVIEW && !otherLinesExpanded}
        <button
          type="button"
          onclick={() => (otherLinesExpanded = true)}
          class="text-link bg-transparent border-none cursor-pointer font-[inherit] normal-case tracking-normal
                 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >{t('home.showAll')}</button>
      {/if}
    </h2>
    <div class="flex flex-wrap gap-1.5">
      {#each otherLinesPreviewed as otherLine (otherLine)}
        {#if isNightLine(otherLine)}
          <span class="relative inline-flex shrink-0">
            <LineBadge marker line={otherLine} size="sm" href={cityHref(`/linie/${lineNameToSlug(otherLine)}`)} />
            <span
              class="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-background border border-border"
              title={t('lines.nightLine')}
            >
              <Moon class="size-2.5 text-muted-foreground" aria-hidden="true" />
              <span class="sr-only">{t('lines.nightLine')}</span>
            </span>
          </span>
        {:else}
          <LineBadge line={otherLine} size="sm" href={cityHref(`/linie/${lineNameToSlug(otherLine)}`)} />
        {/if}
      {/each}
    </div>
  </div>
{/if}
