<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import ArrowUpRightIcon from '@lucide/svelte/icons/arrow-up-right'
  import CheckIcon from '@lucide/svelte/icons/check'
  import { Button } from '#lib/components/ui/button/index.js'
  import { t } from '#lib/i18n/index.js'
  import { confirmDisruption, isConfirmationError } from '#lib/api/disruptions.js'
  import type { Disruption } from '#lib/types/index.js'
  import { displayStatus } from '#lib/disruptionLifecycle.js'
  import { stillAffectsApplies } from '#lib/stillAffects.js'
  import { CONFIRMED_PREFIX } from '#lib/localProfile.js'

  let { d }: { d: Disruption } = $props()

  // Nur bei ungeplanten Wiener-Linien-Störungen sinnvoll – nicht bei geplanten
  // Bauarbeiten oder Aufzugsmeldungen. Die Bestätigung wird ausdrücklich von
  // Wiener Linien ausgestellt, nicht von öffi.at (daher externer Link + Hinweis).
  // Effektiver Status (ADR-0035) statt rohem `d.status`, und nur „Aktiv":
  // StatusChip zeigt eine abgelaufene, noch nicht importseitig beendete
  // Meldung bereits als „Beendet", eine mit Beginn in der Zukunft als
  // „Geplant" — in beiden Fällen gibt es (noch) nichts zu bestätigen.
  const isActive = $derived(displayStatus(d) === 'active')
  const eligible = $derived(d.provider === 'wiener-linien' && d.kind === 'disruption' && isActive)

  // In-App-Bestätigungszähler (ADR-0012, oeffi-api) – additiv zum externen
  // WL-Link, für jeden Provider, solange die Meldung aktiv ist. Nicht bei
  // Bauarbeiten, geplanten Meldungen und Aufzugswartungen (#lib/stillAffects.ts).
  const confirmable = $derived(isActive && stillAffectsApplies(d))
  const storageKey = $derived(`${CONFIRMED_PREFIX}${d.id}`)

  function alreadyConfirmedLocally(): boolean {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(storageKey) === '1'
    } catch {
      // localStorage kann in restriktiven Kontexten (Privacy Mode) werfen
      return false
    }
  }

  let confirmed = $state(alreadyConfirmedLocally())
  let localCount = $state<number | null>(null)
  const displayCount = $derived(localCount ?? d.confirmation_count)
  let submitting = $state(false)
  let errorMsg = $state<string | null>(null)

  async function confirm() {
    if (confirmed || submitting || !confirmable) return
    submitting = true
    errorMsg = null
    try {
      const res = await confirmDisruption(d.id)
      localCount = res.confirmationCount
      confirmed = true
      try {
        localStorage.setItem(storageKey, '1')
      } catch {
        // Bestätigung bleibt für diese Sitzung wirksam, auch wenn sie nicht persistiert werden kann.
      }
    } catch (e) {
      errorMsg =
        isConfirmationError(e) && e.status === 429
          ? t('confirmation.inAppRateLimited')
          : t('confirmation.inAppError')
    } finally {
      submitting = false
    }
  }
</script>

{#if confirmable}
  <!-- Primäre Aktion (Redesign V2, Seite 2 "Aktionsbereich") — deshalb
       zuerst und als gefüllter, nicht umrandeter Button; die externe
       WL-Bestätigung darunter bleibt sekundär (outline). -->
  <div class="flex items-center gap-2 flex-wrap py-1">
    <!-- kein `aria-pressed` — das ist ein normaler
         (einmaliger) Aktions-Button, kein Toggle/Switch ("Betrifft
         mich noch" ist ein normaler Button, keine Notification-Funktion).
         `disabled` nach der Bestätigung plus der geänderte Label-Text/Icon
         reichen aus, um den einmaligen, nicht umkehrbaren Zustand auch für
         Screenreader korrekt zu vermitteln. -->
    <Button
      onclick={confirm}
      disabled={confirmed || submitting}
      variant={confirmed ? 'secondary' : 'default'}
      class="w-full sm:w-auto"
    >
      {#if confirmed}
        <CheckIcon data-icon="inline-start" aria-hidden="true" />
      {/if}
      {confirmed ? t('confirmation.inAppDone') : t('confirmation.inAppCta')}
    </Button>
    <span class="text-xs text-muted-foreground">
      {t(displayCount === 1 ? 'confirmation.inAppCountOne' : 'confirmation.inAppCount', { count: displayCount })}
    </span>
  </div>
  {#if errorMsg}
    <p class="text-xs text-destructive" role="alert">{errorMsg}</p>
  {/if}
{/if}

{#if eligible}
  <div class="flex flex-col gap-1.5 items-start py-1">
    <Button
      href="https://helpcenter.wienerlinien.at/s/stoerungsbestaetigung?language=de"
      target="_blank"
      rel="noopener nofollow"
      variant="outline"
      class="w-full sm:w-auto"
    >
      {t('confirmation.cta')}
      <ArrowUpRightIcon data-icon="inline-end" aria-hidden="true" />
      <span class="sr-only">{t('a11y.externalLink')}</span>
    </Button>
    <p class="text-xs text-muted-foreground">{t('confirmation.note')}</p>
  </div>
{/if}
