<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import MapPin from '@lucide/svelte/icons/map-pin'
  import { NOTICE_GROUP_META } from '#lib/noticeGroups.js'
  import { t } from '#lib/i18n/index.js'
  import type { NoticeType } from '#lib/noticeTypes.js'
  let { type, showLabel = false, decorative = false, mutedLabel = false, stopNotice = false }: {
    type: NoticeType
    showLabel?: boolean
    decorative?: boolean
    /** Name grau statt in der Farbe der Meldungsart (nur das Symbol farbig). */
    mutedLabel?: boolean
    /**
     * Haltestellenhinweis, der zu einer Meldung gehört (#lib/stopNotices.ts,
     * isAttachedStopNotice): Er ist nur der Anzeigertext, nicht selbst die
     * Störung, und trägt deshalb weder das Symbol noch den Namen von `type`.
     */
    stopNotice?: boolean
  } = $props()
  const meta = $derived(NOTICE_GROUP_META[type])
  const Icon = $derived(stopNotice ? MapPin : meta.Icon)
  const label = $derived(stopNotice ? t('noticeTypeLabel.stopNotice') : meta.itemLabel())
  const color = $derived(stopNotice ? 'var(--muted-foreground)' : `var(${meta.accentVar ?? '--destructive'})`)
</script>
<span class="relative inline-flex shrink-0 items-center gap-1.5 text-xs" style:color={color}>
  <Icon class="size-4 shrink-0 icon-tint" aria-hidden="true" />
  {#if showLabel}<span class={mutedLabel ? 'text-muted-foreground' : undefined}>{label}</span>{:else if !decorative}<span class="sr-only">{label}</span>{/if}
</span>
