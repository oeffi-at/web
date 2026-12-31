<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  IncidentActions.svelte.

  Aktionsspalte der Störungsdetailseite: "Betrifft mich noch" (normaler
  Button, siehe DisruptionConfirmationCta.svelte — kein Toggle, keine
  Notification-Semantik) + Teilen. Nutzt die `panel`-Utility aus Phase 1
  statt des bisher hier wie überall sonst wiederholten
  "rounded-xl border p-4".
-->
<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import Share2 from '@lucide/svelte/icons/share-2'
  import Check from '@lucide/svelte/icons/check'
  import DisruptionConfirmationCta from '#lib/components/DisruptionConfirmationCta.svelte'
  import type { Disruption } from '#lib/types/index.js'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    d: Disruption
    canonical: string
    /** Der gerade angezeigte Titel (Übersetzung oder deutsches Original) —
        die URL bleibt immer die kanonische. */
    shareTitle: string
  }
  let { d, canonical, shareTitle }: Props = $props()

  // Self-enthalten statt eines onShare-Callbacks nach oben: das
  // Kopiert-Feedback (Fallback ohne navigator.share) gehört zum Button
  // selbst, nicht in den Seiten-State der aufrufenden Route.
  let shareCopied = $state(false)
  async function share() {
    const shareData = { title: shareTitle, url: canonical }
    try {
      if (navigator.share) await navigator.share(shareData)
      else {
        await navigator.clipboard.writeText(canonical)
        shareCopied = true
        setTimeout(() => (shareCopied = false), 2000)
      }
    } catch {
      // Nutzer hat den Share-Dialog abgebrochen o. Ä. – kein Fehlerzustand nötig.
    }
  }
</script>

<div class="panel space-y-3">
  <p class="section-label text-muted-foreground">{t('disruption.actions')}</p>
  <DisruptionConfirmationCta {d} />
  <Button variant="outline" onclick={share} class="w-full">
    {#if shareCopied}
      <Check class="size-4 mr-1.5" aria-hidden="true" />
      {t('disruption.shareCopied')}
    {:else}
      <Share2 class="size-4 mr-1.5" aria-hidden="true" />
      {t('disruption.share')}
    {/if}
  </Button>
</div>
