<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Quellenvermerk unter dem Meldungstext für Anbieter, deren Text wörtlich
  übernommen wird — heute die ÖBB (unsereoebb.at, oeffi-api ADR-0042, siehe
  /lizenzen). Mit Link zur Originalmeldung, wenn die API `source_url` liefert;
  ohne (z. B. ältere API) steht der Vermerk trotzdem. Dazu ein Link auf die
  Betreiberseite.
-->
<script lang="ts">
  import { cityHref } from '#lib/site/current.js'
  import ExternalLink from '@lucide/svelte/icons/external-link'
  import * as Marker from '#lib/components/ui/marker/index.js'
  import { t } from '#lib/i18n/index.js'
  import type { Disruption } from '#lib/types/index.js'
  import { safeSourceUrl } from '#lib/sourceUrl.js'
  import { operatorPath } from '#lib/operatorPage.js'

  let { d }: { d: Disruption } = $props()

  // Nur https, unabhängig von der API-Prüfung.
  const sourceUrl = $derived(safeSourceUrl(d.source_url))
</script>

<!-- Fußzeile der Meldungskarte (shadcn Marker). Für die Wiener Linien nur
     der Name der Quelle, für die ÖBB mit Link zur Originalmeldung. -->
{#if d.provider === 'oebb'}
  <Marker.Root>
    <Marker.Icon><ExternalLink /></Marker.Icon>
    <Marker.Content>
      {t('disruption.sourceOebb')}{#if sourceUrl}
        · <a href={sourceUrl} target="_blank" rel="nofollow noopener noreferrer" class="text-link underline inline-flex items-center gap-1"
          >{t('disruption.sourceOriginal')}</a
        >{/if}
      · <a href={cityHref(operatorPath(d.operator.slug))} class="text-link underline">{t('disruption.allFromOperator', { name: d.operator.name })}</a>
    </Marker.Content>
  </Marker.Root>
{:else if d.provider === 'wiener-linien'}
  <Marker.Root>
    <Marker.Icon><ExternalLink /></Marker.Icon>
    <Marker.Content>
      {t('disruption.source')}
      · <a href={cityHref(operatorPath(d.operator.slug))} class="text-link underline">{t('disruption.allFromOperator', { name: d.operator.name })}</a>
    </Marker.Content>
  </Marker.Root>
{/if}
