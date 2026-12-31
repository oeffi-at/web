<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import { page } from '$app/state'
  import { t } from '#lib/i18n/index.js'
  import { reportContext, reportEmail, loadContact, type Contact } from '#lib/reportProblem.js'
  import { currentCity } from '#lib/site/current.js'
  import ObfuscatedEmail from './ObfuscatedEmail.svelte'
  let contact = $state<Contact | null>(null)
  onMount(async () => { contact = await loadContact() })
  const context = $derived(reportContext(page.url.searchParams.get('meldung'), currentCity()))
  const href = $derived(contact ? reportEmail(contact, t('support.emailSubject'),
    t('support.emailBody') + t('support.emailContext', { url: context.url })
      + (context.id ? '\n' + t('support.emailIncident', { id: context.id }) : '')) : '/impressum')
</script>
<div class="space-y-3">
  <p>{t('support.reportBody')}</p>
  <p class="text-sm text-muted-foreground">{t('support.reportPrivacy')}</p>
  <p class="text-sm">{t('support.recipient')}: {#if contact}<ObfuscatedEmail user={contact.user} domain={contact.domain} />{:else}<a href="/impressum" class="text-link underline">{t('footer.imprint')}</a>{/if}</p>
  <a href="/datenschutz#kontaktaufnahme" class="text-link underline">{t('support.privacy')}</a>
  <div><a {href} class="inline-flex min-h-11 items-center rounded-lg bg-primary text-primary-foreground px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{t('support.emailAction')}</a></div>
</div>
