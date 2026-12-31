<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  TranslationBadge.svelte — kompakter, neutraler Herkunftshinweis, sobald eine
  Störung in der englischen UI als Maschinenübersetzung angezeigt wird
  (oeffi-api ADR-0034). Sichtbarer Text statt nur Icon/Tooltip, bewusst kein
  Warn-Design: die Übersetzung ist keine Störung, nur ihre Herkunft soll
  erkennbar sein. Das Icon ist rein ergänzend.
-->
<script lang="ts">
  import Languages from '@lucide/svelte/icons/languages'
  import { translationBadgeKey } from '#lib/disruptionLocalization.js'
  import type { TranslationProvenance } from '#lib/types/index.js'
  import { t } from '#lib/i18n/index.js'

  let { provenance }: { provenance: Pick<TranslationProvenance, 'review_status'> } = $props()
</script>

<span
  class="inline-flex items-center gap-1 shrink-0 rounded-full border border-border px-1.5 py-px
         text-[11px] font-medium leading-4 text-muted-foreground whitespace-nowrap"
>
  <Languages class="size-3" aria-hidden="true" />
  {t(translationBadgeKey(provenance))}
</span>
