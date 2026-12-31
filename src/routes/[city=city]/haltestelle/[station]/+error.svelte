<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { page } from '$app/state'
  import ErrorPage from '#lib/components/ErrorPage.svelte'
  import { t } from '#lib/i18n/index.js'
</script>

<ErrorPage
  title={page.status === 404 ? t('monitor.stationNotFoundTitle') : undefined}
  description={page.status === 404 ? t('monitor.stationNotFoundText') : undefined}
  kind={page.status === 503 ? 'api' : 'server'}
/>
