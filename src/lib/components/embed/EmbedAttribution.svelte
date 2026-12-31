<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Quellenvermerk + Link auf die Lizenz-/Nutzungsseite in der Fußzeile aller
  Einbett-Stile. Vermerk und öffi-Link sind laut Nutzungsbedingungen
  (/lizenzen#einbettungen) nicht entfernbar — die Fußzeilen der Stile brechen
  deshalb um statt abzuschneiden.
-->
<script lang="ts">
  import { t } from '#lib/i18n/index.js'

  interface Props {
    licenseHref: string
    /** Zusätzlicher Quellenvermerk, z. B. ÖBB, wenn deren Meldungen angezeigt werden. */
    extra?: string | null
  }
  let { licenseHref, extra = null }: Props = $props()
</script>

<!-- Teile einzeln umbrechbar, damit auch in schmalen iframes alles sichtbar bleibt. -->
<span class="attribution"><span>{t('embed.attribution')}</span>{#if extra}{' '}<span>· {extra}</span>{/if} <span>· <a href={licenseHref} target="_blank" rel="noopener">{t('embed.licenseLink')}</a></span></span>

<style>
  .attribution {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  /* Nur „· Lizenzen" bleibt zusammen; Quellentexte dürfen in schmalen iframes umbrechen. */
  .attribution > span:last-child {
    white-space: nowrap;
  }
  .attribution a {
    color: inherit;
    font-weight: inherit;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
</style>
