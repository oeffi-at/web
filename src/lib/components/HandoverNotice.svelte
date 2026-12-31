<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Kurzer Hinweis nach dem Umzug der gespeicherten Daten von der früheren
  Adresse (#lib/site/handoverClient.ts). Erscheint einmal, direkt nach der
  Übernahme, und verschwindet beim Schließen oder beim nächsten Laden.
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import X from '@lucide/svelte/icons/x'
  import { t } from '#lib/i18n/index.js'
  import { consumeHandoverNotice } from '#lib/site/handoverClient.js'

  let visible = $state(false)
  onMount(() => {
    visible = consumeHandoverNotice()
  })
</script>

{#if visible}
  <div role="status" class="mt-3">
    <div class="flex items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm">
      <p class="min-w-0 flex-1">{t('handover.notice')}</p>
      <button type="button" class="-m-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground" aria-label={t('handover.close')} onclick={() => (visible = false)}>
        <X class="size-4" aria-hidden="true" />
      </button>
    </div>
  </div>
{/if}
