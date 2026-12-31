<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import Info from '@lucide/svelte/icons/info'
  import { t } from '#lib/i18n/index.js'
  let { section }: { section: string } = $props()
</script>
<a href={`/hilfe/${section}`} class="inline-flex min-h-11 items-center gap-1 text-xs text-link underline underline-offset-2 rounded focus-visible:outline-2 focus-visible:outline-ring">
  <Info class="size-3.5" aria-hidden="true" />{t('support.learnMore')}
</a>
