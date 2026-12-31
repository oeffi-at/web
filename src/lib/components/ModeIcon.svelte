<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { MODE_ICON, type ModeBucket } from '#lib/lineModes.js'

  interface Props {
    bucket: ModeBucket
    class?: string
  }

  let { bucket, class: className = 'size-3.5' }: Props = $props()

  const Icon = $derived(MODE_ICON[bucket])
</script>

<Icon class={className} aria-hidden="true" />
