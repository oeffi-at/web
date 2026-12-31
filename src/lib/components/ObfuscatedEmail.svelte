<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  ObfuscatedEmail.svelte — baut den mailto:-Link erst im Browser zusammen.
  `onMount` läuft laut Svelte-Doku nie beim serverseitigen Rendering, nur
  nach der Hydration im Client — im ausgelieferten HTML
  steht dadurch nie eine zusammensetzbare Adresse, nur die ohnehin schon
  verschleierte Textvariante als Fallback für Seitenquelltext-Scraper.
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import { mailAddress } from '#lib/reportProblem.js'

  let { user, domain }: { user: string; domain: string } = $props()
  let href = $state<string | null>(null)

  onMount(() => {
    href = `mailto:${mailAddress(user, domain)}`
  })
</script>

{#if href}
  <a {href}>{user}@{domain}</a>
{:else}
  <span>{user}[at]{domain}</span>
{/if}
