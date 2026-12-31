<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  „Mein öffi“ (Tasks E1/E2, lokales Konto Tasks 1–6): gemerkte Linien
  verwalten, alle Einstellungen (Linien, Haltestellen, Sprache, Darstellung,
  auf Wunsch der Verlauf) als Datei oder Code sichern und wieder einlesen.
  Alles nur im Browser, kein Server, keine Sync-ID. Vorgerendert; der Inhalt kommt nach dem Hydrieren
  aus localStorage (localProfile.ts).
-->
<script lang="ts">
  import { canonicalUrl } from '#lib/site/paths.js'
  import { cityHref } from '#lib/site/current.js'
  import { onMount, tick } from 'svelte'
  import MetaTags from '#lib/components/MetaTags.svelte'
  import LineBadge from '#lib/components/LineBadge.svelte'
  import X from '@lucide/svelte/icons/x'
  import Download from '@lucide/svelte/icons/download'
  import Copy from '@lucide/svelte/icons/copy'
  import Upload from '@lucide/svelte/icons/upload'
  import Link from '@lucide/svelte/icons/link'
  import ShieldCheck from '@lucide/svelte/icons/shield-check'
  import { setMode, userPrefersMode } from 'mode-watcher'
  import LocalDataReset from '#lib/components/LocalDataReset.svelte'
  import { replaceState } from '$app/navigation'
  import { myLines } from '#lib/stores/myLines.svelte.js'
  import {
    clearRecent, countConfirmed, isStoragePersisted, markBackedUp, mergeSettings, readLastBackup, readProfile, requestPersistentStorage, writeProfile, type PersistState,
  } from '#lib/localProfile.js'
  import {
    buildSettingsFile, encodeSettingsCode, normalizeStations, parseSettings, THEME_MODES, type Settings, type StationRef, type ThemeMode,
  } from '#lib/settingsTransfer.js'
  import { lineNameToSlug } from '#lib/lineSlug.js'
  import { stationPath } from '#lib/stationPath.js'
  import { removeFavorite } from '#lib/monitorHistory.js'
  import { formatDateTime } from '#lib/i18n/datetime.js'
  import { getLocale, setLocale, SUPPORTED_LOCALES, t, tMeta } from '#lib/i18n/index.js'

  /** Übertragen per Link: der Code steht im Fragment und erreicht so nie den Server. */
  const LINK_PREFIX = '#profil='

  let favorites = $state<StationRef[]>([])
  let includeRecent = $state(false)
  let code = $state('')
  let link = $state('')
  let codeInput = $state('')
  let message = $state<{ kind: 'ok' | 'error'; text: string } | null>(null)
  /** Eingelesene, noch nicht übernommene Sicherung (Vorschau). */
  let pending = $state<Settings | null>(null)
  let previewHeading = $state<HTMLHeadingElement | null>(null)
  let persisted = $state<PersistState>(null)
  let persistDenied = $state(false)
  let lastBackup = $state<Date | null>(null)
  let recentCount = $state(0)
  let confirmedCount = $state(0)
  let themeChoice = $state<ThemeMode>('system')

  onMount(() => {
    myLines.load()
    const profile = readProfile()
    favorites = profile.favoriteStations
    lastBackup = readLastBackup()
    recentCount = profile.recentStations.length
    confirmedCount = countConfirmed()
    themeChoice = userPrefersMode.current
    void isStoragePersisted().then((state) => (persisted = state))
    readLinkFromHash()
  })

  /**
   * Sprache, Design und Verlauf frisch aus dem Speicher, Linien und Haltestellen aus dem Seitenzustand.
   * Der Link nimmt den Verlauf nie mit: Links landen in Chat-Vorschauen und Verläufen.
   */
  function current({ allowRecent = true }: { allowRecent?: boolean } = {}): Settings {
    const profile = readProfile()
    return {
      myLines: myLines.lines,
      favoriteStations: favorites,
      locale: profile.locale,
      theme: profile.theme,
      ...(includeRecent && allowRecent ? { recentStations: profile.recentStations } : {}),
    }
  }

  /** Nach jeder Sicherung: Zeitpunkt merken und den Browser bitten, die Daten zu behalten. */
  function backedUp() {
    markBackedUp()
    lastBackup = readLastBackup()
    void requestPersistentStorage().then((state) => (persisted = state))
  }

  function exportFile() {
    const file = buildSettingsFile(current())
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `oeffi-einstellungen-${file.exportedAt.slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    backedUp()
  }

  async function copyCode() {
    code = encodeSettingsCode(current())
    try {
      await navigator.clipboard.writeText(code)
      backedUp()
      message = { kind: 'ok', text: t('settings.codeCopied') }
    } catch {
      // Ohne Zugriff auf die Zwischenablage bleibt der Code zum Markieren sichtbar.
      message = { kind: 'error', text: t('settings.copyManual') }
    }
  }

  async function shareLink() {
    link = `${location.origin}/einstellungen${LINK_PREFIX}${encodeURIComponent(encodeSettingsCode(current({ allowRecent: false })))}`
    backedUp()
    if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: t('settings.linkShareTitle'), url: link })
        message = null
        return
      } catch (error) {
        if ((error as Error)?.name === 'AbortError') return
        // Sonst weiter mit Kopieren.
      }
    }
    try {
      await navigator.clipboard.writeText(link)
      message = { kind: 'ok', text: t('settings.linkCopied') }
    } catch {
      // Der Link steht im Feld darunter zum Markieren.
      message = { kind: 'error', text: t('settings.copyManual') }
    }
  }

  const ERROR_KEY = { empty: 'settings.errorEmpty', tooLarge: 'settings.errorTooLarge', invalid: 'settings.errorInvalid', newerVersion: 'settings.errorNewerVersion' } as const

  /** Liest eine Sicherung nur ein und zeigt die Vorschau; übernommen wird erst per Knopf. */
  async function preview(text: string) {
    const result = parseSettings(text)
    if (!result.ok) {
      pending = null
      message = { kind: 'error', text: t(ERROR_KEY[result.error]) }
      return
    }
    message = null
    pending = result.settings
    await tick()
    previewHeading?.focus()
  }

  function readLinkFromHash() {
    if (!location.hash.startsWith(LINK_PREFIX)) return
    const raw = location.hash.slice(LINK_PREFIX.length)
    // Fragment sofort entfernen, damit es nicht im Verlauf oder in Lesezeichen bleibt.
    replaceState(location.pathname + location.search, {})
    let text = raw
    try {
      text = decodeURIComponent(raw)
    } catch {
      // Kaputte %-Folge: roh weitergeben, parseSettings meldet dann „ungültig“.
    }
    void preview(text)
  }

  function apply(mode: 'merge' | 'replace') {
    if (!pending) return
    // Linien und Haltestellen aus dem Seitenzustand (wie beim Export), der Rest aus dem Speicher.
    const settings = mode === 'merge' ? mergeSettings({ ...readProfile(), myLines: myLines.lines, favoriteStations: favorites }, pending) : pending
    writeProfile(settings)
    myLines.replace(settings.myLines)
    favorites = normalizeStations(settings.favoriteStations)
    // Sofort anwenden; beide speichern den Wert auch selbst noch einmal.
    if (settings.locale) setLocale(settings.locale)
    if (settings.theme) {
      setMode(settings.theme)
      themeChoice = settings.theme
    }
    recentCount = readProfile().recentStations.length
    pending = null
    codeInput = ''
    message = { kind: 'ok', text: t('settings.imported', { lines: settings.myLines.length, stations: settings.favoriteStations.length }) }
  }

  function cancelPreview() {
    pending = null
    message = { kind: 'ok', text: t('settings.importCancelled') }
  }

  async function importFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (file.size > 20_000) {
      message = { kind: 'error', text: t('settings.errorTooLarge') }
      return
    }
    await preview(await file.text())
  }

  async function makePersistent() {
    persisted = await requestPersistentStorage()
    persistDenied = persisted === false
  }

  function chooseTheme(value: ThemeMode) {
    themeChoice = value
    setMode(value)
  }

  function clearHistory() {
    clearRecent()
    recentCount = 0
  }

  const count = (n: number, one: string, many: string) => (n === 1 ? t(one) : t(many, { count: n }))
  const localeName = (value: string) => t(`settings.localeNames.${value}`)
  const themeName = (value: string) => t(`settings.themeNames.${value}`)

  const buttonClass =
    'inline-flex items-center gap-2 h-10 px-3.5 rounded-lg text-sm font-medium cursor-pointer border border-border bg-card hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
</script>

<svelte:window onhashchange={readLinkFromHash} />

<MetaTags title={tMeta('settings.metaTitle')} description={tMeta('settings.metaDescription')} canonical={canonicalUrl('/einstellungen')} />

<div class="space-y-1.5 pt-1">
  <h1 class="text-xl font-bold tracking-tight">{t('settings.heading')}</h1>
  <p class="text-sm text-muted-foreground max-w-prose">{t('settings.intro')}</p>
</div>

{#if pending}
  <section class="mt-6 rounded-xl border-2 border-primary bg-card p-4 space-y-3" aria-labelledby="settings-preview" data-testid="settings-preview">
    <h2 id="settings-preview" tabindex="-1" bind:this={previewHeading} class="font-semibold focus:outline-none">{t('settings.previewHeading')}</h2>
    <ul class="text-sm list-disc pl-5 space-y-0.5">
      <li>{count(pending.myLines.length, 'settings.previewLinesOne', 'settings.previewLines')}{#if pending.myLines.length > 0}: {pending.myLines.join(', ')}{/if}</li>
      <li>{count(pending.favoriteStations.length, 'settings.previewStationsOne', 'settings.previewStations')}{#if pending.favoriteStations.length > 0}: {pending.favoriteStations.map((s) => s.name).join(', ')}{/if}</li>
      {#if pending.recentStations}<li>{count(pending.recentStations.length, 'settings.previewRecentOne', 'settings.previewRecent')}</li>{/if}
      {#if pending.locale}<li>{t('settings.previewLocale', { value: localeName(pending.locale) })}</li>{/if}
      {#if pending.theme}<li>{t('settings.previewTheme', { value: themeName(pending.theme) })}</li>{/if}
    </ul>
    <p class="text-sm text-muted-foreground max-w-prose">{t('settings.previewHint')}</p>
    <div class="flex flex-wrap gap-2">
      <button type="button" class="{buttonClass} bg-primary text-primary-foreground border-primary hover:bg-primary/90" onclick={() => apply('merge')}>{t('settings.merge')}</button>
      <button type="button" class={buttonClass} onclick={() => apply('replace')}>{t('settings.replace')}</button>
      <button type="button" class={buttonClass} onclick={cancelPreview}>{t('settings.cancel')}</button>
    </div>
  </section>
{/if}

<section class="mt-6 space-y-2" aria-labelledby="settings-lines">
  <h2 id="settings-lines" class="section-label text-muted-foreground px-0.5">{t('settings.myLinesHeading')}</h2>
  <div class="rounded-xl border border-border bg-card p-4" data-testid="settings-my-lines">
    {#if myLines.lines.length === 0}
      <p class="text-sm text-muted-foreground">{t('settings.myLinesEmpty')}</p>
    {:else}
      <ul class="flex flex-wrap gap-2">
        {#each myLines.lines as line (line)}
          <li class="inline-flex items-center gap-1 rounded-full border border-border pl-1 pr-1">
            <LineBadge {line} href={cityHref(`/linie/${lineNameToSlug(line)}`)} />
            <button
              type="button"
              class="inline-flex size-8 items-center justify-center rounded-full cursor-pointer text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              onclick={() => myLines.toggle(line)}
              aria-label={t('settings.myLinesRemove', { line })}
            ><X class="size-4" aria-hidden="true" /></button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</section>

<section class="mt-6 space-y-2" aria-labelledby="settings-stations">
  <h2 id="settings-stations" class="section-label text-muted-foreground px-0.5">{t('settings.stationsHeading')}</h2>
  <div class="rounded-xl border border-border bg-card p-4 text-sm" data-testid="settings-stations">
    {#if favorites.length === 0}
      <p class="text-muted-foreground">{t('settings.stationsEmpty')}</p>
    {:else}
      <ul class="-my-1 divide-y divide-border">
        {#each favorites as station (station.id)}
          <li class="flex items-center gap-2 py-1">
            <a href={cityHref(stationPath(station))} class="flex-1 min-w-0 min-h-11 flex flex-col justify-center hover:underline focus-visible:outline-2 focus-visible:outline-ring rounded">
              <span class="truncate font-medium">{station.name}</span>
              {#if station.municipality && station.municipality !== 'Wien'}
                <span class="truncate text-xs text-muted-foreground">{station.municipality}</span>
              {/if}
            </a>
            <button
              type="button"
              class="inline-flex size-11 shrink-0 items-center justify-center rounded-full cursor-pointer text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              onclick={() => (favorites = removeFavorite(station.id, favorites))}
              aria-label={t('settings.stationsRemove', { name: station.name })}
            ><X class="size-4" aria-hidden="true" /></button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</section>

<section class="mt-6 space-y-2" aria-labelledby="settings-appearance">
  <h2 id="settings-appearance" class="section-label text-muted-foreground px-0.5">{t('settings.appearanceHeading')}</h2>
  <div class="rounded-xl border border-border bg-card p-4 space-y-4 text-sm" data-testid="settings-appearance">
    <fieldset>
      <legend class="font-medium mb-1">{t('settings.languageLabel')}</legend>
      <div class="flex flex-wrap gap-x-5">
        {#each SUPPORTED_LOCALES as value (value)}
          <label class="inline-flex items-center gap-2 min-h-11 cursor-pointer">
            <input type="radio" name="locale" {value} checked={getLocale() === value} onchange={() => setLocale(value)} class="size-4 accent-primary" />
            {localeName(value)}
          </label>
        {/each}
      </div>
    </fieldset>
    <fieldset>
      <legend class="font-medium mb-1">{t('settings.themeLabel')}</legend>
      <div class="flex flex-wrap gap-x-5">
        {#each THEME_MODES as value (value)}
          <label class="inline-flex items-center gap-2 min-h-11 cursor-pointer">
            <input type="radio" name="theme" {value} checked={themeChoice === value} onchange={() => chooseTheme(value)} class="size-4 accent-primary" />
            {themeName(value)}
          </label>
        {/each}
      </div>
    </fieldset>
  </div>
</section>

<section class="mt-6 space-y-2" aria-labelledby="settings-export">
  <h2 id="settings-export" class="section-label text-muted-foreground px-0.5">{t('settings.exportHeading')}</h2>
  <div class="rounded-xl border border-border bg-card p-4 space-y-3">
    <p class="text-sm text-muted-foreground max-w-prose">{t('settings.exportText')} <a href="/hilfe/meine-linien" class="text-link underline">{t('settings.helpLink')}</a></p>
    <label class="flex items-center gap-2 text-sm min-h-11">
      <input type="checkbox" bind:checked={includeRecent} class="size-4 accent-primary" data-testid="settings-include-recent" />
      {t('settings.includeRecent')}
    </label>
    <div class="flex flex-wrap gap-2">
      <button type="button" class={buttonClass} onclick={exportFile}><Download class="size-4" aria-hidden="true" />{t('settings.exportFile')}</button>
      <button type="button" class={buttonClass} onclick={copyCode}><Copy class="size-4" aria-hidden="true" />{t('settings.exportCode')}</button>
      <button type="button" class={buttonClass} onclick={shareLink}><Link class="size-4" aria-hidden="true" />{t('settings.exportLink')}</button>
    </div>
    {#if code}
      <label class="block text-sm">
        <span class="text-muted-foreground">{t('settings.codeLabel')}</span>
        <textarea readonly rows="3" class="mt-1 w-full rounded-lg border border-border bg-background p-2 font-mono text-xs break-all" data-testid="settings-code">{code}</textarea>
      </label>
    {/if}
    {#if link}
      <label class="block text-sm">
        <span class="text-muted-foreground">{t('settings.linkLabel')}</span>
        <textarea readonly rows="3" class="mt-1 w-full rounded-lg border border-border bg-background p-2 font-mono text-xs break-all" data-testid="settings-link">{link}</textarea>
      </label>
      <p class="text-xs text-muted-foreground max-w-prose">{t('settings.linkHint')}</p>
    {/if}
    <p class="text-sm" data-testid="settings-last-backup">{lastBackup ? t('settings.lastBackup', { date: formatDateTime(lastBackup) }) : t('settings.neverBackedUp')}</p>
  </div>
</section>

<section class="mt-6 space-y-2" aria-labelledby="settings-import">
  <h2 id="settings-import" class="section-label text-muted-foreground px-0.5">{t('settings.importHeading')}</h2>
  <div class="rounded-xl border border-border bg-card p-4 space-y-3">
    <p class="text-sm text-muted-foreground max-w-prose">{t('settings.importText')}</p>
    <label class={buttonClass}>
      <Upload class="size-4" aria-hidden="true" />{t('settings.importFile')}
      <input type="file" accept="application/json,.json,text/plain" class="sr-only" onchange={importFile} data-testid="settings-file" />
    </label>
    <form class="space-y-2" onsubmit={(e) => { e.preventDefault(); void preview(codeInput) }}>
      <label class="block text-sm">
        <span class="text-muted-foreground">{t('settings.importCodeLabel')}</span>
        <textarea rows="2" bind:value={codeInput} class="mt-1 w-full rounded-lg border border-border bg-background p-2 font-mono text-xs" data-testid="settings-code-input"></textarea>
      </label>
      <button type="submit" class={buttonClass}>{t('settings.importCodeButton')}</button>
    </form>
  </div>
</section>

<div aria-live="polite" class="mt-4 min-h-6">
  {#if message}
    <p class="text-sm {message.kind === 'error' ? 'text-destructive' : 'text-success'}" data-testid="settings-message">{message.text}</p>
  {/if}
</div>

<section class="mt-6 space-y-2" aria-labelledby="settings-storage">
  <h2 id="settings-storage" class="section-label text-muted-foreground px-0.5">{t('settings.storageHeading')}</h2>
  <div class="rounded-xl border border-border bg-card p-4 space-y-3 text-sm" data-testid="settings-storage">
    {#if persisted === true}
      <p class="flex items-center gap-2"><ShieldCheck class="size-4 text-success shrink-0" aria-hidden="true" />{t('settings.storagePersisted')}</p>
    {:else}
      <p class="text-muted-foreground max-w-prose">{persisted === false ? t('settings.storageNotPersisted') : t('settings.storageUnknown')}</p>
      {#if persisted === false}
        <button type="button" class={buttonClass} onclick={makePersistent}>{t('settings.storagePersistButton')}</button>
      {/if}
      {#if persistDenied}<p class="text-muted-foreground max-w-prose">{t('settings.storageDenied')}</p>{/if}
    {/if}
  </div>
</section>

<section class="mt-6 space-y-2" aria-labelledby="settings-more">
  <h2 id="settings-more" class="section-label text-muted-foreground px-0.5">{t('settings.moreHeading')}</h2>
  <div class="rounded-xl border border-border bg-card p-4 space-y-2 text-sm" data-testid="settings-more">
    {#if recentCount === 0 && confirmedCount === 0}
      <p class="text-muted-foreground">{t('settings.moreNone')}</p>
    {/if}
    {#if recentCount > 0}
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p>{count(recentCount, 'settings.recentCountOne', 'settings.recentCount')}</p>
        <button type="button" class={buttonClass} onclick={clearHistory}>{t('settings.recentClear')}</button>
      </div>
    {/if}
    {#if confirmedCount > 0}
      <p>{confirmedCount === 1 ? t('settings.confirmedCountOne') : t('settings.confirmedCount', { count: confirmedCount })}</p>
    {/if}
  </div>
</section>

<section class="mt-6 space-y-2" aria-labelledby="settings-delete">
  <h2 id="settings-delete" class="section-label text-muted-foreground px-0.5">{t('settings.deleteHeading')}</h2>
  <p class="text-sm text-muted-foreground max-w-prose px-0.5">{t('settings.deleteText')}</p>
  <LocalDataReset />
</section>
