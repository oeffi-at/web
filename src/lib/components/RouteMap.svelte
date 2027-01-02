<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  RouteMap.svelte — Kontextkarte für Störungsdetail, Abfahrtsmonitor und
  Linienseite. Ersetzt die frühere DisruptionMap.svelte (Netz-GeoJSON,
  Filter, Auswahl, Abfahrten-Popover): Diese Karte zeichnet nur die Route
  der übergebenen Segmente — geordnete Stops, entlang von Gleis oder Straße
  verbunden (#lib/linePath) —, betroffene Kanten rot, Haltestellen mit Namen, Umsteige-Badges darunter.
  Das restliche Netz bleibt bewusst unsichtbar. Stationen sind klickbar
  (Popover mit Linien und „Abfahrten anzeigen"); bewusst kein Netz-Layer.

  Bei Überlagerung (Monitor: viele kreuzende Linien) werden Linien und
  Stops nach Zoomstufe zugeschaltet (`ZOOM_TIERS`): erst U-Bahn/Bahn, dann
  Tram, dann Bus. Die Karte bleibt per `maxBounds` im Bereich mit Kartenmaterial.

  Basemap, Worker, Glyphs/Sprites: siehe #lib/mapStyle und docs/BASEMAP.md.
  Wird von ContextMapCard.svelte erst beim ersten Aufklappen per dynamischem
  Import geladen (MapLibre-Chunk bleibt aus dem Seiten-Bundle heraus).
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import { onMount, onDestroy } from 'svelte'
  import type { Map as MlMap, Marker, Popup, ExpressionSpecification, FilterSpecification, SymbolLayerSpecification, GeoJSONSource, LayerSpecification, SourceSpecification } from 'maplibre-gl'
  import { t } from '#lib/i18n/index.js'
  import { lineColor, lineTextColor } from '#lib/lineColor.js'
  import { classifyMonitorLineName, isNightLine } from '#lib/lineModes.js'
  import { sortLinesByType } from '#lib/lineOrder.js'
  import { stationPath } from '#lib/stationPath.js'
  import { supportsWebGL2 } from '#lib/webglSupport.js'
  import { CITIES, type CityMap } from '#lib/site/cities.js'
  import { currentCity } from '#lib/site/current.js'
  import {
    absoluteAssetUrl,
    buildStyle,
    isDarkMode,
    prefersReducedMotion,
    MAPLIBRE_WORKER_PATH,
  } from '#lib/mapStyle.js'
  import {
    buildRouteMapGeoJson,
    DETAIL_ZOOM,
    indexStops,
    ZOOM_TIERS,
    type MapSegment,
    type MapStop,
    type RouteMapGeoJson,
  } from '#lib/routeMapData.js'

  interface Props {
    segments: readonly MapSegment[]
    /** Aktuelle Station (Abfahrtsmonitor) — größer und hervorgehoben. */
    focusStationId?: number | null
    /** WebGL2 fehlt oder die Map-Initialisierung wirft — die Karte zeigt dann selbst nichts, der Aufrufer einen Fehlerzustand. */
    onInitError?: (reason: 'webgl' | 'init') => void
    /**
     * Button „Abfahrten anzeigen" im Stations-Popover. Ohne Callback wird daraus ein
     * Link auf die kanonische Haltestellenseite; am Monitor selbst wechselt er die Station.
     */
    onStationSelect?: (stop: MapStop) => void
  }

  let { segments, focusStationId = null, onInitError, onStationSelect }: Props = $props()

  /** Grundkarte und Startausschnitt der Stadt, in der die Karte steht. */
  const cityMap: CityMap = CITIES[currentCity()].map

  const RED = '#ef4444'
  const MAX_BADGES = 3
  /** Unterhalb blenden sich Namens-Badges aus (Überlagerung); Fokus-Station bleibt immer beschriftet. */
  const BADGE_MIN_ZOOM = 13
  /** Blasse Nachbarhaltestellen tragen erst ab hier Namen (Kollisionen). */
  const FADED_LABEL_MIN_ZOOM = 14
  const HIT_RADIUS = 14
  /** Abstand der Badges vom Punkt: unter dem Namen (12px-Text, ein bis zwei Zeilen). */
  const BADGE_OFFSET = 34
  /** Nah herangezoomt steht bei großen Stationen noch eine Zeile mit Linien dazwischen. */
  const BADGE_OFFSET_LINES = 52
  /** Startzoom, wenn eine Fokus-Station (Abfahrtsmonitor) gesetzt ist. */
  const FOCUS_ZOOM = 13
  const STOP_TIERS = [...ZOOM_TIERS, DETAIL_ZOOM]
  const CIRCLE_LAYERS = STOP_TIERS.map((tier) => `route-stops-circle-${tier}`)

  let container: HTMLDivElement
  let map: MlMap | null = null
  let maplibregl: typeof import('maplibre-gl') | null = null
  let basemaps: typeof import('@protomaps/basemaps') | null = null
  let mapReady = $state(false)
  let themeObserver: MutationObserver | null = null
  let markers: { marker: Marker; el: HTMLElement; alwaysVisible: boolean; belowLines?: boolean }[] = []
  let popup: Popup | null = null
  let resizeObserver: ResizeObserver | null = null
  const reducedMotion = prefersReducedMotion()

  /** Haltestellen, auf die die Karte zuletzt eingepasst wurde. */
  let fittedTo: string | null = null

  const sortLines = (names: readonly string[]) => sortLinesByType(names, classifyMonitorLineName, isNightLine)
  const geo = $derived(buildRouteMapGeoJson(segments, focusStationId, sortLines))
  const stopIndex = $derived(indexStops(segments))

  function ownStyle(data: RouteMapGeoJson): { sources: Record<string, SourceSpecification>; layers: LayerSpecification[] } {
    const dark = isDarkMode()
    const mutedColor = dark ? '#64748b' : '#94a3b8'
    const tierFilter = (tier: number): FilterSpecification => ['==', ['get', 'tier'], tier]
    // Alle Linien unter allen Stops: erst je Stufe Casing + Linie, dann rot, dann die Kreise.
    const lineLayers: LayerSpecification[] = ZOOM_TIERS.flatMap((tier): LayerSpecification[] => [
      {
        id: `route-line-casing-${tier}`,
        type: 'line',
        source: 'route-lines',
        minzoom: tier,
        filter: tierFilter(tier),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': dark ? '#0f1115' : '#ffffff',
          'line-width': ['case', ['get', 'faded'], 5, 7],
          'line-opacity': ['case', ['get', 'faded'], 0.3, 0.85],
        },
      },
      {
        id: `route-line-${tier}`,
        type: 'line',
        source: 'route-lines',
        minzoom: tier,
        filter: tierFilter(tier),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          // Abgeschwächte (kreuzende) Linien behalten ihre Linienfarbe, nur blasser und dünner.
          'line-color': ['get', 'color'],
          'line-width': ['case', ['get', 'faded'], 3, 4],
          'line-opacity': ['case', ['get', 'faded'], 0.4, 1],
        },
      },
    ])
    // Wichtige Haltestellen zuletzt, die Fokus-Station über allen.
    const circleLayers: LayerSpecification[] = [...STOP_TIERS].reverse().map(
      (tier): LayerSpecification => ({
        id: `route-stops-circle-${tier}`,
        type: 'circle',
        source: 'route-stops',
        minzoom: tier,
        filter: tierFilter(tier),
        layout: { 'circle-sort-key': ['case', ['get', 'focus'], 1, 0] },
        paint: {
          'circle-radius': ['case', ['get', 'focus'], 8, ['get', 'affected'], 6, ['get', 'faded'], 3.5, 5],
          'circle-color': ['case', ['get', 'focus'], dark ? '#1c1f26' : '#ffffff', ['get', 'affected'], dark ? '#1c1f26' : '#ffffff', dark ? '#e5e7eb' : '#ffffff'],
          'circle-stroke-width': ['case', ['get', 'focus'], 4, ['get', 'faded'], 2, 3],
          'circle-stroke-color': ['case', ['get', 'affected'], RED, ['get', 'focus'], dark ? '#f8fafc' : '#0f172a', ['get', 'faded'], mutedColor, dark ? '#94a3b8' : '#475569'],
          'circle-opacity': ['case', ['get', 'focus'], 1, ['get', 'affected'], 1, ['get', 'faded'], 0.7, 1],
          'circle-stroke-opacity': ['case', ['get', 'focus'], 1, ['get', 'affected'], 1, ['get', 'faded'], 0.7, 1],
        },
      }),
    )
    // Hat die Station mehrere Punkte, steht unter dem Namen, welche Linien hier halten.
    const nameAndLines: ExpressionSpecification = ['concat', ['get', 'name'], '\n', ['get', 'lines']]
    const labelLayout: SymbolLayerSpecification['layout'] = {
      'text-field': ['step', ['zoom'], ['get', 'name'], DETAIL_ZOOM, ['case', ['has', 'lines'], nameAndLines, ['get', 'name']]],
      'text-font': ['Noto Sans Medium'],
      'text-size': 12,
      'text-anchor': 'top',
      'text-offset': [0, 0.9],
      'text-max-width': 8,
      'text-optional': true,
    }
    const labelPaint: SymbolLayerSpecification['paint'] = {
      'text-color': dark ? '#f1f5f9' : '#0f172a',
      'text-halo-color': dark ? '#1c1f26' : '#ffffff',
      'text-halo-width': 1.5,
    }
    return {
      sources: {
        'route-lines': { type: 'geojson', data: data.lines },
        'route-affected': { type: 'geojson', data: data.affectedLines },
        'route-stops': { type: 'geojson', data: data.stops },
      },
      layers: [
        ...lineLayers,
        {
          id: 'route-affected-line',
          type: 'line',
          source: 'route-affected',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': RED, 'line-width': 6 },
        },
        ...circleLayers,
        // Bei Platzmangel gewinnt die zuletzt genannte Beschriftung: Fokus und Strecke zuerst.
        {
          // Weitere Punkte einer großen Station. Sie liegen oft dicht beisammen,
          // deshalb weicht die Beschriftung auf eine freie Seite aus.
          id: 'route-stops-label-extra',
          type: 'symbol',
          source: 'route-stops',
          minzoom: DETAIL_ZOOM,
          filter: ['==', ['get', 'extra'], true],
          layout: {
            'text-field': nameAndLines,
            'text-font': ['Noto Sans Medium'],
            'text-size': 12,
            'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
            'text-radial-offset': 0.9,
            'text-justify': 'auto',
            'text-max-width': 8,
          },
          paint: labelPaint,
        },
        {
          // Blasse Nachbarhaltestellen kreuzender Linien: Namen erst weit hineingezoomt.
          id: 'route-stops-label-faded',
          type: 'symbol',
          source: 'route-stops',
          minzoom: FADED_LABEL_MIN_ZOOM,
          filter: ['all', ['==', ['get', 'faded'], true], ['!=', ['get', 'labelled'], true], ['!=', ['get', 'extra'], true]],
          layout: labelLayout,
          paint: { ...labelPaint, 'text-opacity': 0.8 },
        },
        {
          id: 'route-stops-label',
          type: 'symbol',
          source: 'route-stops',
          filter: ['==', ['get', 'labelled'], true],
          layout: labelLayout,
          paint: labelPaint,
        },
      ],
    }
  }

  // ── HTML-Marker: Warndreieck über betroffenen Stops, Linien-Badges darunter ──
  function clearMarkers() {
    for (const m of markers) m.marker.remove()
    markers = []
  }

  function warningElement(): HTMLElement {
    const el = document.createElement('div')
    el.style.width = '22px'
    el.style.height = '22px'
    el.style.pointerEvents = 'none'
    const ns = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(ns, 'svg')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('width', '22')
    svg.setAttribute('height', '22')
    svg.setAttribute('fill', 'none')
    svg.setAttribute('stroke', RED)
    svg.setAttribute('stroke-width', '2')
    svg.setAttribute('stroke-linecap', 'round')
    svg.setAttribute('stroke-linejoin', 'round')
    svg.setAttribute('aria-hidden', 'true')
    // Lucide "triangle-alert"
    for (const d of ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', 'M12 9v4', 'M12 17h.01']) {
      const path = document.createElementNS(ns, 'path')
      path.setAttribute('d', d)
      svg.appendChild(path)
    }
    el.appendChild(svg)
    return el
  }

  function styleBadge(el: HTMLElement, color: string) {
    el.style.display = 'inline-flex'
    el.style.alignItems = 'center'
    el.style.justifyContent = 'center'
    el.style.height = '22px'
    el.style.minWidth = '26px'
    el.style.padding = '0 6px'
    el.style.borderRadius = '3px'
    el.style.background = color
    el.style.color = lineTextColor(el.textContent ?? '')
    el.style.font = '700 12px/1 system-ui, sans-serif'
  }

  function badgeElement(text: string, color: string): HTMLElement {
    const el = document.createElement('span')
    el.textContent = text
    styleBadge(el, color)
    return el
  }

  /** Linien-Badges in Typ-Reihenfolge (Nacht zuletzt), max. 3 + klickbares „+N", das alle zeigt. */
  function badgesElement(names: readonly string[], max = MAX_BADGES): HTMLElement {
    const sorted = sortLines(names)
    const el = document.createElement('div')
    el.style.display = 'flex'
    el.style.flexWrap = 'wrap'
    el.style.justifyContent = 'center'
    el.style.gap = '3px'
    el.style.maxWidth = '200px'
    el.style.pointerEvents = 'none'
    let expanded = false
    const render = () => {
      el.replaceChildren()
      const visible = expanded ? sorted : sorted.slice(0, max)
      for (const name of visible) el.appendChild(badgeElement(name, lineColor(name)))
      const hidden = sorted.length - visible.length
      if (hidden > 0) {
        const more = document.createElement('button')
        more.type = 'button'
        more.textContent = `+${hidden}`
        more.setAttribute('aria-label', t('line.transfersShowMore', { count: hidden }))
        styleBadge(more, '#64748b')
        more.style.border = 'none'
        more.style.cursor = 'pointer'
        more.style.pointerEvents = 'auto'
        more.addEventListener('click', (e) => {
          e.stopPropagation()
          expanded = true
          render()
        })
        el.appendChild(more)
      }
    }
    render()
    return el
  }

  function refreshMarkers() {
    if (!map || !maplibregl) return
    clearMarkers()
    for (const f of geo.stops.features) {
      const [lon, lat] = f.geometry.coordinates
      const id = f.properties?.id as number
      if (f.properties?.affected && !f.properties.extra) {
        const el = warningElement()
        markers.push({
          marker: new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -10] }).setLngLat([lon, lat]).addTo(map),
          el,
          alwaysVisible: true,
        })
      }
      const transfers = stopIndex.get(id)?.transfers
      if (transfers?.length && f.properties?.labelled && f.properties?.badges) {
        const el = badgesElement(transfers)
        markers.push({
          marker: new maplibregl.Marker({ element: el, anchor: 'top', offset: [0, BADGE_OFFSET] }).setLngLat([lon, lat]).addTo(map),
          el,
          alwaysVisible: f.properties?.focus === true,
          belowLines: f.properties?.lines !== undefined,
        })
      }
    }
    updateMarkerVisibility()
  }

  /** Badge-Marker an den Zoom anpassen: herausgezoomt ausblenden; Warnzeichen und Fokus-Station bleiben. */
  function updateMarkerVisibility() {
    if (!map) return
    const zoom = map.getZoom()
    for (const m of markers) {
      m.marker.getElement().style.display = m.alwaysVisible || zoom >= BADGE_MIN_ZOOM ? '' : 'none'
      if (m.belowLines) m.marker.setOffset([0, zoom >= DETAIL_ZOOM ? BADGE_OFFSET_LINES : BADGE_OFFSET])
    }
  }

  // ── Stations-Popover ──
  function closePopup() {
    popup?.remove()
    popup = null
  }

  function popupContent(stop: MapStop & { transfers: string[] }): HTMLElement {
    const el = document.createElement('div')
    el.style.display = 'flex'
    el.style.flexDirection = 'column'
    el.style.gap = '6px'
    const title = document.createElement('strong')
    title.textContent = stop.name
    title.style.fontSize = '14px'
    el.appendChild(title)
    if (stop.transfers.length > 0) {
      const badges = badgesElement(stop.transfers, 6)
      badges.style.justifyContent = 'flex-start'
      el.appendChild(badges)
    }
    if (stop.id !== focusStationId) {
      const style = (b: HTMLElement) => {
        b.style.alignSelf = 'flex-start'
        b.style.font = '600 13px/1.2 system-ui, sans-serif'
        b.style.color = '#2563eb'
        b.style.cursor = 'pointer'
        b.style.background = 'none'
        b.style.border = 'none'
        b.style.padding = '2px 0'
        b.style.minHeight = '44px'
        b.style.display = 'inline-flex'
        b.style.alignItems = 'center'
        b.style.textDecoration = 'underline'
      }
      if (onStationSelect) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = t('map.showDepartures')
        style(button)
        button.addEventListener('click', () => {
          closePopup()
          onStationSelect(stop)
        })
        el.appendChild(button)
      } else {
        const link = document.createElement('a')
        link.href = cityHref(stationPath(stop))
        link.textContent = t('map.showDepartures')
        style(link)
        el.appendChild(link)
      }
    }
    return el
  }

  function hitStop(point: { x: number; y: number }): { id: number; at: [number, number] } | null {
    if (!map) return null
    const layers = CIRCLE_LAYERS.filter((id) => map!.getLayer(id))
    if (layers.length === 0) return null
    const hits = map.queryRenderedFeatures(
      [
        [point.x - HIT_RADIUS, point.y - HIT_RADIUS],
        [point.x + HIT_RADIUS, point.y + HIT_RADIUS],
      ],
      { layers },
    )
    if (hits.length === 0) return null
    let best: { id: number; at: [number, number]; d: number } | null = null
    for (const h of hits) {
      const [lon, lat] = (h.geometry as GeoJSON.Point).coordinates
      const p = map.project([lon, lat])
      const d = (p.x - point.x) ** 2 + (p.y - point.y) ** 2
      if (!best || d < best.d) best = { id: h.properties?.id as number, at: [lon, lat], d }
    }
    return best
  }

  function openPopup({ id, at }: { id: number; at: [number, number] }) {
    const stop = stopIndex.get(id)
    if (!map || !maplibregl || !stop) return
    closePopup()
    popup = new maplibregl.Popup({ offset: 14, maxWidth: '260px', className: 'route-map-popup' })
      .setLngLat(at)
      .setDOMContent(popupContent(stop))
      .addTo(map)
  }

  /**
   * Kleinster Zoom, bei dem die Kartenfläche noch komplett vom Kartenmaterial
   * (`cityMap.bounds`) gedeckt ist — `minZoom` allein ließe in großen Containern
   * (Vollbild) graue Ränder außerhalb der Kacheln sichtbar werden.
   */
  function updateMinZoom() {
    if (!map || !maplibregl || !container.clientWidth || !container.clientHeight) return
    const [[west, south], [east, north]] = cityMap.bounds
    const sw = maplibregl.MercatorCoordinate.fromLngLat([west, south])
    const ne = maplibregl.MercatorCoordinate.fromLngLat([east, north])
    const coverX = Math.log2(container.clientWidth / (512 * Math.abs(ne.x - sw.x)))
    const coverY = Math.log2(container.clientHeight / (512 * Math.abs(sw.y - ne.y)))
    map.setMinZoom(Math.max(cityMap.minZoom, coverX, coverY) + 0.01)
  }

  function fit() {
    if (!map) return
    // Mit Fokus-Station (Monitor) auf die Station zoomen: die kreuzenden Linien
    // laufen vollständig weit hinaus, ein Einpassen aller Stops zeigte nur Regionalbahn-Linien.
    const focus = geo.stops.features.find((f) => f.properties?.focus)
    if (focus) {
      map.jumpTo({ center: focus.geometry.coordinates as [number, number], zoom: FOCUS_ZOOM })
      return
    }
    if (!geo.bounds) return
    map.fitBounds(geo.bounds, {
      padding: { top: 48, bottom: 88, left: 48, right: 48 },
      maxZoom: 16,
      animate: false,
    })
  }

  function applyData() {
    if (!map) return
    closePopup()
    ;(map.getSource('route-lines') as GeoJSONSource | undefined)?.setData(geo.lines)
    ;(map.getSource('route-affected') as GeoJSONSource | undefined)?.setData(geo.affectedLines)
    ;(map.getSource('route-stops') as GeoJSONSource | undefined)?.setData(geo.stops)
    refreshMarkers()
    // Kommen nur die Fahrwege dazu, bleibt der Ausschnitt, wie er ist.
    const stops = JSON.stringify([focusStationId, [...stopIndex.keys()]])
    if (stops !== fittedTo) fit()
    fittedTo = stops
  }

  onMount(async () => {
    // maplibre-gl v6 hat keinen Default-Export mehr — das Modul-Namespace-Objekt trägt Map/Marker/… selbst.
    maplibregl = await import('maplibre-gl')
    await import('maplibre-gl/dist/maplibre-gl.css')

    // MapLibre v6 rendert nur noch über WebGL2 und hat kein eigenes `supported()` mehr —
    // die Probe entspricht dem, was MapLibre intern selbst versucht.
    if (!supportsWebGL2()) {
      onInitError?.('webgl')
      return
    }

    const pmtiles = await import('pmtiles')
    basemaps = await import('@protomaps/basemaps')
    maplibregl.setWorkerUrl(absoluteAssetUrl(MAPLIBRE_WORKER_PATH))
    const protocol = new pmtiles.Protocol()
    maplibregl.addProtocol('pmtiles', protocol.tile)

    // Init kann trotz bestandener WebGL2-Probe scheitern (Kontextverlust, Browser-Sonderfälle).
    // Bewusst kein globaler `map.on('error')`-Trigger: MapLibre feuert ihn schon für
    // gutartige Fälle (z. B. fehlende PMTiles-Datei).
    try {
      map = new maplibregl.Map({
        container,
        style: buildStyle(basemaps, ownStyle(geo), cityMap),
        // Startausschnitt der Stadt, bis fit() greift.
        center: cityMap.center,
        zoom: cityMap.zoom,
        // Nur soweit herauszoomen/schwenken, wie Kartenmaterial vorhanden ist.
        maxBounds: cityMap.bounds,
        minZoom: cityMap.minZoom,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
      })
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
      // ODbL-Pflichthinweis kompakt ("i"), links unten weg von den Zoom-Buttons.
      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left')
    } catch (e) {
      console.error('MapLibre-Initialisierung fehlgeschlagen:', e)
      map = null
      onInitError?.('init')
      return
    }

    // Sources exist at style.load, before all basemap tiles have arrived.
    // The effect below applies the latest selection, including changes made
    // while the map was starting or its theme was being replaced.
    map.on('style.load', () => {
      mapReady = true
      updateMinZoom()
    })
    map.on('zoom', updateMarkerVisibility)
    map.on('click', (e) => {
      const hit = hitStop(e.point)
      if (hit) openPopup(hit)
      else closePopup()
    })
    map.on('mousemove', (e) => {
      if (map) map.getCanvas().style.cursor = hitStop(e.point) != null ? 'pointer' : ''
    })

    // Container ändert seine Größe (Vollbild, Fenster): Canvas nachziehen und neu einpassen.
    let resizeFrame = 0
    resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame)
      resizeFrame = requestAnimationFrame(() => {
        if (!map) return
        map.resize()
        updateMinZoom()
        if (mapReady) fit()
      })
    })
    resizeObserver.observe(container)

    // Light/Dark hat je eigene Basemap-Layer — Style komplett neu aufbauen (mit aktuellen Daten).
    themeObserver = new MutationObserver(() => {
      if (!map) return
      mapReady = false
      map.setStyle(buildStyle(basemaps, ownStyle(geo), cityMap))
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  })

  // Datenwechsel nach dem Laden (z. B. Richtungs-/Linienwechsel).
  $effect(() => {
    void geo
    if (!mapReady) return
    applyData()
  })

  onDestroy(() => {
    themeObserver?.disconnect()
    resizeObserver?.disconnect()
    closePopup()
    clearMarkers()
    map?.remove()
    map = null
  })
</script>

<div class="absolute inset-0">
  <!-- Innerer Container bewusst w-full h-full statt absolute: MapLibre stempelt ihm
       `maplibregl-map` (position: relative) auf, ein `absolute` würde überschrieben. -->
  <div bind:this={container} class="w-full h-full" role="application" aria-label={t('map.title')}></div>
</div>

<style>
  @media (prefers-reduced-motion: reduce) {
    :global(.maplibregl-marker) {
      transition: none !important;
    }
  }

  /* Stations-Popover: MapLibre-Default ist fix hell, ans Theme angeglichen. */
  :global(.route-map-popup .maplibregl-popup-content) {
    padding: 10px 12px;
    border-radius: 8px;
    font-family: system-ui, sans-serif;
  }
  :global(.dark .route-map-popup .maplibregl-popup-content) {
    background: #1c1f26;
    color: #f1f5f9;
  }
  :global(.dark .route-map-popup .maplibregl-popup-close-button) {
    color: #e5e7eb;
  }
  :global(.dark .route-map-popup.maplibregl-popup-anchor-top .maplibregl-popup-tip) {
    border-bottom-color: #1c1f26;
  }
  :global(.dark .route-map-popup.maplibregl-popup-anchor-bottom .maplibregl-popup-tip) {
    border-top-color: #1c1f26;
  }
  :global(.dark .route-map-popup.maplibregl-popup-anchor-left .maplibregl-popup-tip) {
    border-right-color: #1c1f26;
  }
  :global(.dark .route-map-popup.maplibregl-popup-anchor-right .maplibregl-popup-tip) {
    border-left-color: #1c1f26;
  }

  /* MapLibre stylt die kompakte AttributionControl fix hell (maplibre-gl.css) — ans Dark-Theme
     angeglichen. `.dark` als Vorfahren-Klasse, weil der Dark-Modus per Toggle (mode-watcher)
     gesetzt wird, nicht nur über die OS-Einstellung. */
  :global(.dark .maplibregl-ctrl-attrib.maplibregl-compact) {
    background-color: rgba(28, 31, 38, 0.9);
    color: #e5e7eb;
  }
  :global(.dark .maplibregl-ctrl-attrib a) {
    color: #93c5fd;
  }
  :global(.dark .maplibregl-ctrl-attrib-button) {
    /* Das "i"-Icon ist ein fix schwarzes Daten-URI-SVG — per Filter aufgehellt. */
    filter: invert(1);
  }
</style>
