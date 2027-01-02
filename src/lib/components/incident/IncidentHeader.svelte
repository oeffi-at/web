<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  IncidentHeader.svelte.

  Kopfblock der Störungsdetailseite: Linienbadges, Titel, Status, Kategorie,
  "Aktualisiert vor X". Aus stoerung/[id]/+page.svelte herausgezogen (war
  dort ein anonymer <div>-Block), damit die Seite selbst kürzer und der
  Kopfblock isoliert lesbar bleibt.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import NoticeTypeIcon from '#lib/components/NoticeTypeIcon.svelte'
  import { noticeType } from '#lib/noticeTypes.js'
  import { isAttachedStopNotice } from '#lib/stopNotices.js'

  import LineBadge from '#lib/components/LineBadge.svelte'
  import StatusChip from '#lib/components/StatusChip.svelte'
  import { Badge } from '#lib/components/ui/badge/index.js'
  import { lineHref } from '#lib/linePage.js'
  import { formatRelative } from '#lib/i18n/datetime.js'
  import { t, getLocale } from '#lib/i18n/index.js'
  import { categoryLabel } from '#lib/categoryLabel.js'
  import type { Disruption } from '#lib/types/index.js'
  import type { DisplayStatus } from '#lib/disruptionLifecycle.js'
  import type { LocalizedDisruption } from '#lib/disruptionLocalization.js'

  interface Props {
    /** Linien ohne Linienseite (S-Bahn u. a.) — ihr Badge bleibt ohne Link. */
    linesWithoutPage?: ReadonlySet<string>
    d: Disruption
    /** Sichtbare Sprache (disruptionLocalization.ts) — Titel kommt von hier, nie gemischt mit dem Text. */
    view: LocalizedDisruption
    lines: string[]
    /** Titel des Vorfalls ohne Linienpräfix (oeffi-api ADR-0047), nur deutsch; ersetzt dann den Meldungstitel. */
    incidentTitle?: string | null
    /** Status des Vorfalls statt der einzelnen Meldung. */
    status?: DisplayStatus
    /** Überschrift der Seite (1) oder der rechten Spalte auf der Startseite (2). */
    level?: 1 | 2
  }
  let { d, view, lines, linesWithoutPage = new Set(), incidentTitle = null, status, level = 1 }: Props = $props()
  const category = $derived(categoryLabel(d.category, getLocale()))

</script>

<div class="space-y-1.5">
  {#if lines.length > 0}
    <div class="flex flex-wrap gap-1">
      {#each lines as line}
        <LineBadge {line} size="md" href={cityHref(lineHref(line, linesWithoutPage))} />
      {/each}
    </div>
  {/if}
  {#if incidentTitle}
    <svelte:element this={`h${level}`} class="text-xl sm:text-2xl font-bold leading-snug" lang="de">{incidentTitle}</svelte:element>
  {:else}
    <svelte:element this={`h${level}`} class="text-xl sm:text-2xl font-bold leading-snug" lang={view.lang === 'de' ? 'de' : 'en'}>{view.title}</svelte:element>
  {/if}
  <p class="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
    <NoticeTypeIcon type={noticeType(d)} stopNotice={isAttachedStopNotice(d)} showLabel />
    <StatusChip {d} {status} />
    <Badge variant="outline" class="text-xs" lang={category.lang} title={t('disruption.infoCategory')}>{category.text}</Badge>
    <span>{t('disruption.updatedRelative', { time: formatRelative(d.last_changed_at) })}</span>
  </p>
</div>
