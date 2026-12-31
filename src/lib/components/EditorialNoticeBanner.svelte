<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import Info from '@lucide/svelte/icons/info'
  import { t } from '#lib/i18n/index.js'
  import type { EditorialNotice } from '#lib/types/index.js'

  import * as Avatar from "#lib/components/ui/avatar/index.js";
  import * as Bubble from "#lib/components/ui/bubble/index.js";
  import * as Message from "#lib/components/ui/message/index.js";
  import pkg from '../../../package.json'

  let { notices }: { notices: EditorialNotice[] } = $props()

  // Reihenfolge kommt bereits sortiert vom Backend (created_at aufsteigend,
  // siehe listActiveEditorialNotices in oeffi-api) — keine eigene Sortierung/
  // Priorisierung hier.
</script>

<!--
  Nur `notice.text` (Klartext) wird gerendert, nie `notice.text_html` via
  `{@html}` — Regel "keine HTML-Injektion; Text standardmäßig als
  Plaintext behandeln". Svelte escaped Interpolationen automatisch, das
  Backend sanitisiert `text_html` zwar bereits, aber Rich-Text ist hier
  bewusst nicht Teil der Darstellung.

  Ein einzelner role="status"-Container um alle gleichzeitig aktiven
  Hinweise statt eines Live-Bereichs pro Eintrag — verhindert konkurrierende
  Screenreader-Ansagen, wenn mehrere Hinweise gleichzeitig erscheinen.
  role="alert" bleibt echten Fehler-/Destructive-Zuständen vorbehalten (siehe
  ui/alert/alert.svelte); editorial notices sind informativ, nicht dringend.
-->
{#if notices.length > 0}
<Message.Root role="status" aria-label={t('editorialNotice.regionLabel')}>
{#each notices as notice (notice.id)}
 <Message.Avatar>
  <Avatar.Root>
   <Avatar.Image src="/favicon.svg?=v{pkg.version}" alt="@Avatar {t('editorialNotice.regionLabel')}" />
   <Avatar.Fallback><Info class="size-3.5 mt-0.5 shrink-0" aria-hidden="true" /></Avatar.Fallback>
  </Avatar.Root>
 </Message.Avatar>
 <Message.Content>
  <Bubble.Root variant="tinted">
   <Bubble.Content>
    {#if notice.title}<p><strong>{`${notice.title}: `}</strong></p>{/if}
    {notice.text}
  </Bubble.Content>
  </Bubble.Root>
  <Message.Footer>
    <div>{t('editorialNotice.regionLabel')}</div>
  </Message.Footer>
 </Message.Content>
 {/each}
</Message.Root>
{/if}
