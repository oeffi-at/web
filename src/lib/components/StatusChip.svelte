<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  StatusChip.svelte — farbiger Punkt + Label für Aktiv/Geplant/Beendet
  (Mockup 4, 5, 7). Nimmt wahlweise eine Disruption (leitet den Zustand
  selbst über displayStatus() ab) oder einen expliziten DisplayStatus, damit
  sich der Chip auch dort verwenden lässt, wo der Zustand schon anderweitig
  berechnet wurde (z. B. gruppenweise wie group.meta.destructive es heute
  auf der Startseite tut).
-->
<script lang="ts">
  import { displayStatus, type DisplayStatus } from '#lib/disruptionLifecycle.js'
  import type { Disruption } from '#lib/types/index.js'
  import { t } from '#lib/i18n/index.js'

  interface Props {
    d?: Disruption
    status?: DisplayStatus
    now?: number
  }
  let { d, status, now }: Props = $props()

  const resolved = $derived<DisplayStatus>(status ?? (d ? displayStatus(d, now) : 'active'))

  const DOT_CLASS: Record<DisplayStatus, string> = {
    active: 'bg-destructive',
    planned: 'bg-muted-foreground/60',
    ended: 'bg-success',
  }
  const TEXT_CLASS: Record<DisplayStatus, string> = {
    active: 'text-destructive',
    planned: 'text-muted-foreground',
    ended: 'text-muted-foreground',
  }
  const LABEL_KEY: Record<DisplayStatus, string> = {
    active: 'status.active',
    planned: 'status.planned',
    ended: 'status.ended',
  }
</script>

<span class="inline-flex items-center gap-1 text-xs font-medium {TEXT_CLASS[resolved]}">
  <span class="size-1.5 rounded-full inline-block {DOT_CLASS[resolved]}" aria-hidden="true"></span>
  {t(LABEL_KEY[resolved])}
</span>
