<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { cityHref, currentPath, logoCity, siteHref } from '#lib/site/current.js'
  import './layout.css'
  import { onMount } from 'svelte'
  import { page } from '$app/state'
  import { ModeWatcher, mode, toggleMode } from 'mode-watcher'
  import Sun              from '@lucide/svelte/icons/sun'
  import Moon             from '@lucide/svelte/icons/moon'
  import SearchIcon from '@lucide/svelte/icons/search'
  import MenuIcon from '@lucide/svelte/icons/menu'
  import * as Sheet from '#lib/components/ui/sheet/index.js'
  import BottomNav from '#lib/components/BottomNav.svelte'
  import InstallHint from '#lib/components/InstallHint.svelte'
  import HandoverNotice from '#lib/components/HandoverNotice.svelte'
  import { startHandover } from '#lib/site/handoverClient.js'
  import { withoutMoveMarker } from '#lib/site/paths.js'
  import { currentCity } from '#lib/site/current.js'
  import { syncThemeColor } from '#lib/themeColor.js'
  import GlobalSearch from '#lib/components/GlobalSearch.svelte'
  import { t, getLocale, setLocale, initLocale } from '#lib/i18n/index.js'
  import { NAV_ITEMS } from '#lib/navItems.js'
  import { startTitleTicker } from '#lib/titleTicker.js'
  import { logoFor } from '#lib/site/logos.js'
  import EditorialNoticeBanner from '#lib/components/EditorialNoticeBanner.svelte'
  import { fetchEditorialNotices } from '#lib/api/editorial-notices.js'
  import StatusNoticeBanner from '#lib/components/StatusNoticeBanner.svelte'
  import { fetchStatusNotices, type StatusNotice } from '#lib/api/status-notices.js'
  import type { EditorialNotice } from '#lib/types/index.js'
  import ErrorPage from '#lib/components/ErrorPage.svelte'
  import FooterVersions from '#lib/components/FooterVersions.svelte'
  import { STATUS_PAGE_URL } from '#lib/statusPage.js'
  import { apiUnavailable, watchApiRecovery } from '#lib/stores/api-availability.js'

  let { children } = $props()

  // Einbettungen (/embed/...) laufen in fremden Seiten als iframe: ohne
  // Kopf-/Fußzeile, Navigation, globale Hinweise und mode-watcher — Theme
  // und Sprache kommen dort aus der iframe-URL (#lib/embed/runtime.svelte.ts).
  const logo = $derived(logoFor(logoCity()))
  const isEmbed = $derived(page.url.pathname.startsWith('/embed/'))

  // Static information remains accessible during an outage.
  const showApiUnavailable = $derived($apiUnavailable && page.status < 400 &&
    /^\/(?:$|archiv\/?$|linien\/?$|abfahrtsmonitor\/?$|haltestelle\/|linie\/|stoerung\/)/.test(currentPath()))

  // Client-seitig statt in load(): die meisten Routen sind weiterhin
  // statisch vorgerendert (prerender=true, adapter-node liefert sie nur
  // aus) — ein global gültiger Hinweis muss erscheinen/verschwinden
  // können, ohne auf einen Rebuild zu warten. Degradiert still zu [] bei
  // einem Fehlschlag — ein fehlender redaktioneller Hinweis darf die
  // restliche Seite nicht beeinträchtigen.
  //
  // Periodischer Refetch statt nur einmalig bei Mount (Review-Korrektur):
  // das Root-Layout bleibt über clientseitige Navigation hinweg gemountet,
  // ein einmaliger Abruf würde also nie mitbekommen, wenn ein Hinweis
  // während der Sitzung sein valid_until erreicht oder ein neuer Hinweis
  // sein valid_from erreicht. Eigenes, einfaches Intervall statt Ausbau
  // des zweckgebundenen /context-Pollings aus stores/live.ts (das ist an
  // Störungs-Revisionen gebunden und nur auf der Startseite aktiv).
  const GLOBAL_NOTICES_REFRESH_MS = 60_000
  let globalNotices = $state<EditorialNotice[]>([])
  let globalNoticesTimer: ReturnType<typeof setInterval> | null = null
  let globalNoticesRequest = 0

  // Wartungen von status.öffi.at (RSS-Feed), im selben
  // Takt wie die redaktionellen Hinweise. `statusNoticesNow` hält die
  // Zeitangaben („heute“, „morgen“) passend zum letzten Abruf.
  let statusNotices = $state<StatusNotice[]>([])
  let statusNoticesNow = $state(new Date())

  async function loadGlobalNotices() {
    const request = ++globalNoticesRequest
    void fetchStatusNotices().then((notices) => {
      if (request !== globalNoticesRequest) return
      statusNotices = notices
      statusNoticesNow = new Date()
    })
    try {
      const notices = await fetchEditorialNotices({ scope_type: 'global' })
      // A slow older poll must not overwrite a newer response (for example
      // when returning to the tab starts an immediate refresh).
      if (request === globalNoticesRequest) globalNotices = notices
    } catch (e) {
      if (request === globalNoticesRequest) console.error('fetchEditorialNotices failed:', e)
    }
  }

  function refreshGlobalNoticesWhenVisible() {
    if (!document.hidden) void loadGlobalNotices()
  }

  // Mobile-Kopfzeile (PR5.1-Nachtrag, Concept-Grafiken): Such- und Hamburger-
  // Icon statt der auf Desktop inline sichtbaren Suche/Sprache/Theme —
  // BottomNav deckt die 4 Hauptziele auf Mobile bereits vollständig ab
  // (`navItems.ts`-Kommentar), das Hamburger-Menü trägt hier nur die beiden
  // sonst nicht erreichbaren Funktionen (Sprache, Theme).
  let mobileSearchOpen = $state(false)
  let mobileMenuOpen   = $state(false)

  // Browserleiste folgt einem per Hand gewählten Hell-/Dunkelmodus (themeColor.ts).
  $effect(() => {
    if (!isEmbed) syncThemeColor(document, mode.current)
  })

  function switchLanguage() {
    setLocale(getLocale() === 'de-AT' ? 'en' : 'de-AT')
  }

  // Polling für Live-Daten passiert gezielt auf den Seiten, die es brauchen
  // (Aktuell, Karte) – nicht mehr global für Archiv/Impressum/Datenschutz etc.
  onMount(() => {
    if (page.url.pathname.startsWith('/embed/')) return
    initLocale()
    // Zusatz `?von=<stadt>` der Weiterleitung von der früheren Adresse aus der Adresszeile nehmen.
    const unmarked = withoutMoveMarker(new URL(location.href))
    if (unmarked) history.replaceState(history.state, '', unmarked)
    // Nach dem Umzug: gespeicherte Daten einmalig von der früheren Adresse holen.
    startHandover(currentCity())
    const stopApiRecovery = watchApiRecovery()
    loadGlobalNotices()
    globalNoticesTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      void loadGlobalNotices()
    }, GLOBAL_NOTICES_REFRESH_MS)
    document.addEventListener('visibilitychange', refreshGlobalNoticesWhenVisible)
    // Laufschrift im Tab-Titel, solange der Tab im Hintergrund ist (titleTicker.ts).
    const stopTitleTicker = startTitleTicker(document, window, () => t('titleTicker.arriving'))

    return () => {
      stopTitleTicker()
      // Invalidate an outstanding request as well as stopping future polls.
      stopApiRecovery()
      globalNoticesRequest++
      if (globalNoticesTimer) clearInterval(globalNoticesTimer)
      document.removeEventListener('visibilitychange', refreshGlobalNoticesWhenVisible)
    }
  })
</script>

<!--
  disableHeadScriptInjection: vermeidet ein zusätzliches, nicht-hashbares
  Inline-<script> im <head> (dessen Inhalt sich mit jedem mode-watcher-Update
  ändern könnte) – damit bleibt script-src ohne 'unsafe-inline' hart. Kosten:
  ein minimaler Theme-Flash beim ersten Laden statt sofortigem Dark-Mode.
-->
{#if isEmbed}
  {@render children()}
{:else}
<ModeWatcher disableHeadScriptInjection />
<div class="min-h-screen bg-background text-foreground flex flex-col">

  <!-- ── Header ──
       border-b sitzt auf dem äußeren, vollbreiten Wrapper statt nur auf
       page-shell, damit die Trennlinie zum Seiteninhalt kantenübergreifend
       sichtbar bleibt und der Header nicht optisch mit dem Content
       verschmilzt (Redesign V2, Abschnitt "Navigation und Seitenrahmen").
       zusätzlich `bg-surface-2/80 backdrop-blur-sm`
       statt eines rein transparenten Wrappers — gegen den neuen
       Hintergrund mit den Lichtinseln (layout.css, `body::before`) braucht
       der Header selbst eine erkennbare Fläche, sonst scheinen die
       Radialverläufe ungebrochen durch die Kopfzeile hindurch. Bewusst NICHT
       sticky/fixed: die Startseite hat bereits eine eigene `fixed top-0
       z-30`-Kompaktleiste, die genau dann erscheint, wenn der Header aus
       dem Sichtfenster gescrollt ist (`filterStuck`/`stickySentinel`,
       (app)/+page.svelte) — ein zusätzlich fixierter Header läge exakt auf
       derselben Position und würde sie verdecken.
       `relative z-40`: `backdrop-blur` erzeugt einen eigenen Stacking-Context,
       das `z-50` des Such-Dropdowns gilt sonst nur innerhalb des Headers und
       positionierte Seiteninhalte (z. B. die sticky Sidebar der Störungsseite)
       würden darüber gemalt. Bewusst unter den `z-50`-Dialogen/Sheets. -->
  <div class="relative z-40 border-b border-border bg-surface-2/80 backdrop-blur-sm">
    <header class="page-shell flex items-center justify-between pt-3 pb-2">
      <a
        href={cityHref('/')}
        aria-label={t('app.name')}
        class="shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded"
      >
        <img src={logo.light} alt="" aria-hidden="true" width="816" height="285" class="block dark:hidden h-8 sm:h-6 lg:h-8 w-auto" />
        <img src={logo.dark} alt="" aria-hidden="true" width="816" height="285" class="hidden dark:block h-8 sm:h-6 lg:h-8 w-auto" />
      </a>

      <!-- Primärnavigation: ab `sm` übernimmt diese Navigation von der
           schwebenden BottomNav-Pill, die auf breiten Screens wie
           deplatziertes Mobile-UI wirkte und auf langen Seiten (z. B.
           Abfahrtsmonitor) sichtbar Inhalte überlappte. Mobile behält die Bottom-Navigation unverändert.
           Aktiver Zustand: gefüllte Brand-Pille mit
           weißer Schrift statt der vorherigen 50%-Wash-Variante — entspricht
           der visuellen Referenz (Mockups zeigen den aktiven Reiter als
           durchgängig roten, gefüllten Button, nicht als getöntes Feld). -->
      <nav aria-label={t('nav.label')} class="hidden sm:flex items-center gap-1">
        {#each NAV_ITEMS as item (item.href)}
          {@const active = currentPath() === item.href || (item.href === '/abfahrtsmonitor' && currentPath().startsWith('/haltestelle/'))}
          {@const Icon = item.Icon}
          <a
            href={siteHref(item.href)}
            title={item.label()}
            aria-current={active ? 'page' : undefined}
            class="relative flex items-center gap-1.5 px-2 lg:px-3 py-2 text-sm font-medium no-underline
                   transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-lg
                   {active ? 'text-white font-semibold bg-brand' : 'text-muted-foreground hover:text-foreground hover:bg-muted'}"
          >
            <Icon class="size-4" aria-hidden="true" />
            <!-- Sechs Ziele passen zwischen 640 und 1023 px nur als Icons (Beschriftung bleibt für Screenreader). -->
            <span class="sr-only lg:not-sr-only">{item.label()}</span>
          </a>
        {/each}
      </nav>

      <div class="flex items-center gap-2">

        <!-- Desktop: Suche inline + Sprache/Theme sichtbar (Concept-Grafik) —
             BottomNav deckt Mobile-Primärnavigation ab, hier bräuchte ein
             Hamburger also nur Sprache/Theme, s. u. Breiter als zuvor
             ("Suche prominent" — visuelle Referenz
             zeigt die Suche als dominantes Element neben der Navigation,
             nicht als schmales Nebenelement). -->
        <div class="hidden xl:block w-64 2xl:w-80">
          <GlobalSearch />
        </div>

        <div class="hidden sm:flex items-center gap-2">
          <!-- Sprache -->
          <button
            onclick={switchLanguage}
            aria-label={t('buttons.language')}
            class="size-9 rounded-lg bg-muted border-none cursor-pointer
                   flex items-center justify-center text-muted-foreground text-xs font-semibold
                   focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {getLocale() === 'de-AT' ? 'DE' : 'EN'}
          </button>

          <!-- Dark mode toggle -->
          <button
            onclick={toggleMode}
            aria-label={t('buttons.darkMode')}
            class="relative size-9 rounded-lg bg-muted border-none cursor-pointer
                   flex items-center justify-center text-muted-foreground
                   focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Sun  class="size-4 scale-100 dark:scale-0 absolute transition-transform" aria-hidden="true" />
            <Moon class="size-4 scale-0 dark:scale-100 absolute transition-transform" aria-hidden="true" />
          </button>
        </div>

        <!-- Suche bis xl als Icon; Hamburger bleibt nur mobil.
             Mobile: Such-Icon + Hamburger statt inline Suche/Sprache/Theme
             (Concept-Grafik) — Hamburger trägt nur Sprache/Theme, die
             4 Hauptziele bleiben über die unveränderte BottomNav erreichbar. -->
        <div class="flex xl:hidden items-center gap-2">
          <button
            onclick={() => (mobileSearchOpen = true)}
            aria-label={t('nav.search')}
            class="size-11 rounded-lg bg-muted border-none cursor-pointer
                   flex items-center justify-center text-muted-foreground
                   focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <SearchIcon class="size-4" aria-hidden="true" />
          </button>
          <button
            onclick={() => (mobileMenuOpen = true)}
            aria-label={t('nav.menu')}
            class="sm:hidden size-11 rounded-lg bg-muted border-none cursor-pointer
                   flex items-center justify-center text-muted-foreground
                   focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <MenuIcon class="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  </div>

  <div class="page-shell">
    <HandoverNotice />
    <StatusNoticeBanner notices={statusNotices} now={statusNoticesNow} />
    <EditorialNoticeBanner notices={globalNotices} />
  </div>

  <Sheet.Root bind:open={mobileSearchOpen}>
    <Sheet.Content side="top" class="p-4">
      <Sheet.Title class="sr-only">{t('nav.search')}</Sheet.Title>
      <GlobalSearch
        variant="sheet"
        autofocus
        onNavigate={() => (mobileSearchOpen = false)}
      />
    </Sheet.Content>
  </Sheet.Root>

  <Sheet.Root bind:open={mobileMenuOpen}>
    <Sheet.Content side="right" class="w-64 p-4">
      <Sheet.Title class="text-base font-bold mb-2">{t('nav.menu')}</Sheet.Title>
      <div class="flex flex-col gap-1">
        <a href="/hilfe" onclick={() => (mobileMenuOpen = false)} class="min-h-11 flex items-center px-3 rounded-lg text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">{t('support.title')}</a>
        <a href="/neuerungen" onclick={() => (mobileMenuOpen = false)} class="min-h-11 flex items-center px-3 rounded-lg text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">{t('support.newsTitle')}</a>
        <a href="/feeds" onclick={() => (mobileMenuOpen = false)} class="min-h-11 flex items-center px-3 rounded-lg text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">{t('support.feedsTitle')}</a>
        <a href="/einstellungen" onclick={() => (mobileMenuOpen = false)} class="min-h-11 flex items-center px-3 rounded-lg text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">{t('footer.settings')}</a>
        <a href={cityHref('/betreiber')} onclick={() => (mobileMenuOpen = false)} class="min-h-11 flex items-center px-3 rounded-lg text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">{t('footer.operators')}</a>
        <a href="/einbetten" onclick={() => (mobileMenuOpen = false)} class="min-h-11 flex items-center px-3 rounded-lg text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">{t('embed.builder.title')}</a>

        <button
          onclick={() => { switchLanguage(); mobileMenuOpen = false }}
          class="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium
                 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t('buttons.language')}
          <span class="text-muted-foreground text-xs font-semibold">{getLocale() === 'de-AT' ? 'DE' : 'EN'}</span>
        </button>
        <button
          onclick={() => { toggleMode(); mobileMenuOpen = false }}
          class="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium
                 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t('buttons.darkMode')}
          <span class="relative size-4 text-muted-foreground">
            <Sun  class="size-4 scale-100 dark:scale-0 absolute transition-transform" aria-hidden="true" />
            <Moon class="size-4 scale-0 dark:scale-100 absolute transition-transform" aria-hidden="true" />
          </span>
        </button>
      </div>
    </Sheet.Content>
  </Sheet.Root>

  <!-- ── Screen router ──
       Alle Seiten teilen dieselbe zentrierte Achse (page-shell, layout.css)
       statt je eigenem container mx-auto — dieselben Kanten wie Header/
       Footer für jede Route.
       sm:pb-8 statt sm:pb-28: die schwebende BottomNav-Pill, für die der
       große Bottom-Abstand reserviert war, gibt es ab `sm` nicht mehr
       (Desktop-Navigation sitzt jetzt im Header). Kein eigenes
       overflow-y-auto mehr: damit war `main` selbst der Scrollport, wodurch
       `position: sticky` in seinen Kindern (Startseite: Filterleiste/
       Abschnittsüberschriften) wirkungslos war — `main` hat kein `h-screen`,
       sein Inhalt wächst also ohnehin nie über die Fensterhöhe hinaus, das
       Fenster scrollt bereits. -->
  <main class="flex-1 page-shell pb-24 sm:pb-8 mt-2">
    {#if showApiUnavailable}
      <ErrorPage kind="api" />
    {:else}
      {@render children()}
    {/if}
  </main>

  <!-- ── Footer ── -->
  <footer class="border-t shrink-0">
    <div class="page-shell text-xs text-muted-foreground gap-1 pt-4 pb-4 text-center sm:text-left">
      {t('footer.disclaimer')} {t('footer.independent')}<br><a href="https://data.wien.gv.at" target="_blank" rel="nofollow noopener" class="text-link underline underline-offset-2 hover:no-underline">{t('embed.attribution')}</a>
      · <a href="https://www.unsereoebb.at" target="_blank" rel="nofollow noopener" class="text-link underline underline-offset-2 hover:no-underline">{t('embed.attributionOebb')}</a><br>
        <nav aria-label={t('support.secondaryNav')} class="flex flex-wrap justify-center gap-x-5 gap-y-1 my-3">
          <a href="/datenschutz" class="min-h-11 inline-flex items-center text-link hover:underline">{t('footer.privacy')}</a>
          <a href="/impressum" class="min-h-11 inline-flex items-center text-link hover:underline">{t('footer.imprint')}</a>
          <a href="/lizenzen" class="min-h-11 inline-flex items-center text-link hover:underline">{t('footer.licenses')}</a>
          <a href={STATUS_PAGE_URL} class="min-h-11 inline-flex items-center text-link hover:underline">{t('footer.status')}</a>
          <a href="/hilfe" class="min-h-11 inline-flex items-center text-link hover:underline">{t('support.title')}</a>
          <a href="/neuerungen" class="min-h-11 inline-flex items-center text-link hover:underline">{t('support.newsTitle')}</a>
          <a href="/feeds" class="min-h-11 inline-flex items-center text-link hover:underline">{t('support.feedsTitle')}</a>
          <a href="/widgets" class="min-h-11 inline-flex items-center text-link hover:underline">{t('footer.widgets')}</a>
          <a href="/einstellungen" class="min-h-11 inline-flex items-center text-link hover:underline">{t('footer.settings')}</a>
          <a href={cityHref('/betreiber')} class="min-h-11 inline-flex items-center text-link hover:underline">{t('footer.operators')}</a>
          <a href="/hilfe/andere-staedte" class="min-h-11 inline-flex items-center text-link hover:underline">{t('footer.otherCities')}</a>
        </nav>
        {t('footer.madeWith')} <a href="https://kirnbauer.dev" target="_blank" rel="noopener" class="text-link underline underline-offset-2 hover:no-underline">kirnbauer.dev</a>
        <p class="mt-2">© 2026 Klaus Kirnbauer · <a href="https://github.com/oeffi-at/web" target="_blank" rel="noopener" class="text-link underline underline-offset-2 hover:no-underline">{t('footer.sourceLicense')}</a></p>
        <FooterVersions />
    </div>
  </footer>

  <BottomNav />
  <InstallHint />

</div>
{/if}
