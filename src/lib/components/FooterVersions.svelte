<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  App- und API-Version in der Fußzeile (früher auf /status, das jetzt auf die
  externe Statusseite weiterleitet). Die App-Version ist eingebacken
  (package.json), die API-Version kommt aus GET /v1/context. Die Startseite
  pollt /context ohnehin (stores/live.ts); auf allen anderen Seiten fragt die
  Fußzeile einmal selbst nach. Schlägt das fehl, steht nur die App-Version da.
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import { get } from 'svelte/store'
  import { context } from '#lib/stores/live.js'
  import { fetchContext } from '#lib/api/context.js'
  import { t } from '#lib/i18n/index.js'
  import pkg from '../../../package.json'

  onMount(() => {
    if (get(context)) return
    fetchContext()
      .then((ctx) => { if (!get(context)) context.set(ctx) })
      .catch(() => { /* still: die Fußzeile zeigt dann nur die App-Version */ })
  })

  const apiVersion = $derived($context?.api_version ?? null)
</script>

<p class="mt-2 tabular-nums">
  {apiVersion
    ? t('footer.versionLine', { appVersion: pkg.version, apiVersion })
    : t('footer.versionLineUnknownApi', { appVersion: pkg.version })}
</p>
