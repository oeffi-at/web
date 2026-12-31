<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  TranslationNotice.svelte — Herkunft/Fallback der Störungssprache auf der
  Detailseite (oeffi-api ADR-0034). Nur in der englischen UI sichtbar:

  - translated: KI-Kennzeichnung + ausführlicher Herkunftstext (je nach
    Review-Status), ggf. Hinweis auf eine gemeldete Übersetzung, Umschalter
    auf das deutsche Original und „Übersetzungsfehler melden".
  - original mit verfügbarer Übersetzung: Umschalter zurück auf Englisch.
  - unavailable/withdrawn: eine ruhige Zeile, dass das deutsche Original
    angezeigt wird — ohne KI-Kennzeichnung, der Text ist ja nicht übersetzt.

  Der Umschalter ändert NICHT die globale Sprache der Website, nur die
  Anzeige dieser einen Meldung (State liegt auf der Seite).

  „Übersetzungsfehler melden" ist bewusst getrennt von „Problem melden": es
  gibt (noch) keinen Feedback-Endpunkt, deshalb eine vorbefüllte E-Mail an
  die Impressum-Adresse mit dem Kontext, den die Wartungs-CLI des Backends
  zum Auffinden braucht (Störungs-ID, Zielsprache, Provider, generated_at,
  Stand des Texts) — keine internen IDs oder Hashes. Die Adresse
  kommt erst nach der Hydration (loadContact); bis dahin führt der Link aufs Impressum.
-->
<script lang="ts">
  import { loadContact, reportEmail, type Contact } from '#lib/reportProblem.js'
  import HelpLink from '#lib/components/HelpLink.svelte'
  import Languages from '@lucide/svelte/icons/languages'
  import { translationBadgeKey, translationNoticeKey, type LocalizedDisruption } from '#lib/disruptionLocalization.js'
  import type { Disruption } from '#lib/types/index.js'
  import { t, getLocale } from '#lib/i18n/index.js'

  interface Props {
    d: Disruption
    view: LocalizedDisruption
    canonical: string
    showOriginal: boolean
    ontoggle: () => void
  }
  let { d, view, canonical, showOriginal, ontoggle }: Props = $props()

  const isEnglishUi = $derived(getLocale() === 'en')

  let contact = $state<Contact | null>(null)
  $effect(() => {
    if (isEnglishUi && view.provenance && !contact) void loadContact().then((loaded) => { contact = loaded })
  })

  const reportHref = $derived.by(() => {
    if (!contact || !view.provenance) return '/impressum'
    const p = view.provenance
    const params = {
      id: d.id,
      url: canonical,
      language: 'en',
      operator: `${d.operator.name} (${d.provider})`,
      provider: p.provider,
      generatedAt: p.generated_at,
      reviewStatus: p.review_status,
      qualityStatus: p.quality_status,
      textChangedAt: d.description_changed_at ?? d.last_changed_at,
    }
    return reportEmail(contact, t('translation.reportSubject', params), t('translation.reportBody', params))
  })

  const buttonClass =
    'text-xs font-medium text-link hover:underline rounded bg-transparent border-none cursor-pointer p-0 font-[inherit] ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
</script>

{#if isEnglishUi && (view.state === 'translated' || view.canShowTranslation)}
  <!-- Kompakt (Nachtrag 2026-11): eine Zeile, die ohne Klick sichtbar bleibt
       — die KI-Kennzeichnung („AI translation“, EU AI Act Art. 50) und der
       Umschalter aufs Original. Die Erklärung, der Hilfelink und „Fehler
       melden“ stehen eingeklappt darunter (<details>, kein zweiter Button).
       Ein einziger Umschalter, damit der Tastaturfokus beim Umschalten
       nicht verloren geht. -->
  <div class="space-y-1">
    <p class="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground m-0">
      <Languages class="size-4 shrink-0" aria-hidden="true" />
      {#if view.state === 'translated' && view.provenance}
        <span class="font-medium text-foreground">{t(translationBadgeKey(view.provenance))}</span>
      {:else}
        <span>{t('translation.showingOriginal')}</span>
      {/if}
      <span aria-hidden="true">·</span>
      <button type="button" class={buttonClass} onclick={ontoggle}>
        {t(showOriginal ? 'translation.showTranslation' : 'translation.showOriginal')}
      </button>
    </p>
    {#if view.state === 'translated' && view.provenance && view.provenance.quality_status === 'flagged'}
      <p class="m-0 pl-5.5 text-xs text-muted-foreground leading-relaxed">{t('translation.flagged')}</p>
    {/if}
    <details class="group pl-5.5 text-xs text-muted-foreground">
      <summary
        class="inline-flex items-center min-h-8 cursor-pointer list-none rounded [&::-webkit-details-marker]:hidden hover:text-foreground
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >{t('translation.details')}</summary>
      <div class="space-y-1.5 pt-1">
        {#if view.state === 'translated' && view.provenance}
          <p class="m-0 leading-relaxed">{t(translationNoticeKey(view.provenance))}</p>
        {/if}
        <HelpLink section="uebersetzungen" />
        {#if view.state === 'translated'}
          <p class="m-0"><a href={reportHref} class={buttonClass}>{t('translation.report')}</a></p>
        {/if}
      </div>
    </details>
    <!-- Screenreader-Ansage nach dem Umschalten: welche Fassung jetzt angezeigt wird. -->
    <p class="sr-only" aria-live="polite">
      {view.provenance ? t(translationBadgeKey(view.provenance)) : t('translation.germanOriginal')}
    </p>
  </div>
{:else if isEnglishUi && (view.state === 'unavailable' || view.state === 'withdrawn')}
  <p class="text-xs text-muted-foreground italic">
    {t(view.state === 'withdrawn' ? 'translation.withdrawn' : 'translation.unavailable')}
  </p>
{/if}
