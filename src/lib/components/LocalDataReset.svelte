<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  LocalDataReset.svelte — macht die im Datenschutztext beschriebene
  Löschmöglichkeit für lokal gespeicherte Daten (siehe localData.ts)
  überprüfbar. Zweistufig statt eines Bestätigungsdialogs: es gibt kein
  AlertDialog in `ui/`, eine neue Abhängigkeit nur für diesen einen Button
  wäre unverhältnismäßig. `not-prose`, weil die Seite in einem
  Tailwind-Typography-Wrapper liegt (siehe (site)/(pages)/+layout.svelte) —
  Buttons sollen ihre eigenen Klassen behalten statt Prose-Defaults zu erben.
  Texte über i18n, weil die Komponente auch auf „Mein öffi“ (/einstellungen) sitzt.
-->
<script lang="ts">
  import { clearLocalData } from '#lib/localData.js'
  import { t } from '#lib/i18n/index.js'

  let confirming = $state(false)
  let done = $state(false)

  function handleConfirm() {
    clearLocalData()
    done = true
    confirming = false
    location.reload()
  }
</script>

<div class="not-prose rounded-lg border border-border p-5">
  {#if done}
    <p class="text-sm text-muted-foreground">{t('localData.done')}</p>
  {:else if confirming}
    <p class="text-sm mb-3">{t('localData.confirm')}</p>
    <div class="flex gap-2">
      <button
        type="button"
        onclick={handleConfirm}
        class="h-9 px-3 rounded-lg text-sm font-medium cursor-pointer border-none
               bg-destructive/10 text-destructive hover:bg-destructive/20
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >{t('localData.delete')}</button>
      <button
        type="button"
        onclick={() => (confirming = false)}
        class="h-9 px-3 rounded-lg text-sm font-medium cursor-pointer border-none
               bg-control text-muted-foreground hover:text-foreground
               focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >{t('localData.cancel')}</button>
    </div>
  {:else}
    <button
      type="button"
      onclick={() => (confirming = true)}
      class="h-9 px-3 rounded-lg text-sm font-medium cursor-pointer border-none
             bg-control text-muted-foreground hover:text-foreground
             focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >{t('localData.button')}</button>
  {/if}
</div>
