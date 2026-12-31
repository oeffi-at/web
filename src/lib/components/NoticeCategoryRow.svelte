<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Kompakte, klickbare Zusammenfassungszeile für eine nicht-akute
  Meldungsart auf der Startseite ("Weitere Meldungen") — bewusst eine
  eigene, kleine Komponente statt SectionHeader.svelte um einen `onclick`
  erweitert: SectionHeader wird an anderer Stelle weiterhin nicht-klickbar
  mit einem eigenen `action`-Snippet verwendet, das selbst interaktive
  Inhalte tragen kann — würde SectionHeader selbst zum <button>, entstünde
  dort ein verschachteltes Klickziel. Diese Komponente ist darum immer genau
  EIN <button>, der Chevron rein dekorativ (aria-hidden).

  `accentVar` (aus NOTICE_GROUP_META, layout.css'
  --notice-*-Tokens) gibt jeder Meldungsart einen eigenen, gedämpften Farbton
  statt eines neutral-grauen Icons — Rot bleibt exklusiv für Akut/Betroffen
  (kommt nie über diese Komponente, `acute` hat kein accentVar). Per
  inline-`style` statt dynamischer Tailwind-Klasse: eine zur Laufzeit aus
  `accentVar` zusammengesetzte Klasse wie `bg-notice-${type}` würde Tailwinds
  statischer Quelltext-Analyse entgehen und nie generiert werden.
-->
<script lang="ts">
  import NoticeTypeIcon from './NoticeTypeIcon.svelte'
  import type { NoticeType } from '#lib/noticeTypes.js'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'

  interface Props {
    label: string
    count: number
    type: NoticeType
    onclick: () => void
    /** CSS-Custom-Property-Name (z. B. '--notice-construction'), siehe
        NoticeGroupMeta.accentVar. `undefined` lässt das Icon neutral. */
    accentVar?: string
  }
  let { label, count, type, onclick, accentVar }: Props = $props()

  const iconStyle = $derived(
    accentVar
      ? `background-color: color-mix(in srgb, var(${accentVar}) 18%, transparent); color: var(${accentVar});`
      : undefined,
  )
</script>

<button
  type="button"
  {onclick}
  class="flex items-center gap-3 w-full min-h-12 px-3 py-2.5 text-sm bg-transparent border-b border-border/60
         cursor-pointer text-left hover:bg-muted/50 transition-colors
         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
>
  <span
    class="flex items-center justify-center size-8 rounded-full shrink-0 {accentVar ? '' : 'bg-muted text-muted-foreground'}"
    style={iconStyle}
  >
    <NoticeTypeIcon {type} decorative />
  </span>
  <span class="flex-1 min-w-0 font-medium truncate">{label}</span>
  <span class="flex items-center gap-1 text-muted-foreground shrink-0 font-medium">
    {count}
    <ChevronRight class="size-4" aria-hidden="true" />
  </span>
</button>
