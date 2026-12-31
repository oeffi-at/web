<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  NoticeRow.svelte — die Listenzeile aus Mockup 1/6/7: Statusdot ·
  Linien-Badges (max. 4 + "+N", ÖBB-Fallback ohne Linienbezug) · Titel ·
  optional eine Beschreibungszeile (Mockup 1 zeigt sie bereits im
  eingeklappten Zustand, nicht erst nach dem Aufklappen) · rechts/darunter
  ein Meta-Slot für Zeit/Update/Bestätigungen o. Ä.

  Rendert nur den *Inhalt* einer Zeile — kein eigener Rahmen, kein Chevron:
  auf der Startseite/im Archiv steckt das in einem `Accordion.Trigger`
  (Chevron kommt von dort automatisch), auf der Karte in einem eigenen
  `<button>`. Das Meta-Slot bleibt bewusst ein Snippet statt fester Props:
  was in der zweiten Zeile steht, unterscheidet sich fachlich zwischen den
  Seiten (Startseite: Update-Indikator + Bestätigungen, Archiv/Karte:
  Zeitpunkt) — siehe Analyse im Umsetzungsplan.
-->
<script lang="ts">
  import NoticeTypeIcon from '#lib/components/NoticeTypeIcon.svelte'
  import { noticeType } from '#lib/noticeTypes.js'

  import type { Snippet } from 'svelte'
  import LineBadge from './LineBadge.svelte'
  import type { Disruption } from '#lib/types/index.js'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    d: Disruption
    /** Punktfarbe bei aktiven Meldungen — rot nur für tatsächlich
        beeinträchtigende Meldungsarten (group.meta.destructive), sonst
        gedämpft. Beendete Meldungen sind immer grau, unabhängig davon. */
    destructive?: boolean
    maxLines?: number
    /** Kurzbeschreibung unter dem Titel (Mockup 1) — weggelassen, wenn leer
        (z. B. Aufzugsmeldungen ohne Fließtext). */
    description?: string
    meta: Snippet
  }
  let { d, destructive = true, maxLines = 4, description, meta }: Props = $props()

  const lines = $derived(d.impacts.map(i => i.line).filter((l): l is string => l !== null))
</script>

<div class="mt-1 shrink-0">
  <span
    class="size-2 rounded-full inline-block {
      d.status === 'deleted' ? 'bg-muted-foreground' :
      destructive             ? 'bg-destructive' :
                                 'bg-muted-foreground/60'
    }"
    aria-hidden="true"
  ></span>
  <span class="sr-only">{d.status === 'deleted' ? t('status.ended') : t('status.active')}</span>
</div>
<NoticeTypeIcon type={noticeType(d)} />
<div class="flex-1 min-w-0 flex flex-col gap-1 text-left">

  <!-- Linien-Badges und Titel teilen sich eine Zeile (zu viele nebeneinanderliegende chipartige Elemente) — die Badges
       bleiben eckig (rounded-[3px]) und damit optisch klar von den runden
       Filter-Pills getrennt. -->
  <div class="flex flex-wrap items-start gap-x-1.5 gap-y-1">
    {#if lines.length > 0}
      <span class="flex items-center gap-1 shrink-0">
        {#each lines.slice(0, maxLines) as line (line)}
          <LineBadge {line} size="sm" />
        {/each}
        {#if lines.length > maxLines}
          <span class="text-xs text-muted-foreground self-center">+{lines.length - maxLines}</span>
        {/if}
      </span>
    {:else if d.provider === 'oebb'}
      <span
        class="inline-flex items-center justify-center px-1.5 font-bold leading-none shrink-0
               h-[22px] min-w-[26px] text-xs rounded-[3px]"
        style="background-color: #e2001a; color: #ffffff;"
      >
        ÖBB
      </span>
    {/if}
    <span class="flex-1 min-w-0 text-[15px] font-medium leading-snug">{d.title}</span>
  </div>

  {#if description}
    <p class="text-xs text-muted-foreground line-clamp-2">{description}</p>
  {/if}

  {@render meta()}

</div>
