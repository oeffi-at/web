<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import Wrench from '@lucide/svelte/icons/wrench'
  import { t, getLocale } from '#lib/i18n/index.js'
  import { formatNoticeWindow } from '#lib/statusNoticeTime.js'
  import type { StatusNotice } from '#lib/api/status-notices.js'

  let { notices, now }: { notices: StatusNotice[]; now: Date } = $props()

  const labels = $derived({
    today: t('statusNotice.today'),
    tomorrow: t('statusNotice.tomorrow'),
    range: t('statusNotice.range'),
    until: t('statusNotice.until'),
    from: t('statusNotice.from'),
  })
</script>

<!--
  Wartungen von status.öffi.at (RSS-Feed). Nur Klartext, nie als HTML:
  Titel und Text kommen aus einem fremden System.
  role="status" wie beim redaktionellen Hinweis — informativ, nicht dringend.
-->
{#if notices.length > 0}
  <section role="status" aria-label={t('statusNotice.regionLabel')} class="mt-3 flex flex-col gap-2">
    {#each notices as notice (notice.id)}
      {@const timeText = formatNoticeWindow(notice, now, getLocale(), labels)}
      <div class="flex gap-3 rounded-xl border border-link/30 bg-link/5 px-5 py-3 text-sm">
        <Wrench class="size-4 mt-0.5 shrink-0 text-link" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <p class="text-xs font-semibold text-muted-foreground">
            {notice.phase === 'active' ? t('statusNotice.maintenanceActive') : t('statusNotice.maintenancePlanned')}{#if timeText}{' · '}<span class="tabular-nums">{timeText}</span>{/if}
          </p>
          <p class="font-semibold text-foreground mt-0.5">{notice.title}</p>
          {#if notice.text}<p class="mt-0.5 whitespace-pre-line text-foreground/90">{notice.text}</p>{/if}
          <a href={notice.url} class="mt-1 inline-flex min-h-6 items-center text-link underline underline-offset-2 hover:no-underline">
            {t('statusNotice.more')}
          </a>
        </div>
      </div>
    {/each}
  </section>
{/if}
