<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { cityHref, cityPageTitle } from '#lib/site/current.js'
	import type { PageProps } from './$types';
  import DisruptionBody from '#lib/components/DisruptionBody.svelte'
  import DisruptionHistory from '#lib/components/DisruptionHistory.svelte'
  import MetaTags from '#lib/components/MetaTags.svelte';
  import IncidentHeader from '#lib/components/incident/IncidentHeader.svelte'
  import IncidentActions from '#lib/components/incident/IncidentActions.svelte'
  import IncidentMeta from '#lib/components/incident/IncidentMeta.svelte'
  import RelatedDisruptionsCard from '#lib/components/incident/RelatedDisruptionsCard.svelte'
  import TranslationNotice from '#lib/components/incident/TranslationNotice.svelte'
  import SourceNotice from '#lib/components/incident/SourceNotice.svelte'
  import StopNoticeParentDetails from '#lib/components/incident/StopNoticeParentDetails.svelte'
  import IncidentBody from '#lib/components/incident/IncidentBody.svelte'
  import { incidentEnd, incidentIsActive, incidentOf } from '#lib/incident.js'
  import * as Alert from '#lib/components/ui/alert/index.js'
  import EditorialNoticeBanner from '#lib/components/EditorialNoticeBanner.svelte'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import ContextMapCard from '#lib/components/ContextMapCard.svelte'
  import LineRouteDiagram from '#lib/components/line/LineRouteDiagram.svelte'
  import LineDirectionSwitcher from '#lib/components/line/LineDirectionSwitcher.svelte'
  import LineSwitcher from '#lib/components/line/LineSwitcher.svelte'
  import { fetchMonitorLineRoute } from '#lib/api/lines.js'
  import type { MonitorLineRouteDirection, MonitorLineRouteStop } from '#lib/types/index.js'
  import { formatDate, formatDateTime } from '#lib/i18n/datetime.js'
  import { t, getLocale } from '#lib/i18n/index.js'
  import { localizeDisruption } from '#lib/disruptionLocalization.js'
  import { categoryLabel } from '#lib/categoryLabel.js'
  import { effectiveEnd } from '#lib/disruptionLifecycle.js'
  import { lineColor as resolveLineColor } from '#lib/lineColor.js'
  import { disruptionOgImage } from '#lib/ogImage.js'
  import { sliceAroundRange, type MapSegment } from '#lib/routeMapData.js'
  import {
    resolveIncidentRoute,
    directionOptions,
    shouldOfferDirectionSwitcher,
    diagramHighlightIds,
    affectedSummary,
  } from '#lib/incidentRoute.js'

  // `embedded`: rechte Spalte der Startseite am Desktop (MeldungPane.svelte) —
  // ohne Seitendaten (Titel, JSON-LD) und Brotkrume, alles in einer Spalte.
  let { data, embedded = false }: PageProps & { embedded?: boolean } = $props();
  const d = $derived(data.disruption);
  // Linien ohne Linienseite (aus dem Loader, also schon im SSR-HTML wirksam).
  const linesWithoutPage = $derived(new Set(data.linesWithoutPage));
  const notices = $derived(data.notices);
  const lines = $derived(d.impacts.map(i => i.line).filter((l): l is string => l !== null));
  // Vorfall (oeffi-api ADR-0047): jede Meldungsseite eines Vorfalls zeigt den
  // Vorfall — Ursache ohne Linienpräfix als Überschrift, alle Linien als
  // Badges, darunter alle Meldungen. Ohne Vorfall bleibt die Seite wie bisher.
  const incident = $derived(incidentOf(d));
  const headerLines = $derived(incident ? incident.lines : lines);
  // Läuft eine andere Meldung des Vorfalls noch, ist der Vorfall aktiv: kein
  // Veraltet-Hinweis, die aktiven Meldungen stehen in der Vorfallkarte.
  const incidentActive = $derived(incident ? incidentIsActive(incident) : false);
  const showStale = $derived(data.stale && !incidentActive);

  // Sichtbare Sprache dieser Meldung (oeffi-api ADR-0034). `view` ist reine
  // Darstellung für Titel/Text/Verlauf/Teilen — `d` bleibt das deutsche
  // Original, und SEO (metaTitle, JSON-LD, Sitemap) liest bewusst weiter nur
  // `d.*`. „Deutsches Original anzeigen" gilt nur für diese eine Meldung und
  // ändert nicht die Sprache der Website; an die ID gebunden, damit die
  // Auswahl beim Weiternavigieren zu einer anderen Meldung nicht mitwandert.
  let showOriginalFor = $state<string | null>(null)
  const showOriginal = $derived(showOriginalFor === d.id)
  const view = $derived(localizeDisruption(d, getLocale(), { showOriginal }))
  const crumbCategory = $derived(categoryLabel(d.category, getLocale()))
  function toggleOriginal() {
    showOriginalFor = showOriginal ? null : d.id
  }

  // Betroffene Station(en) (location_scope/affected_stations existierte
  // bereits im öffentlichen Schema (ADR-0027) und wird auf Startseite/
  // Linienseite schon genutzt, aber bisher nirgends hier). Zwei echte Fälle,
  // ein erfundener wird nie gezeigt: bei "stations" die aufgelösten Namen
  // (wie stationLabel() auf der Startseite — nur Namen, keine rohen
  // Richtungscodes ("1"/"2"/leer, vor ADR-0033 "H"/"R"), die außerhalb einer
  // Linienverlauf-Ansicht ohne Kontext nicht verständlich sind); bei "line" mit vorhandenem
  // kind_meta.station (häufig bei Aufzugsmeldungen) der bereits vom Feed
  // selbst gelieferte Klartext-Stationsname, erkennbar als von Wiener
  // Linien genannt statt als aufgelöste Struktur; bei "unresolved" nichts
  // (ADR-0027: nie eine nicht auflösbare Lage vortäuschen).
  const resolvedStationNames = $derived(
    d.location_scope === 'stations' ? d.affected_stations.map((s) => s.name) : [],
  )
  const providerNamedStation = $derived(
    d.location_scope === 'line' ? (d.kind_meta?.station ?? null) : null,
  )

  // ── Liniendiagramm ──────────────────────────────
  // Die gesamte Affected-Station-↔-Route-Matching-Logik lebt jetzt in
  // src/lib/incidentRoute.ts (fachliche Korrektur des gemeldeten Fehlers
  // "3 betroffene Haltestellen im Text, nur 1 Marker im Diagramm" — der
  // frühere direktionale Vorfilter hier an dieser Stelle war die Ursache).
  // Diese Seite bleibt reiner Konsument: EINE Auflösung (`res`), EINE
  // Zählstelle (`summary`), EINE Kartendatenquelle (`mapSegments`) — Text,
  // Diagramm und Karte können dadurch strukturell nicht mehr auseinanderlaufen.
  //
  // Multi-Line ("beste Linie SSR, Rest on demand"): `data.route` ist bereits
  // die Route der ersten betroffenen Linie (`data.ssrLine`, serverseitig
  // geladen, siehe +page.ts) — keine zusätzliche SSR-Latenz für weitere
  // Linien. `data.otherLines` sind die restlichen betroffenen Linien; ihre
  // Route wird erst bei Klick auf den Linienschalter clientseitig
  // nachgeladen (`selectLine()` unten).
  //
  // WICHTIG (real aufgetretener Fehler beim Verifizieren): `$effect` läuft
  // NIE während SSR — eine erste Zuweisung von `lineRoutes`/`selectedLine`
  // aus `data` in einem `$effect` bedeutete, `route` war beim allerersten
  // (serverseitig gerenderten) Aufbau dieser Seite immer `null`, das
  // Liniendiagramm fehlte im initialen HTML vollständig (Google/Social-Media-
  // Crawler hätten es nie gesehen). Deshalb rein `$derived`: `extraLineRoutes`
  // ist echter (mutierbarer) State nur für nachgeladene Linien, die
  // SSR-Route selbst kommt bei jedem Render direkt und synchron aus `data` —
  // dadurch automatisch korrekt bei SSR, erstem Client-Paint UND bei
  // Client-seitiger Navigation zu einer anderen Störung (kein manueller
  // Reset nötig, `data` ist dann einfach ein anderes Objekt).
  let extraLineRoutes = $state<{ line: string; route: typeof data.route }[]>([])
  let selectedLine = $state<string | null>(null)
  let loadingLine = $state<string | null>(null)

  const lineRoutes = $derived([
    ...extraLineRoutes,
    ...(data.ssrLine && !extraLineRoutes.some((r) => r.line === data.ssrLine)
      ? [{ line: data.ssrLine, route: data.route }]
      : []),
  ])

  // Dedupliziert und in derselben Reihenfolge wie +page.ts's lineNames (Set
  // über d.impacts) — nicht das rohe `lines` unten (Header-Badges), das bei
  // mehrfach genannter Linie in `impacts` Duplikate im Schalter erzeugen könnte.
  const allImpactedLines = $derived(data.ssrLine ? [data.ssrLine, ...data.otherLines] : [])

  // Eine manuelle Linienwahl (`selectLine`) gilt nur, solange sie zur
  // aktuell angezeigten Störung passt — sonst (z. B. nach Navigation zu
  // einer anderen Störung ohne diese Linie) automatisch zurück auf die
  // SSR-Linie, statt stumm gar kein Diagramm zu zeigen.
  const effectiveSelectedLine = $derived(
    selectedLine && allImpactedLines.includes(selectedLine) ? selectedLine : data.ssrLine,
  )

  async function selectLine(line: string) {
    selectedLine = line
    // Nur erfolgreiche Antworten cachen. `null` bedeutet einen transienten
    // Fehler (auch bei der SSR-Route) und muss bei erneutem Klick retrybar sein.
    if (lineRoutes.some((r) => r.line === line && r.route)) return
    loadingLine = line
    try {
      const fetchedRoute = await fetchMonitorLineRoute(line)
      extraLineRoutes = [...extraLineRoutes, { line, route: fetchedRoute }]
    } catch (e) {
      console.error('fetchMonitorLineRoute failed:', e)
    } finally {
      loadingLine = null
    }
  }

  const route = $derived(lineRoutes.find((r) => r.line === effectiveSelectedLine)?.route ?? null)
  const diagramLineColor = $derived(route ? resolveLineColor(route.line.name) : '')

  let selectedDirectionCode = $state<string | null>(null)
  // Reset bei Linienwechsel (SvelteKit/Svelte behält den Komponenten- und
  // damit den State beim Navigieren zwischen Störungsseiten nicht zwingend
  // frisch, gleiches Muster wie auf /linie/[slug]) — hängt bewusst nur an
  // `route`, nicht an `selectedDirectionCode` selbst (sonst Endlosschleife).
  $effect(() => {
    void route
    const opts = directionOptions(d.affected_stations, route)
    selectedDirectionCode = opts[0]?.code ?? null
  })

  const res = $derived(
    resolveIncidentRoute(d.affected_stations, route, { preferDirectionCode: selectedDirectionCode }),
  )
  const directionOpts = $derived(directionOptions(d.affected_stations, route))
  const showDirectionSwitcher = $derived(shouldOfferDirectionSwitcher(directionOpts))
  // LineDirectionSwitcher erwartet volle MonitorLineRouteDirection-Objekte,
  // braucht davon aber nur code/label (siehe dortige Komponente) — leere
  // `variants` erfüllen den Typ, ohne die schon berechneten Optionen erneut
  // gegen die Route abzugleichen.
  const switcherDirections = $derived(
    directionOpts.map((o) => ({ code: o.code, label: o.label, from: null, to: null, variants: [] })),
  )

  // Diagramm bekommt exakt EINE Richtung mit exakt EINER Variante — der
  // bereits gewählten (`res.rendering`). `res.rendering.stops` ist zur
  // Laufzeit unverändert das volle MonitorLineRouteStop-Array (inkl.
  // transfers/rbls/platform_labels) — incidentRoute.ts verengt nur den
  // STATISCHEN Typ auf die von ihm selbst benötigten Felder (RouteStopLike),
  // damit es ohne die größeren API-Typen testbar bleibt. Der Cast hier ist
  // deshalb sicher: `route` (Quelle von `res.rendering.stops`) stammt immer
  // aus `fetchMonitorLineRoute()`.
  const singleVariantDirection = $derived(
    res.rendering
      ? {
          code: res.rendering.directionCode,
          label: res.rendering.directionLabel,
          from: res.rendering.directionFrom,
          to: res.rendering.directionTo,
          variants: [
            {
              id: res.rendering.variantId,
              label: res.rendering.variantLabel,
              ambiguous: false,
              stops: res.rendering.stops as unknown as MonitorLineRouteStop[],
            },
          ],
        }
      : null,
  )
  const highlightIds = $derived(diagramHighlightIds(res))

  // Betroffener Bereich: `summary` ist die EINZIGE Zählstelle für die
  // Kopfzeile (Phase 3-Invariante) — `summary.total` darf nie von der Anzahl
  // der Diagramm-Marker abweichen, ohne dass `summary.partial` das auch
  // sichtbar macht.
  const summary = $derived(affectedSummary(d.affected_stations, res))
  // Zweigeteilt: „Betroffener Bereich · Störung" nennt alle
  // gemeldeten Haltestellen linienunabhängig, „… · Linie X" den Abschnitt auf der
  // im Schalter gewählten Linie (wie im Diagramm). Der zweite Block erscheint nur,
  // wenn er vom ersten abweichen kann: mehrere betroffene Linien oder Teilabdeckung.
  // Bei einer einzelnen, vollständig aufgelösten Linie bleibt es beim einen Block
  // (mit Streckenspanne, falls die Stops lückenlos zusammenhängen).
  const showLineArea = $derived(res.rendering != null && res.placed.length > 0 && (allImpactedLines.length > 1 || summary.partial))
  const feedStationNames = $derived([...new Set(d.location_scope === 'stations' ? d.affected_stations.map((s) => s.name) : [])])
  const areaNames = $derived(showLineArea ? feedStationNames : summary.orderedNames)
  const areaRange = $derived(showLineArea ? null : summary.rangeLabel)
  const AFFECTED_STATIONS_PREVIEW = 5
  let stationsExpanded = $state(false)
  const visibleStationNames = $derived(stationsExpanded ? areaNames : areaNames.slice(0, AFFECTED_STATIONS_PREVIEW))
  const hiddenStationCount = $derived(areaNames.length - AFFECTED_STATIONS_PREVIEW)
  const lineAreaText = $derived(summary.rangeLabel ?? res.placed.map((p) => p.name).join(', '))

  // Kontextkarte (Seitenspalte): nur die Route der gewählten Linie, betroffene
  // Kanten rot — Stops kommen direkt aus `res.rendering` (bereits geordnet,
  // mit Koordinaten und Umsteigelinien), es wird nichts nachgeladen und kein
  // Netz gezeichnet. Fenster wie im Liniendiagramm: der Fokusbereich um die
  // betroffenen Stops plus je 2 Stops Kontext.
  const MAP_CONTEXT_STOPS = 2
  const mapSegments = $derived.by((): MapSegment[] => {
    const r = res.rendering
    if (!r || res.placed.length === 0) return []
    const stops = sliceAroundRange(r.stops, r.focus.fromIndex, r.focus.toIndex, MAP_CONTEXT_STOPS).map((s) => ({
      id: s.station_id,
      name: s.name,
      lat: s.lat,
      lon: s.lon,
      transfers: (s as unknown as MonitorLineRouteStop).transfers,
    }))
    return [{ lineName: route?.line.name ?? '', color: diagramLineColor, stops, affectedIds: highlightIds }]
  })
  const mapSubtitle = $derived(
    route ? t('map.cardSubtitleDisruptionLine', { line: route.line.name }) : t('map.cardSubtitleDisruption'),
  )

  // Datum im Titel: Suchtreffer sehen dem blossen Titel sonst nicht an, wie alt
  // die Meldung ist — und viele Titel des Feeds lauten fast gleich.
  // `start_time` ist der Beginn der Stoerung, `first_seen_at` der Ersatz, wenn
  // der Feed keinen liefert.
  const titleDate = $derived(d.start_time ?? d.first_seen_at);
  // Bei einem Vorfall der Vorfalltitel im WL-Format („25, 26: Polizeieinsatz“)
  // und sein Beginn; alle Meldungsseiten verweisen kanonisch auf den Vorfall.
  const pageTitle = $derived(incident ? incident.full_title : d.title);
  const pageDate = $derived(incident ? incident.start_time : titleDate);
  const metaTitle = $derived(pageDate ? `${pageTitle} (${formatDate(pageDate)})` : pageTitle);
  const metaDesc = $derived(
    (lines.length > 0 ? `Linie: ${lines.join(', ')} | ` : '') + (d.description?.slice(0, 155) ?? '')
  )
  const canonical = $derived(canonicalUrl(cityHref(`/stoerung/${incident ? incident.id : d.id}`)));
  const noindex = false;
  // Share-Bild je Meldung (src/routes/og/stoerung), neu bei jeder Änderung.
  const ogImage = $derived(disruptionOgImage(d.id, d.last_changed_at));

  // NewsArticle (schema.org/Google News): jede Meldung ist ein zeitgestempelter
  // Verkehrsbericht des jeweiligen Betreibers – deshalb `author` = der
  // Betreiber (Wiener Linien/ÖBB), nicht öffi.at selbst (das ist der
  // `publisher`, der aggregiert/veröffentlicht, aber nicht der Urheber der
  // Meldung ist). `image` ist das je Meldung erzeugte Share-Bild (Titel,
  // Linien, Meldungstyp) — dieselbe verlässliche Quelle wie og:image, keine
  // generische Grafik (docs/GOOGLE_NEWS.md).
  const newsArticleJsonLd = $derived({
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: d.title.length > 110 ? `${d.title.slice(0, 109)}…` : d.title,
    description: metaDesc,
    articleBody: d.description,
    datePublished: d.first_seen_at,
    dateModified: d.last_changed_at,
    articleSection: d.category.title,
    image: [ogImage],
    ...(lines.length > 0 ? { keywords: lines.join(', ') } : {}),
    inLanguage: 'de-AT',
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    author: { '@type': 'Organization', name: d.operator.name },
    publisher: {
      '@type': 'Organization',
      name: 'öffi.at',
      logo: {
        '@type': 'ImageObject',
        url: canonicalUrl('/android-icon-512x512.png'),
        width: 512,
        height: 512,
      },
    },
  })

  // ── Kopfzeile ──────────────────────────────────────
  // `goBack()`/`history.back()` entfernt: dessen Ziel hing vom Browser-
  // Verlauf ab und war auf einer geteilten/indexierten Seite nicht
  // vorhersagbar — ersetzt durch eine echte Breadcrumb-Zeile (Markup unten),
  // die kein JavaScript braucht. Meldungs-ID-Kopierfunktion und Teilen-Logik
  // sitzen jetzt selbstenthalten in IncidentMeta.svelte/IncidentActions.svelte.

  // Frühere "Aktiv – noch N Tage"-Anzeige (daysRemaining) entfernt (Redesign):
  // Math.ceil() auf der rohen Millisekundendifferenz rundete jede Restdauer
  // unter 24 Stunden auf "noch 1 Tag" auf (belegter Fall: 22:39–23:46 selber
  // Tag zeigte trotzdem "noch 1 Tag") und prüfte auch nicht, ob die Meldung
  // überhaupt schon begonnen hat (kein Abgleich mit start_time/"geplant").
  // Hier haben Vorrang: absolute Zeitpunkte
  // und verbietet eine neu berechnete relative Dauer ohne eindeutige,
  // getestete Logik — die Zeitraum-Box unten zeigt deshalb nur noch Von/Bis.

</script>

{#if !embedded}
<MetaTags
  title={cityPageTitle(metaTitle, 'disruption')}
  description={metaDesc}
  {canonical}
  {noindex}
  type="article"
  publishedTime={d.first_seen_at}
  modifiedTime={d.last_changed_at}
  section={d.category.title}
  image={ogImage}
  imageAlt={metaTitle}
/>
{/if}

<svelte:head>
  <!--
    JSON.stringify output can contain "</script>" if a title/description
    from the upstream WL/ÖBB feed happens to include that literal substring
    – escaping the slash (a standard JSON-in-<script> mitigation) prevents
    it from prematurely closing this tag, regardless of feed content.
  -->
  {#if !embedded}{@html `<script type="application/ld+json">${JSON.stringify(newsArticleJsonLd).replace(/</g, '\\u003c')}</script>`}{/if}
</svelte:head>

<!-- ── Breadcrumb: ersetzt die vorherige
     history.back()-Navigation, deren Ziel vom Browser-Verlauf abhing und
     auf einer geteilten/indexierten Seite nicht vorhersagbar war. Ein
     echter Link statt eines Buttons — braucht kein JavaScript, funktioniert
     auch ohne Hydration. ── -->
{#if !embedded}
<nav aria-label={t('disruption.breadcrumbLabel')} class="pb-1 text-sm text-muted-foreground flex items-center gap-1.5 flex-wrap min-w-0">
  <a
    href={cityHref('/')}
    class="inline-flex items-center min-h-11 hover:text-foreground hover:underline rounded
           focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
  >{t('disruption.breadcrumbRoot')}</a>
  <span aria-hidden="true">›</span>
  <span class="text-foreground truncate" lang={crumbCategory.lang}>{crumbCategory.text}</span>
</nav>
{/if}

<EditorialNoticeBanner {notices} />

<!-- ── Hinweis auf veraltete Meldungen (haeufigster Einstieg: Suchmaschine) ── -->
{#if showStale}
  <Alert.Root class="mb-3">
    <TriangleAlert class="size-4" aria-hidden="true" />
    <Alert.Title>{t('disruption.staleTitle')}</Alert.Title>
    <Alert.Description>
      {t('disruption.staleBody')}
      {#if data.alternative}
        <a href={cityHref(`/stoerung/${data.alternative.id}`)} class="text-link">{t('disruption.staleAlternative')}</a>
      {:else}
        <a href={cityHref('/')} class="text-link">{t('disruption.staleFallback')}</a>
      {/if}
    </Alert.Description>
  </Alert.Root>
{/if}

<!-- ── Zweispaltiges Layout: feste 22rem-Seitenspalte
     statt eines fluiden 1/3-Anteils (lg:grid-cols-3 vorher) — verhindert,
     dass die Aktionen-Spalte auf sehr breiten Screens unnötig breit wird.
     Hauptinhalt fließt jetzt ohne eigenen Karten-Rahmen (vorher
     "rounded-xl border p-5 sm:p-5" um den gesamten Inhalt) — nur die
     Seitenspalte ist als `panel` gefasst (IncidentActions/IncidentMeta). ── -->
<div class="grid grid-cols-1 gap-5 items-start {embedded ? '' : 'lg:grid-cols-[minmax(0,1fr)_22rem]'}">

  <div class="space-y-5 min-w-0">

    <IncidentHeader {d} {view} level={embedded ? 2 : 1} lines={headerLines} {linesWithoutPage} incidentTitle={incident && (view.lang === 'de') ? incident.title : null} status={incident ? (incidentActive ? 'active' : 'ended') : undefined} />

    <TranslationNotice {d} {view} {canonical} {showOriginal} ontoggle={toggleOriginal} />

    <!-- Die Meldung als Card (shadcn-Stil): aktueller Text, Von/Bis und als
         Fußzeile die Quelle (Marker). -->
    <div class="panel-flush p-5 sm:p-5 space-y-5" data-testid="disruption-card">
      <!-- Vorfall: alle laufenden Meldungen mit Linien und Text direkt hier,
           beendete eingeklappt darunter — kein Klick auf andere Seiten nötig. -->
      {#if incident}
        <IncidentBody {incident} />
      {:else}
        <DisruptionBody {d} {view} />
      {/if}

      <!-- Zeitraum — Teil der Hauptkarte (Redesign V2), nicht mehr eine lose
           Karte in der Seitenspalte. Entfällt bei Aufzügen: dort sind
           start/end der Wartungstermin, nicht der Ausfallzeitraum, und werden
           schon entsprechend beschriftet in ElevatorBody angezeigt. -->
      {#if d.kind !== 'elevator'}
        {@const startTime = incident ? incident.start_time : d.start_time}
        {@const endTime = incident ? incidentEnd(incident) : effectiveEnd(d)}
        <div class="rounded-lg bg-surface-inset p-3 space-y-2">
          <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('disruption.timeframe')}</p>
          {#if !startTime && !endTime}
            <p class="text-sm font-medium text-muted-foreground">{t('datetime.durationUnknown')}</p>
          {:else}
            <!-- Absolute Von/Bis-Werte sind die einzige Zeitangabe hier (siehe
                 Kommentar bei der entfernten daysRemaining-Berechnung oben) —
                 entsprechend prominent statt derselben kleinen Schrift wie die
                 Beschriftung darüber. -->
            <div class="grid grid-cols-2 gap-2">
              <div>
                <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">{t('datetime.from')}</p>
                <p class="text-sm font-semibold">{formatDateTime(startTime)}</p>
              </div>
              <div>
                <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">{t('datetime.to')}</p>
                <p class="text-sm font-semibold">{endTime ? formatDateTime(endTime) : t('datetime.durationUnknown')}</p>
              </div>
            </div>
          {/if}
        </div>
      {/if}

      <div class="border-t border-border pt-3 space-y-2">
        <SourceNotice {d} />
      </div>
    </div>

    <!-- Haltestellenhinweis: oben die Kurzinfo des Anzeigers, direkt
         darunter die Details der Meldung, zu der er gehört. -->
    {#if data.stopNoticeParent}
      <StopNoticeParentDetails parent={data.stopNoticeParent} />
    {/if}

    <!-- ── Betroffener Bereich: EIN Block (bei Mehrlinien-Störungen oder
         Teilabdeckung zusätzlich der Block „Linie X", siehe `showLineArea`)
         statt getrennter "Linien"/
         "Stationen"-Abschnitte (die Linien stehen
         bereits oben im Header, eine zweite, identische Badge-Reihe war
         reine Duplikation). Karten-Button wurde hierher verschoben nach
         "Liniendiagramm" (UX-Korrektur, Reihenfolge: Betroffener Bereich →
         Liniendiagramm → Karte → Zeitraum). Alle Zahlen/Namen kommen aus
         `summary` (incidentRoute.ts) — der EINZIGEN Zählstelle. ── -->
    {#if summary.total > 0 || providerNamedStation}
      <div class="space-y-3">
        <div>
          <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
            {showLineArea ? t('disruption.affectedAreaDisruption') : t('disruption.affectedArea')}
          </p>
          {#if summary.total === 1}
            <p class="text-sm">{areaNames[0] ?? ''}</p>
            <p class="text-xs text-muted-foreground mt-0.5">{t('disruption.affectedStationsOne')}</p>
          {:else if summary.total > 1}
            <!-- areaRange nur bei lückenlos zusammenhängenden Stops gesetzt
                 (incidentRoute.ts, Index-Nachbarschaft) — dann ersetzt die
                 Spanne die Komma-Liste, da sie bereits "alles dazwischen"
                 impliziert; sonst unverändert Komma-Liste + Klick-zum-Erweitern. -->
            <p class="text-sm">{areaRange ?? visibleStationNames.join(', ')}</p>
            <p class="text-xs text-muted-foreground mt-0.5">
              {t('disruption.affectedStationsCount', { count: summary.total })}
            </p>
          {:else if providerNamedStation}
            <p class="text-sm text-muted-foreground">
              {t('disruption.affectedStationProviderNamed', { station: providerNamedStation })}
            </p>
          {/if}

          {#if !areaRange && !stationsExpanded && hiddenStationCount > 0}
            <button
              type="button"
              onclick={() => (stationsExpanded = true)}
              class="text-xs text-link hover:underline rounded mt-2
                     focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {t('disruption.affectedStationsShowAll', { count: hiddenStationCount })}
            </button>
          {/if}
        </div>

        <!-- Abschnitt der gewählten Linie (Diagramm/Karte). Pflicht-Hinweis bei
             Teilabdeckung (nie weglassen — Phase 3-Invariante: die Kopfzeile darf
             mehr zählen als das Diagramm zeigt, aber nur zusammen mit diesem
             sichtbaren Hinweis). -->
        {#if showLineArea}
          <div>
            <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
              {t('disruption.affectedAreaLine', { line: route?.line.name ?? '' })}
            </p>
            <p class="text-sm">{lineAreaText}</p>
            {#if summary.partial}
              <p class="text-xs text-muted-foreground mt-1">
                {t('disruption.affectedStationsPartial', { resolved: summary.resolved, total: summary.total })}
              </p>
              {#if summary.notOnRouteNames.length > 0}
                <p class="text-xs text-muted-foreground/80 mt-0.5">
                  {t('disruption.affectedStationsNotOnRoute', { stations: summary.notOnRouteNames.join(', ') })}
                </p>
              {/if}
            {/if}
          </div>
        {/if}
      </div>
    {/if}

    <!-- ── Linienschalter: nur bei Multi-Line-Störungen (Phase 3/4,
         "beste Linie SSR, Rest on demand"). Eine weitere Linie wählen lädt
         ihre Route bei Bedarf nach (`selectLine`), ohne die SSR-Antwort
         dieser Seite zu verzögern. ── -->
    {#if allImpactedLines.length > 1}
      <LineSwitcher
        lines={allImpactedLines}
        selected={effectiveSelectedLine}
        loading={loadingLine}
        onselect={selectLine}
      />
    {/if}

    <!-- ── Liniendiagramm (UX-Korrektur): Kernelement, standardmäßig
         sichtbar, wichtiger als die Karte. Nur wenn `res.rendering` eine
         Richtung/Variante auflösen konnte — sonst kein Diagramm (nie eine
         Grundlage erfinden), aber Text/Zahl oben bleiben trotzdem
         vollständig (siehe `summary`). ── -->
    {#if singleVariantDirection}
      <div>
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {t('disruption.routeDiagram')}
          </p>
          {#if showDirectionSwitcher}
            <LineDirectionSwitcher
              directions={switcherDirections}
              selectedCode={singleVariantDirection.code}
              onselect={(code) => (selectedDirectionCode = code)}
            />
          {/if}
        </div>

        <!-- focusStationIds fehlte hier bisher —
             `singleVariantDirection` trägt bereits die VOLLE, unangetastete
             Variante (res.rendering.stops, siehe Phase 3 incidentRoute.ts),
             ohne focusStationIds hätte das Diagramm also die komplette
             Linie gerendert statt nur den Ausschnitt um die betroffenen
             Stationen — bei einer langen Buslinie genau das "keine 40
             Stationen in Miniatur"-Problem, das der Auftrag ausdrücklich
             verbietet. showTransfers=false: Umsteigebadges sind hier
             Rauschen gegenüber der Kernfrage "wo/wie betrifft mich das". -->
        <!-- CSS statt JS-Breitenabfrage: kein DOM-Wechsel bei der Hydration. -->
        <div class="{embedded ? '' : 'lg:hidden'}">
          <LineRouteDiagram
            variant={singleVariantDirection.variants[0]}
            lineColor={diagramLineColor}
            affectedStationIds={highlightIds}
            focusStationIds={highlightIds}
            showTransfers={false}
            mode="mobile"
          />
        </div>
        {#if !embedded}
        <div class="hidden lg:block rounded-xl border border-border p-5">
          <LineRouteDiagram
            variant={singleVariantDirection.variants[0]}
            lineColor={diagramLineColor}
            affectedStationIds={highlightIds}
            focusStationIds={highlightIds}
            showTransfers={false}
            slotWidth={100}
            mode="desktop"
          />
        </div>
        {/if}
      </div>
    {/if}

    <div class="flex items-center text-xs text-muted-foreground">
      <a href={`/hilfe/problem-melden?meldung=${encodeURIComponent(d.id)}`} class="ml-auto inline-flex items-center min-h-11 text-link hover:underline">{t('disruption.reportProblem')}</a>
    </div>

  </div>

  <!-- ── Seitenspalte: Aktionen + Informationen.
       `lg:sticky lg:top-4`: bleibt beim Scrollen des (potenziell langen)
       Hauptinhalts sichtbar. Der Header ist bewusst NICHT sticky (Phase 1),
       darum kollidiert `top-4` mit nichts. ── -->
  <div class="space-y-5 {embedded ? '' : 'lg:sticky lg:top-4'}">
    <IncidentActions {d} {canonical} shareTitle={view.title} />
    {#if mapSegments.length > 0}
      <ContextMapCard subtitle={mapSubtitle} segments={mapSegments} />
    {/if}
    <IncidentMeta {d} lines={headerLines} {linesWithoutPage} incidentTimes={incident ? { start: incident.start_time, end: incidentEnd(incident) } : null} />
  </div>

</div>

<!-- ── Verlauf als vertikale Timeline, darunter die zugehörigen Meldungen
     (oeffi-api ADR-0040) als eingeklapptes Accordion — beide unter dem zweispaltigen Grid, so
     breit wie die Hauptspalte. ── -->
<div class="mt-5 space-y-5 {embedded ? '' : 'lg:max-w-[calc(100%-23rem)]'}">
  <!-- Bei einem Vorfall stehen die Texte aller Meldungen schon oben; der
       Verlauf nur dieser einen Meldung wäre dort irreführend. -->
  {#if !incident}
    <DisruptionHistory {d} {view} />
  {/if}
  <RelatedDisruptionsCard related={d.related} />
</div>
