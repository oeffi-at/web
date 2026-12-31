<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  /einbetten — Konfigurator für die einbettbaren Anzeigen unter /embed/.
  Reihenfolge wie die Entscheidung: was → Haltestelle → Optionen (Linien,
  Zeilen, Sprache, Farbschema) → Stil. Die Stile richten sich nach den
  gewählten Linien (lineRules.ts): U-Bahn- und Bim-Anzeiger zeigen nie
  gemischte Linientypen, dafür gibt es den kombinierten Stil. Die Vorschau
  übernimmt Änderungen erst nach einer kurzen Pause und nur gültige.
  Den URL-Vertrag beschreibt #lib/embed/options.ts. Der ganze Stand steht
  zusätzlich in der Adresse dieser Seite (#lib/embed/config.ts): teilbar,
  mit Vorlagen (`?preset=`) und Einstieg aus /widgets.
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { SITE } from '#lib/site/cities.js'
  import { onMount, untrack } from 'svelte'
  import Copy from '@lucide/svelte/icons/copy'
  import Check from '@lucide/svelte/icons/check'
  import CircleCheck from '@lucide/svelte/icons/circle-check'
  import CircleAlert from '@lucide/svelte/icons/circle-alert'
  import ExternalLink from '@lucide/svelte/icons/external-link'
  import Link2 from '@lucide/svelte/icons/link-2'
  import Sun from '@lucide/svelte/icons/sun'
  import Moon from '@lucide/svelte/icons/moon'
  import { mode } from 'mode-watcher'
  import { replaceState } from '$app/navigation'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import PageIntro from '#lib/components/PageIntro.svelte'
  import LinePicker from '#lib/components/embed/LinePicker.svelte'
  import { Button } from '#lib/components/ui/button/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import { fetchMonitorStation, fetchMonitorStations, type MonitorStation } from '#lib/api/monitor.js'
  import { fetchLines } from '#lib/api/disruptions.js'
  import { lineModeMap, classifyMonitorLineName, isNightLine } from '#lib/lineModes.js'
  import { sortLinesByType } from '#lib/lineOrder.js'
  import {
    DEFAULT_EMBED_OPTIONS,
    EMBED_SIZES,
    EMBED_STYLES,
    DISRUPTION_STYLES,
    MAX_EMBED_ROWS,
    embedPath,
    embedQuery,
    iframeSnippet,
    iframeOnlySnippet,
    type EmbedKind,
    type EmbedLang,
    type EmbedOptions,
    type EmbedStyle,
    type EmbedTheme,
    type EmbedHousing,
    type EmbedUbahnVariant,
    type EmbedSide,
    usesSegmentPrint,
    hasFixedTheme,
  } from '#lib/embed/options.js'
  import {
    EMBED_PRESET_IDS,
    builderQuery,
    parseBuilderConfig,
    presetConfig,
    type BuilderConfig,
    type EmbedCodeVariant,
    type EmbedPresetId,
  } from '#lib/embed/config.js'
  import { groupsOf, stylesFor, validateLines, STYLE_GROUP, type LineIssue } from '#lib/embed/lineRules.js'
  import { EMBED_HEIGHT_MESSAGE, EMBED_PREVIEW_PATH } from '#lib/embed/framing.js'
  import { t, tMeta } from '#lib/i18n/index.js'
  import type { Line } from '#lib/types/index.js'

  const STYLE_META: Record<EmbedStyle, { label: string; hint: string }> = {
    oeffi: { label: 'embed.builder.styleOeffi', hint: 'embed.builder.styleOeffiHint' },
    modern: { label: 'embed.builder.styleModern', hint: 'embed.builder.styleModernHint' },
    tram: { label: 'embed.builder.styleTram', hint: 'embed.builder.styleTramHint' },
    led: { label: 'embed.builder.styleLed', hint: 'embed.builder.styleLedHint' },
    segment: { label: 'embed.builder.styleSegment', hint: 'embed.builder.styleSegmentHint' },
    mix: { label: 'embed.builder.styleMix', hint: 'embed.builder.styleMixHint' },
    epaper: { label: 'embed.builder.styleEpaper', hint: 'embed.builder.styleEpaperHint' },
    bahnhof: { label: 'embed.builder.styleBahnhof', hint: 'embed.builder.styleBahnhofHint' },
    flughafen: { label: 'embed.builder.styleFlughafen', hint: 'embed.builder.styleFlughafenHint' },
  }

  const PRESET_META: Record<EmbedPresetId, { label: string; hint: string }> = {
    verein: { label: 'embed.builder.presetVerein', hint: 'embed.builder.presetVereinHint' },
    hotel: { label: 'embed.builder.presetHotel', hint: 'embed.builder.presetHotelHint' },
    artikel: { label: 'embed.builder.presetArtikel', hint: 'embed.builder.presetArtikelHint' },
    display: { label: 'embed.builder.presetDisplay', hint: 'embed.builder.presetDisplayHint' },
  }

  /** Vorschau übernimmt Änderungen erst nach dieser Pause (sonst lädt sie bei jedem Tastendruck neu). */
  const PREVIEW_DEBOUNCE_MS = 500
  const PREVIEW_WIDTHS = [
    { value: 360, label: 'embed.builder.previewNarrow' },
    { value: 600, label: 'embed.builder.previewMedium' },
    { value: null, label: 'embed.builder.previewFull' },
  ] as const

  let kind = $state<EmbedKind>('departures')
  let station = $state<{ id: number; name: string } | null>(null)
  let stationLines = $state<string[]>([])
  let allLines = $state<Line[]>([])
  let style = $state<EmbedStyle>('mix')
  let theme = $state<EmbedTheme>('auto')
  let housing = $state<EmbedHousing>(DEFAULT_EMBED_OPTIONS.housing)
  let ubahn = $state<EmbedUbahnVariant>(DEFAULT_EMBED_OPTIONS.ubahn)
  let side = $state<EmbedSide>(DEFAULT_EMBED_OPTIONS.side)
  let lang = $state<EmbedLang | null>(null)
  let lines = $state<string[]>([])
  let rowsInput = $state('')
  let alerts = $state(DEFAULT_EMBED_OPTIONS.alerts)
  let elevators = $state(DEFAULT_EMBED_OPTIONS.elevators)
  let code = $state<EmbedCodeVariant>('script')
  /** Haltestelle aus der Adresse, solange sie noch geladen wird (geht sonst beim Zurückschreiben verloren). */
  let pendingStationId = $state<number | null>(null)
  /** Erst nach dem Einlesen der Adresse zurückschreiben, sonst überschreibt der Startzustand sie. */
  let configReady = $state(false)
  let linkCopied = $state(false)
  let previewWidth = $state<number | null>(600)
  let previewHeight = $state<number | null>(null)
  /**
   * Hell/Dunkel nur für die Vorschau (simuliert das System der Besucher bei
   * Farbschema „Automatisch"). Folgt dem Seitenmodus aus dem Header, bis
   * jemand den Vorschau-Schalter selbst bedient.
   */
  let previewDarkChoice = $state<boolean | null>(null)
  const previewDark = $derived(
    theme === 'dark' ? true : theme === 'light' ? false : (previewDarkChoice ?? mode.current === 'dark'),
  )
  let origin = $state(SITE.origin)

  let query = $state('')
  let results = $state<MonitorStation[]>([])
  let searching = $state(false)
  let searchToken = 0
  let copied = $state(false)
  let previewFrame: HTMLIFrameElement | undefined = $state()

  // ── Linien: Klassifikation, Vorschläge, Prüfung ────────────────────────
  const modeByName = $derived(lineModeMap(allLines))
  const bucketOf = (line: string) => modeByName.get(line) ?? classifyMonitorLineName(line)
  const sortLines = (names: string[]) => sortLinesByType(names, bucketOf, isNightLine)

  const suggestions = $derived(
    sortLines(kind === 'departures' ? stationLines : allLines.filter((l) => l.operator.slug === 'wiener-linien').map((l) => l.name)),
  )
  const known = $derived(
    kind === 'departures'
      ? stationLines.length > 0 ? new Set(stationLines) : null
      : allLines.length > 0 ? new Set(allLines.map((l) => l.name)) : null,
  )

  /** Linien, nach denen sich die Stile richten: Auswahl, sonst alle der Haltestelle. */
  const groups = $derived(groupsOf(lines.length > 0 ? lines : kind === 'departures' ? stationLines : [], bucketOf))
  // Störungsanzeigen nur in öffi, Modern und E-Paper (DISRUPTION_STYLES).
  const availableStyles = $derived(stylesFor(groups, lines.length > 0, kind === 'disruptions' ? DISRUPTION_STYLES : EMBED_STYLES))

  // Passt der Stil nicht mehr zur Auswahl, den nächstliegenden wählen.
  $effect(() => {
    if (availableStyles.includes(style)) return
    style = (['mix', 'tram', 'led'] as const).find((s) => availableStyles.includes(s)) ?? 'oeffi'
  })

  const issues = $derived(validateLines(lines, { known, atStation: kind === 'departures', bucketOf }, style))
  const invalidLines = $derived(new Set(issues.map((i) => i.line)))

  function issueText(issue: LineIssue): string {
    switch (issue.code) {
      case 'unknown':
        return t('embed.builder.issueUnknown', { line: issue.line })
      case 'notAtStation':
        return t('embed.builder.issueNotAtStation', { line: issue.line, name: station?.name ?? '' })
      case 'needsUbahn':
        return t('embed.builder.issueNeedsUbahn', { line: issue.line })
      case 'needsSurface':
        return t('embed.builder.issueNeedsSurface', { line: issue.line })
    }
  }

  function styleUnavailableReason(s: EmbedStyle): string {
    if (kind === 'disruptions') return t('embed.builder.styleDeparturesOnly')
    if (s === 'mix') return t('embed.builder.styleNeedsMixed')
    return STYLE_GROUP[s] === 'ubahn' ? t('embed.builder.styleNeedsUbahn') : t('embed.builder.styleNeedsSurface')
  }

  // ── URL, Einbettcode, Vorschau ─────────────────────────────────────────
  /** Leer = Standard; sonst eine ganze Zahl 1–MAX_EMBED_ROWS — kein stilles Zurückfallen auf „auto". */
  const rowsValid = $derived.by(() => {
    const value = rowsInput.trim()
    if (value === '') return true
    return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= MAX_EMBED_ROWS
  })
  const options = $derived<EmbedOptions>({
    style,
    theme,
    lang,
    lines,
    rows: rowsValid && rowsInput.trim() !== '' ? Number(rowsInput.trim()) : null,
    alerts,
    elevators,
    housing,
    ubahn,
    side,
    height: code === 'iframe' ? 'fill' : 'auto',
  })
  const path = $derived(embedPath(kind, station?.id ?? null))
  const src = $derived(path && issues.length === 0 && rowsValid ? path + embedQuery(options, kind) : null)
  const iframeTitle = $derived(
    kind === 'departures'
      ? t('embed.builder.iframeTitleDepartures', { name: station?.name ?? '' })
      : t('embed.builder.iframeTitleDisruptions'),
  )
  const snippet = $derived(
    !src
      ? ''
      : code === 'iframe'
        ? iframeOnlySnippet(origin + src, iframeTitle, EMBED_SIZES[style].height)
        : iframeSnippet(origin + src, iframeTitle, EMBED_SIZES[style].height, origin + '/embed.js'),
  )

  // ── Stand in der Adresse (teilbar) ─────────────────────────────────────
  const config = $derived<BuilderConfig>({ kind, stationId: station?.id ?? pendingStationId, options, code })
  const configPath = $derived('/einbetten' + builderQuery(config))
  $effect(() => {
    if (!configReady) return
    const next = configPath
    if (untrack(() => window.location.pathname + window.location.search) !== next) replaceState(next, {})
  })

  function applyConfig(next: BuilderConfig) {
    kind = next.kind
    const o = next.options
    style = o.style
    theme = o.theme
    lang = o.lang
    lines = [...o.lines]
    rowsInput = o.rows === null ? '' : String(o.rows)
    alerts = o.alerts
    elevators = o.elevators
    housing = o.housing
    ubahn = o.ubahn
    side = o.side
    code = next.code
  }

  function applyPreset(id: EmbedPresetId) {
    applyConfig(presetConfig(id, station?.id ?? null))
  }

  /** Markiert eine Vorlage nur, solange der Stand ihr noch entspricht. */
  const activePreset = $derived(
    EMBED_PRESET_IDS.find((id) => builderQuery(presetConfig(id, config.stationId)) === builderQuery(config)) ?? null,
  )

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(origin + configPath)
      linkCopied = true
      setTimeout(() => (linkCopied = false), 2000)
    } catch {
      // Ohne Clipboard-Rechte steht der Link weiterhin in der Adresszeile.
    }
  }

  /**
   * Ohne gewählte Haltestelle zeigt die Vorschau Platzhalterdaten mit
   * „Haltestelle auswählen" (nicht einbettbar, kein Einbettcode).
   */
  const demoSrc = $derived(
    kind === 'departures' && station === null && issues.length === 0 && rowsValid
      ? EMBED_PREVIEW_PATH + embedQuery(options, kind)
      : null,
  )

  /** Vorschau-URL, entprellt: nur gültige Stände, erst nach einer kurzen Pause. */
  let previewSrc = $state<string | null>(null)
  $effect(() => {
    const base = src ?? demoSrc
    // Nur die Vorschau bekommt das simulierte Farbschema, der Einbettcode bleibt „auto".
    const next = base && theme === 'auto' ? `${base}${base.includes('?') ? '&' : '?'}theme=${previewDark ? 'dark' : 'light'}` : base
    // Ungültiger Stand: Vorschau leeren, damit sie nicht etwas anderes zeigt als der (leere) Code.
    if (next === null) {
      previewSrc = null
      previewHeight = null
      return
    }
    const timer = setTimeout(() => (previewSrc = next), untrack(() => previewSrc) === null ? 0 : PREVIEW_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  })

  async function search(q: string) {
    const token = ++searchToken
    if (q.trim().length < 2) {
      results = []
      searching = false
      return
    }
    searching = true
    try {
      const found = await fetchMonitorStations(q.trim())
      if (token === searchToken) results = found.slice(0, 8)
    } catch {
      if (token === searchToken) results = []
    } finally {
      if (token === searchToken) searching = false
    }
  }

  let searchTimer: ReturnType<typeof setTimeout> | null = null
  function onQueryInput() {
    if (searchTimer) clearTimeout(searchTimer)
    searchTimer = setTimeout(() => void search(query), 250)
  }

  async function loadStationLines(id: number) {
    try {
      const details = await fetchMonitorStation(id)
      if (station?.id !== id) return
      stationLines = details ? [...new Set(details.platforms.map((p) => p.line_name))] : []
    } catch {
      if (station?.id === id) stationLines = []
    }
  }

  function choose(s: { id: number; name: string }) {
    station = { id: s.id, name: s.name }
    stationLines = []
    query = ''
    results = []
    void loadStationLines(s.id)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet)
      copied = true
      setTimeout(() => (copied = false), 2000)
    } catch {
      // Ohne Clipboard-Rechte bleibt das Textfeld zum manuellen Kopieren.
    }
  }

  onMount(() => {
    origin = window.location.origin
    // Höhe der Vorschau wie auf der Gastseite (static/embed.js): nur von
    // der eigenen Origin und nur aus dem Vorschau-iframe.
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== previewFrame?.contentWindow) return
      const data = event.data as { type?: string; height?: number } | null
      if (data?.type === EMBED_HEIGHT_MESSAGE && typeof data.height === 'number' && data.height > 0) {
        previewHeight = Math.min(data.height, 3000)
      }
    }
    window.addEventListener('message', onMessage)

    void fetchLines()
      .then((result) => (allLines = result))
      .catch((e) => console.error('einbetten: fetchLines failed:', e))

    // Stand aus der Adresse (/einbetten?station=ID&style=…, ?preset=…) — Einstieg
    // von Haltestellenseiten, /widgets und geteilten Links. Erst im Browser
    // gelesen: die Seite ist vorgerendert, ohne Query-Parameter.
    const params = new URLSearchParams(window.location.search)
    const initial = parseBuilderConfig(params)
    applyConfig(initial)
    pendingStationId = initial.stationId
    configReady = true
    void (async () => {
      const wanted = initial.stationId
      try {
        if (wanted !== null) {
          const details = await fetchMonitorStation(wanted)
          if (details && station === null) choose(details.station)
        }
      } catch (e) {
        console.error('einbetten: station preset failed:', e)
      } finally {
        if (pendingStationId === wanted) pendingStationId = null
      }
    })()

    return () => window.removeEventListener('message', onMessage)
  })
</script>

<MetaTags
  title={tMeta('embed.builder.title')}
  description={tMeta('embed.builder.metaDescription')}
  canonical={canonicalUrl('/einbetten')}
/>

<div class="max-w-6xl mx-auto space-y-5 pb-6">
  <PageIntro heading={t('embed.builder.title')} />
  <p class="text-muted-foreground max-w-3xl">
    {t('embed.builder.intro')}
    <a href="/widgets" class="text-link underline">{t('embed.builder.galleryLink')}</a>
  </p>

  <fieldset class="panel space-y-2">
    <legend class="sr-only">{t('embed.builder.presets')}</legend>
    <p class="text-sm font-semibold" aria-hidden="true">{t('embed.builder.presets')}</p>
    <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      {#each EMBED_PRESET_IDS as id (id)}
        <button
          type="button"
          aria-pressed={activePreset === id}
          onclick={() => applyPreset(id)}
          data-preset={id}
          class="flex min-h-11 flex-col items-start gap-0.5 rounded-lg border px-3 py-2 text-left text-sm
                 aria-pressed:border-foreground aria-pressed:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span class="font-semibold">{t(PRESET_META[id].label)}</span>
          <span class="text-xs text-muted-foreground leading-snug">{t(PRESET_META[id].hint)}</span>
        </button>
      {/each}
    </div>
    <p class="text-xs text-muted-foreground">{t('embed.builder.presetsHint')}</p>
  </fieldset>

  <div class="grid gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
    <!-- ── Einstellungen ── -->
    <div class="space-y-4">
      <fieldset class="panel space-y-2">
        <legend class="sr-only">{t('embed.builder.what')}</legend>
        <p class="text-sm font-semibold" aria-hidden="true">{t('embed.builder.what')}</p>
        <div class="grid grid-cols-2 gap-2">
          {#each [['departures', 'embed.builder.kindDepartures'], ['disruptions', 'embed.builder.kindDisruptions']] as const as [value, label] (value)}
            <label
              class="flex min-h-11 cursor-pointer items-center rounded-lg border px-3 py-2 text-sm font-medium
                     has-[:checked]:border-foreground has-[:checked]:bg-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring"
            >
              <input
                type="radio"
                name="kind"
                {value}
                checked={kind === value}
                onchange={() => {
                  kind = value
                  lines = []
                }}
                class="sr-only"
              />
              {t(label)}
            </label>
          {/each}
        </div>

        {#if kind === 'departures'}
          <div class="pt-2 space-y-2">
            <label for="embed-station" class="text-sm font-semibold">{t('embed.builder.station')}</label>
            {#if station}
              <p class="text-sm"><span class="font-semibold">{station.name}</span></p>
            {/if}
            <Input
              id="embed-station"
              type="search"
              autocomplete="off"
              placeholder={t('monitor.searchPlaceholder')}
              bind:value={query}
              oninput={onQueryInput}
            />
            {#if searching}
              <p class="text-xs text-muted-foreground">{t('monitor.searching')}</p>
            {:else if query.trim().length >= 2 && results.length === 0}
              <p class="text-xs text-muted-foreground">{t('monitor.noResults')}</p>
            {/if}
            {#if results.length > 0}
              <ul class="rounded-lg border divide-y">
                {#each results as result (result.id)}
                  <li>
                    <button
                      type="button"
                      onclick={() => {
                        lines = []
                        choose(result)
                      }}
                      class="w-full min-h-11 px-3 py-2 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {result.name}
                      {#if result.municipality !== 'Wien'}<span class="text-muted-foreground"> · {result.municipality}</span>{/if}
                    </button>
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        {/if}
      </fieldset>

      <fieldset class="panel space-y-3">
        <legend class="sr-only">{t('embed.builder.options')}</legend>
        <p class="text-sm font-semibold" aria-hidden="true">{t('embed.builder.options')}</p>

        <div class="space-y-1">
          <label for="embed-lines" class="text-sm font-medium">{t('embed.builder.lines')}</label>
          <LinePicker id="embed-lines" bind:value={lines} {suggestions} invalid={invalidLines} describedby="embed-lines-status" />
          <div id="embed-lines-status" aria-live="polite" class="space-y-0.5 text-xs">
            {#if issues.length > 0}
              {#each issues as issue (issue.line)}
                <p class="flex items-start gap-1 text-destructive">
                  <CircleAlert class="size-3.5 shrink-0 mt-px" aria-hidden="true" />{issueText(issue)}
                </p>
              {/each}
            {:else}
              <p class="flex items-start gap-1 text-success">
                <CircleCheck class="size-3.5 shrink-0 mt-px" aria-hidden="true" />
                {lines.length === 0 ? t('embed.builder.linesValidAll') : t('embed.builder.linesValid', { count: lines.length })}
              </p>
            {/if}
            <p class="text-muted-foreground">{t('embed.builder.linesHint')}</p>
          </div>
        </div>

        <div class="space-y-1">
          <label for="embed-rows" class="text-sm font-medium">{t('embed.builder.rows')}</label>
          <Input
            id="embed-rows"
            bind:value={rowsInput}
            inputmode="numeric"
            placeholder="auto"
            autocomplete="off"
            aria-invalid={!rowsValid}
            aria-describedby="embed-rows-hint"
          />
          <p id="embed-rows-hint" class="text-xs {rowsValid ? 'text-muted-foreground' : 'text-destructive'}" aria-live="polite">
            {rowsValid ? t('embed.builder.rowsHint') : t('embed.builder.rowsInvalid', { max: MAX_EMBED_ROWS })}
          </p>
        </div>

        <div class="space-y-1">
          <label for="embed-theme" class="text-sm font-medium">{t('embed.builder.theme')}</label>
          <!-- E-Paper ist immer Schwarz auf Weiß: Farbschema dort ohne Wirkung. -->
          <select id="embed-theme" bind:value={theme} disabled={hasFixedTheme(style)} class="w-full min-h-10 rounded-lg border bg-background px-3 text-sm disabled:opacity-50">
            <option value="auto">{t('embed.builder.themeAuto')}</option>
            <option value="light">{t('embed.builder.themeLight')}</option>
            <option value="dark">{t('embed.builder.themeDark')}</option>
          </select>
          <p class="text-xs text-muted-foreground">{style === 'epaper' ? t('embed.builder.themeEpaper') : hasFixedTheme(style) ? t('embed.builder.themeFixed') : t('embed.builder.themeHint')}</p>
        </div>

        <div class="space-y-1">
          <label for="embed-lang" class="text-sm font-medium">{t('embed.builder.language')}</label>
          <select id="embed-lang" bind:value={lang} class="w-full min-h-10 rounded-lg border bg-background px-3 text-sm">
            <option value={null}>{t('embed.builder.languageAuto')}</option>
            <option value="de-AT">Deutsch</option>
            <option value="en">English</option>
          </select>
        </div>

        {#if kind === 'departures'}
          <label class="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" bind:checked={alerts} class="size-4" />
            {t('embed.builder.alerts')}
          </label>
        {:else}
          <label class="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" bind:checked={elevators} class="size-4" />
            {t('embed.builder.elevators')}
          </label>
        {/if}
      </fieldset>

      <fieldset class="panel space-y-2">
        <legend class="sr-only">{t('embed.builder.style')}</legend>
        <p class="text-sm font-semibold" aria-hidden="true">{t('embed.builder.style')}</p>
        <div class="grid grid-cols-2 gap-2">
          {#each EMBED_STYLES as value (value)}
            {@const available = availableStyles.includes(value)}
            <label
              class="flex flex-col gap-1.5 rounded-lg border p-2 text-sm
                     {available ? 'cursor-pointer' : 'cursor-not-allowed opacity-45'}
                     has-[:checked]:border-foreground has-[:checked]:bg-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring"
            >
              <input
                type="radio"
                name="style"
                {value}
                checked={style === value}
                disabled={!available}
                onchange={() => (style = value)}
                class="sr-only"
              />
              <span class="swatch swatch-{value}" aria-hidden="true">
                <span></span><span></span><span></span>
              </span>
              <span class="font-semibold">{t(STYLE_META[value].label)}</span>
              <span class="text-xs text-muted-foreground leading-snug">
                {available ? t(STYLE_META[value].hint) : styleUnavailableReason(value)}
              </span>
            </label>
          {/each}
        </div>

        {#if style === 'mix'}
          <div class="space-y-1 pt-1">
            <label for="embed-ubahn" class="text-sm font-medium">{t('embed.builder.ubahnVariant')}</label>
            <select id="embed-ubahn" bind:value={ubahn} class="w-full min-h-10 rounded-lg border bg-background px-3 text-sm">
              <option value="led">{t('embed.builder.styleLed')}</option>
              <option value="segment">{t('embed.builder.styleSegment')}</option>
            </select>
          </div>
        {/if}
        {#if usesSegmentPrint({ style, ubahn })}
          <div class="space-y-1 pt-1">
            <label for="embed-side" class="text-sm font-medium">{t('embed.builder.printSide')}</label>
            <select id="embed-side" bind:value={side} class="w-full min-h-10 rounded-lg border bg-background px-3 text-sm">
              <option value="left">{t('embed.builder.printSideLeft')}</option>
              <option value="right">{t('embed.builder.printSideRight')}</option>
            </select>
            <p class="text-xs text-muted-foreground">{t('embed.builder.printSideHint')}</p>
          </div>
        {/if}
        {#if style === 'tram' || style === 'mix'}
          <div class="space-y-1 pt-1">
            <label for="embed-housing" class="text-sm font-medium">{t('embed.builder.housing')}</label>
            <select id="embed-housing" bind:value={housing} class="w-full min-h-10 rounded-lg border bg-background px-3 text-sm">
              <option value="red">{t('embed.builder.housingRed')}</option>
              <option value="blue">{t('embed.builder.housingBlue')}</option>
              <option value="grey">{t('embed.builder.housingGrey')}</option>
            </select>
          </div>
        {/if}
      </fieldset>
    </div>

    <!-- ── Vorschau + Code ── -->
    <div class="space-y-4 min-w-0">
      <section class="panel space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-lg font-semibold">{t('embed.builder.preview')}</h2>
          <div class="flex items-center gap-3">
            <div class="inline-flex rounded-lg border p-0.5" role="group" aria-label={t('embed.builder.previewWidth')}>
              {#each PREVIEW_WIDTHS as option (option.label)}
                <button
                  type="button"
                  aria-pressed={previewWidth === option.value}
                  onclick={() => (previewWidth = option.value)}
                  class="min-h-9 rounded-md px-2.5 text-xs font-medium {previewWidth === option.value ? 'bg-muted text-foreground' : 'text-muted-foreground'}"
                >
                  {t(option.label)}
                </button>
              {/each}
            </div>
            <button
              type="button"
              onclick={() => (previewDarkChoice = !previewDark)}
              disabled={theme !== 'auto'}
              aria-pressed={previewDark}
              title={theme !== 'auto' ? t('embed.builder.previewThemeFixed') : undefined}
              class="inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium disabled:opacity-50"
            >
              {#if previewDark}<Moon class="size-3.5" aria-hidden="true" />{:else}<Sun class="size-3.5" aria-hidden="true" />{/if}
              {previewDark ? t('embed.builder.previewDark') : t('embed.builder.previewLight')}
            </button>
            {#if src}
              <a href={src} target="_blank" rel="noopener" class="inline-flex min-h-11 items-center gap-1.5 text-sm text-link underline">
                <ExternalLink class="size-4" aria-hidden="true" />{t('embed.builder.open')}
              </a>
            {/if}
          </div>
        </div>
        <div class="preview-stage overflow-auto rounded-lg p-3 sm:p-6" class:preview-dark={previewDark}>
          {#if previewSrc}
            <iframe
              bind:this={previewFrame}
              src={previewSrc}
              title={iframeTitle}
              style:width={previewWidth ? `${previewWidth}px` : '100%'}
              style:height="{code === 'iframe' ? EMBED_SIZES[style].height : (previewHeight ?? EMBED_SIZES[style].height)}px"
              class="mx-auto block max-w-full border-0 shadow-lg"
            ></iframe>
          {:else}
            <p class="text-sm text-muted-foreground">{t('embed.builder.previewPick')}</p>
          {/if}
        </div>
      </section>

      <section class="panel space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-lg font-semibold">{t('embed.builder.code')}</h2>
          <Button variant="outline" size="sm" onclick={copy} disabled={!snippet} class="min-h-11">
            {#if copied}<Check class="size-4" aria-hidden="true" />{t('embed.builder.copied')}{:else}<Copy class="size-4" aria-hidden="true" />{t('embed.builder.copy')}{/if}
          </Button>
        </div>
        <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t('embed.builder.codeVariant')}>
          {#each [['script', 'embed.builder.codeScript', 'embed.builder.codeScriptHint'], ['iframe', 'embed.builder.codeIframe', 'embed.builder.codeIframeHint']] as const as [value, label, hint] (value)}
            <label
              class="flex min-h-11 cursor-pointer flex-col gap-0.5 rounded-lg border px-3 py-2 text-sm
                     has-[:checked]:border-foreground has-[:checked]:bg-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring"
            >
              <input type="radio" name="code" {value} checked={code === value} onchange={() => (code = value)} class="sr-only" />
              <span class="font-medium">{t(label)}</span>
              <span class="text-xs text-muted-foreground leading-snug">{t(hint)}</span>
            </label>
          {/each}
        </div>
        <textarea
          readonly
          rows="5"
          aria-label={t('embed.builder.code')}
          class="w-full rounded-lg border bg-muted/40 p-3 font-mono text-xs leading-relaxed break-all"
          value={snippet}
          onfocus={(e) => e.currentTarget.select()}
        ></textarea>
        <p class="text-xs text-muted-foreground">
          {code === 'iframe' ? t('embed.builder.codeIframeNote', { height: EMBED_SIZES[style].height }) : t('embed.builder.codeHint')}
        </p>
        <div class="flex flex-wrap items-center gap-2 border-t pt-3">
          <Button variant="outline" size="sm" onclick={copyLink} class="min-h-11">
            {#if linkCopied}<Check class="size-4" aria-hidden="true" />{t('embed.builder.copied')}{:else}<Link2 class="size-4" aria-hidden="true" />{t('embed.builder.copyLink')}{/if}
          </Button>
          <p class="text-xs text-muted-foreground">{t('embed.builder.copyLinkHint')}</p>
        </div>
      </section>

      <section class="panel space-y-2">
        <h2 class="text-lg font-semibold">{t('embed.builder.termsTitle')}</h2>
        <p class="text-sm text-muted-foreground">{t('embed.builder.terms')}</p>
        <a href="/lizenzen#einbettungen" class="inline-flex min-h-11 items-center text-sm text-link underline">{t('support.embedTerms')}</a>
      </section>
    </div>
  </div>
</div>

<style>
  /* Neutrale „Wand" hinter der Vorschau, damit jeder Stil wie montiert wirkt. */
  .preview-stage {
    background:
      radial-gradient(circle at 1px 1px, color-mix(in oklab, var(--foreground) 12%, transparent) 1px, transparent 0) 0 0 / 14px 14px,
      var(--muted);
  }
  /* Vorschau dunkel, unabhängig vom Seitenmodus: wie eine dunkle Gastseite. */
  .preview-stage.preview-dark {
    background:
      radial-gradient(circle at 1px 1px, rgba(255, 255, 255, 0.08) 1px, transparent 0) 0 0 / 14px 14px,
      #15181c;
  }

  /* Mini-Farbmuster je Stil in der Auswahl. */
  .swatch {
    display: flex;
    flex-direction: column;
    gap: 3px;
    height: 44px;
    padding: 6px;
    border-radius: 6px;
  }
  .swatch span {
    height: 6px;
    border-radius: 2px;
  }
  .swatch span:nth-child(1) {
    width: 70%;
  }
  .swatch span:nth-child(2) {
    width: 90%;
  }
  .swatch span:nth-child(3) {
    width: 55%;
  }
  .swatch-oeffi {
    background: var(--card);
    border: 1px solid var(--border);
  }
  .swatch-oeffi span {
    background: var(--muted);
    border-left: 8px solid #e31b36;
  }
  .swatch-modern {
    background: #07090c;
    border-top: 3px solid #e2001a;
  }
  .swatch-modern span {
    background: #fff;
    border-left: 8px solid #e2001a;
  }
  .swatch-tram {
    background: #e2001a;
    padding: 9px 6px 6px;
  }
  .swatch-tram span {
    background: radial-gradient(circle, #ffd21f 1.2px, transparent 1.6px) 0 0 / 3px 3px, #121511;
    outline: 2px solid #121511;
  }
  .swatch-led {
    background: #0b0c0a;
    border-bottom: 4px solid #b9bdc0;
  }
  .swatch-led span {
    background: radial-gradient(circle, #ffd21f 1.2px, transparent 1.6px) 0 0 / 3px 3px;
  }
  .swatch-segment {
    background: #0b0c0a;
    border-bottom: 4px solid #b9bdc0;
    border-left: 10px solid #0b0c0a;
    box-shadow: inset 2px 0 0 #f5cd1a;
  }
  .swatch-mix {
    background: linear-gradient(#0b0c0a 0 48%, #e2001a 48%);
    border-bottom: 4px solid #b9bdc0;
  }
  .swatch-mix span:nth-child(1) {
    background: radial-gradient(circle, #ffd21f 1.2px, transparent 1.6px) 0 0 / 3px 3px;
  }
  .swatch-mix span:nth-child(2) {
    visibility: hidden;
  }
  .swatch-mix span:nth-child(3) {
    background: radial-gradient(circle, #ffd21f 1.2px, transparent 1.6px) 0 0 / 3px 3px, #121511;
  }
  /* E-Paper: nur Schwarz auf Weiß. */
  .swatch-epaper {
    background: #fff;
    border: 2px solid #000;
  }
  .swatch-epaper span {
    background: #000;
  }
  .swatch-bahnhof {
    background: #0a2a8c;
  }
  .swatch-bahnhof span {
    background: linear-gradient(90deg, #ffd400 6px, transparent 6px 9px, #fff 9px);
  }
  .swatch-bahnhof span:nth-child(even) {
    opacity: 0.8;
  }
  .swatch-flughafen {
    background: #141414;
  }
  .swatch-flughafen span {
    background: repeating-linear-gradient(90deg, #f2e9c9 0 4px, #141414 4px 5px);
  }
  .swatch-segment span {
    background: linear-gradient(90deg, #f5cd1a 4px, rgba(120, 130, 100, 0.25) 4px 6px, transparent 6px) 0 0 / 7px 6px;
  }
</style>
