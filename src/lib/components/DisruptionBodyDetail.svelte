<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  DisruptionBodyDetail.svelte — DisruptionBody plus nachgeladener Verlauf.

  Die Listen-API (`GET /v1/disruptions`) liefert bewusst kein `updates`, nur
  die Detailroute tut das. In der aufgeklappten Listenzeile stand deshalb zwar
  ein fettes "Update"-Label, aber kein Verlauf und nicht einmal ein Auszug
  davon — der Nutzer konnte nicht erkennen, WAS daran neu ist.

  Geladen wird erst, wenn `load` true wird (auf der Startseite: sobald die
  Zeile das erste Mal angetippt wurde). Das Mounten taugt als Signal nicht:
  bits-ui haelt den `Accordion.Content` auch im geschlossenen Zustand im DOM
  und blendet ihn nur aus (AccordionContentState rendert unbedingt, `open`
  steuert lediglich `hidden`/Styles) — ein Abruf beim Mounten waere also ein
  Request pro Listeneintrag statt pro geoeffneter Zeile.

  Bis die Antwort da ist (und wenn sie ausbleibt) steht hier genau das, was
  die Liste ohnehin schon kennt — kein Skeleton, kein Umspringen des Layouts.
-->
<script lang="ts">
  import DisruptionBody from './DisruptionBody.svelte'
  import { fetchDisruption } from '#lib/api/disruptions.js'
  import type { Disruption, DisruptionDetail } from '#lib/types/index.js'

  let { d, load = true }: { d: Disruption; load?: boolean } = $props()

  let detail = $state<DisruptionDetail | null>(null)
  let requested = false

  $effect(() => {
    if (!load || requested) return
    requested = true
    void (async () => {
      try {
        const loaded = await fetchDisruption(d.id)
        // Nur uebernehmen, solange es dieselbe Meldung ist — ein Filterwechsel
        // waehrend des Ladens kann die Zeile ausgetauscht haben.
        if (loaded && loaded.id === d.id) detail = loaded
      } catch (e) {
        // Rein progressive Anreicherung: schlaegt der Nachladeversuch fehl,
        // bleibt der bereits angezeigte Listeneintrag stehen. Keine
        // Fehlermeldung — es fehlt nichts, was vorher da war.
        console.error('detail enrichment failed:', e)
      }
    })()
  })
</script>

<DisruptionBody d={detail ?? d} />
