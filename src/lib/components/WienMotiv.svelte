<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Wien-Motiv im Kopf der Startseite: Himmel, Skyline mit Riesenrad und
  Stephansdom, davor ein Flexity. Der Stephansdom (136 m) überragt alles, das
  Riesenrad (65 m) ist rund halb so hoch und steht weiter vorne. Reine Dekoration, für Screenreader unsichtbar.

  Der Himmel reicht über die ganze Fensterbreite und hinter den Seitenkopf
  (+layout.svelte) bis an den oberen Rand. `children` steht darüber, auf der
  Achse der Seite. Ist auch das Bild der Android-App.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'

  let { children }: { children: Snippet } = $props()
</script>

<div class="motiv">
  <div class="himmel" aria-hidden="true">
    <svg viewBox="0 0 900 150">
      <defs>
        <g id="wien-motiv-haeuser"><g fill="var(--far)">
      <path transform="translate(0 45) scale(1 .7)" d="M0 150V96h34v-14h30v20h26V74l16-10 16 10v34h30V92h40v58zM330 150V104h26V84h34v24h22V90h30v60zM610 150V98h30V80l18-12 18 12v28h26V92h38v20h30V86h40v24h34V98h56v52z"/>
      </g></g>
      </defs>
      {#each [-1800, -900, 0, 900, 1800] as x (x)}<use href="#wien-motiv-haeuser" {x} />{/each}
      <!-- Donauturm, weit hinten, nur einmal -->
      <path fill="var(--far)" d="M764 150l2.500-98 1-26h1l1 26 2.500 98zM758 48h20l-3.500 9h-13z"/>
      <!-- Riesenrad: 65 m hoch, 15 Waggons -->
      <g stroke="var(--mid)" fill="none">
      <circle cx="262" cy="94" r="48" stroke-width="3"/>
      <circle cx="262" cy="94" r="41" stroke-width="1.300"/>
      <path d="M262 94l-28 56M262 94l28 56" stroke-width="4"/>
      {#each { length: 15 } as _, i (i)}<path d="M262 94v-48" stroke-width="1" transform="rotate({i * 24} 262 94)"/>{/each}
      </g>
      <g fill="var(--wheel)">
      {#each { length: 15 } as _, i (i)}<rect x="-5" y="-4" width="10" height="8" rx="1.500" transform="rotate({i * 24} 262 94) translate(262 46) rotate({-i * 24})"/>{/each}
      </g>
      <g fill="var(--mid)">
      <!-- Stephansdom von Süden: links Heidenturm und Langhaus, Südturm 136 m, rechts Chor -->
      <path d="M526 150V68l5-16 5 16v28h60V84l1.500-8 1.500 8V56l1.500-8 1.500 8V30l1.500-9 1.500 9L609.300-23v-7h1.400v7L615 30l1.500-9 1.500 9v26l1.500-8 1.500 8v28l1.500-8 1.500 8v20h42v46z"/>
      <path d="M340 150v-34h28l8-12h34l8 12h24v34zM470 150v-28h40v-14h34v42zM40 150v-30h44v-16h40v24h34v22zM730 150v-32h36v-12h44v20h50v24z"/>
      </g>
      <path d="M536 97V60h61v37zM624 105V76h32l8 29z" fill="var(--roof)"/>
      <path d="M537 76l6-7 6 7 6-7 6 7 6-7 6 7 6-7 6 7 6-7 5 6M625 90l6-7 6 7 6-7 6 7 6-7 4 5" stroke="var(--light)" stroke-opacity=".55" stroke-width="2" fill="none"/>
      <path d="M537 98l7-13 7 13zM552 98l7-13 7 13zM567 98l7-13 7 13zM582 98l7-13 7 13zM625 106l6-11 6 11zM638 106l6-11 6 11zM651 106l6-11 6 11z" fill="var(--mid)"/>
      <g fill="var(--light)">
      <rect x="352" y="122" width="6" height="9"/>
      <rect x="386" y="112" width="6" height="9"/>
      <rect x="484" y="128" width="6" height="8"/>
      <rect x="522" y="116" width="6" height="9"/>
      <rect x="532" y="116" width="6" height="9"/>
      <rect x="60" y="126" width="6" height="9"/>
      <rect x="98" y="112" width="6" height="9"/>
      <rect x="744" y="124" width="6" height="9"/>
      <rect x="784" y="114" width="6" height="9"/>
      <rect x="796" y="114" width="6" height="9"/>
      </g>
      <path d="M-1800 78H2700" stroke="var(--wire)" stroke-width="1" />
      <g class="bim"><rect x="174" y="92" width="34" height="5" fill="#77737a" rx="1.2"/>
      <rect x="214" y="92" width="24" height="5" fill="#77737a" rx="1.2"/>
      <rect x="268" y="92" width="40" height="5" fill="#77737a" rx="1.2"/>
      <rect x="322" y="92" width="18" height="5" fill="#77737a" rx="1.2"/>
      <rect x="358" y="92" width="12" height="5" fill="#77737a" rx="1.2"/>
      <rect x="398" y="92" width="14" height="5" fill="#77737a" rx="1.2"/>
      <rect x="434" y="92" width="16" height="5" fill="#77737a" rx="1.2"/>
      <rect x="470" y="92" width="32" height="5" fill="#77737a" rx="1.2"/>
      <rect x="524" y="92" width="34" height="5" fill="#77737a" rx="1.2"/>
      <rect x="594" y="92" width="10" height="5" fill="#77737a" rx="1.2"/>
      <path d="M560 95.500l17-8-15-9.500M554 78h18M556 95.500h12" stroke="var(--steel)" stroke-width="1.700" fill="none" stroke-linejoin="round"/>
      <rect x="248" y="98" width="272" height="43" fill="#0f0e13"/>
      <g transform="matrix(-1 0 0 1 770 0)">
      <path d="M518 95.500H606q5 0 7 4l5.800 28.800H518z" fill="#f3f0ea"/>
      <path d="M518 101h91q3.500 0 4.500 3l4 20H518z" fill="#1d1c22"/>
      <path d="M518 127.800h100.500l1 4.700q.5 10-6 10H518z" fill="#d0121c"/>
      <path d="M604.500 104.500h4.500q1.500 0 2 1.500l3.400 16.500h-9.900z" fill="var(--front)"/>
      <path d="M611 131.500h8.300l.7 3.500h-9z" fill="#ff6a5c"/>
      </g>
      <rect x="261" y="95.5" width="83" height="47" fill="#f3f0ea"/>
      <rect x="261" y="101" width="83" height="23.5" fill="#1d1c22"/>
      <rect x="261" y="127.8" width="83" height="14.7" fill="#d0121c"/>
      <rect x="353" y="95.5" width="64" height="47" fill="#f3f0ea"/>
      <rect x="353" y="101" width="64" height="23.5" fill="#1d1c22"/>
      <rect x="353" y="127.8" width="64" height="14.7" fill="#d0121c"/>
      <rect x="426" y="95.5" width="83" height="47" fill="#f3f0ea"/>
      <rect x="426" y="101" width="83" height="23.5" fill="#1d1c22"/>
      <rect x="426" y="127.8" width="83" height="14.7" fill="#d0121c"/>
      <path d="M518 95.500H606q5 0 7 4l5.800 28.800H518z" fill="#f3f0ea"/>
      <path d="M518 101h91q3.500 0 4.500 3l4 20H518z" fill="#1d1c22"/>
      <path d="M518 127.800h100.500l1 4.700q.5 10-6 10H518z" fill="#d0121c"/>
      <path d="M604.500 104.500h4.500q1.500 0 2 1.500l3.400 16.500h-9.900z" fill="var(--front)"/>
      <path d="M611 131.500h8.300l.7 3.500h-9z" fill="#fff3c4"/>
      <rect x="201" y="106" width="18" height="15.5" fill="var(--glass)" rx="1.5"/>
      <rect x="223" y="106" width="18" height="15.5" fill="var(--glass)" rx="1.5"/>
      <rect x="296" y="106" width="15" height="15.5" fill="var(--glass)" rx="1.5"/>
      <rect x="363" y="106" width="20" height="15.5" fill="var(--glass)" rx="1.5"/>
      <rect x="387" y="106" width="20" height="15.5" fill="var(--glass)" rx="1.5"/>
      <rect x="461" y="106" width="15" height="15.5" fill="var(--glass)" rx="1.5"/>
      <rect x="529" y="106" width="18" height="15.5" fill="var(--glass)" rx="1.5"/>
      <rect x="551" y="106" width="18" height="15.5" fill="var(--glass)" rx="1.5"/>
      <rect x="172.3" y="103.5" width="23.4" height="37" fill="#f3f0ea" rx="1.8"/>
      <rect x="173.8" y="105" width="20.4" height="34" fill="#1d1c22" rx="1"/>
      <rect x="173.8" y="127.8" width="20.4" height="11.2" fill="#d0121c"/>
      <rect x="175.3" y="107" width="7.6" height="17" fill="var(--glass)" rx="1"/>
      <rect x="185.1" y="107" width="7.6" height="17" fill="var(--glass)" rx="1"/>
      <rect x="183.4" y="105" width="1.2" height="34" fill="#1d1c22"/>
      <rect x="268.3" y="103.5" width="23.4" height="37" fill="#f3f0ea" rx="1.8"/>
      <rect x="269.8" y="105" width="20.4" height="34" fill="#1d1c22" rx="1"/>
      <rect x="269.8" y="127.8" width="20.4" height="11.2" fill="#d0121c"/>
      <rect x="271.3" y="107" width="7.6" height="17" fill="var(--glass)" rx="1"/>
      <rect x="281.1" y="107" width="7.6" height="17" fill="var(--glass)" rx="1"/>
      <rect x="279.4" y="105" width="1.2" height="34" fill="#1d1c22"/>
      <rect x="312.3" y="103.5" width="23.4" height="37" fill="#f3f0ea" rx="1.8"/>
      <rect x="313.8" y="105" width="20.4" height="34" fill="#1d1c22" rx="1"/>
      <rect x="313.8" y="127.8" width="20.4" height="11.2" fill="#d0121c"/>
      <rect x="315.3" y="107" width="7.6" height="17" fill="var(--glass)" rx="1"/>
      <rect x="325.1" y="107" width="7.6" height="17" fill="var(--glass)" rx="1"/>
      <rect x="323.4" y="105" width="1.2" height="34" fill="#1d1c22"/>
      <rect x="433.3" y="103.5" width="23.4" height="37" fill="#f3f0ea" rx="1.8"/>
      <rect x="434.8" y="105" width="20.4" height="34" fill="#1d1c22" rx="1"/>
      <rect x="434.8" y="127.8" width="20.4" height="11.2" fill="#d0121c"/>
      <rect x="436.3" y="107" width="7.6" height="17" fill="var(--glass)" rx="1"/>
      <rect x="446.1" y="107" width="7.6" height="17" fill="var(--glass)" rx="1"/>
      <rect x="444.4" y="105" width="1.2" height="34" fill="#1d1c22"/>
      <rect x="477.3" y="103.5" width="23.4" height="37" fill="#f3f0ea" rx="1.8"/>
      <rect x="478.8" y="105" width="20.4" height="34" fill="#1d1c22" rx="1"/>
      <rect x="478.8" y="127.8" width="20.4" height="11.2" fill="#d0121c"/>
      <rect x="480.3" y="107" width="7.6" height="17" fill="var(--glass)" rx="1"/>
      <rect x="490.1" y="107" width="7.6" height="17" fill="var(--glass)" rx="1"/>
      <rect x="488.4" y="105" width="1.2" height="34" fill="#1d1c22"/>
      <rect x="574.3" y="103.5" width="23.4" height="37" fill="#f3f0ea" rx="1.8"/>
      <rect x="575.8" y="105" width="20.4" height="34" fill="#1d1c22" rx="1"/>
      <rect x="575.8" y="127.8" width="20.4" height="11.2" fill="#d0121c"/>
      <rect x="577.3" y="107" width="7.6" height="17" fill="var(--glass)" rx="1"/>
      <rect x="587.1" y="107" width="7.6" height="17" fill="var(--glass)" rx="1"/>
      <rect x="585.4" y="105" width="1.2" height="34" fill="#1d1c22"/>
      <path d="M200 142.500v-4q0-4 4-4h34q4 0 4 4v4z" fill="#9c0d15"/>
      <path d="M205 147a5 5 0 0 1 10 0z" fill="#4a4352"/>
      <path d="M227 147a5 5 0 0 1 10 0z" fill="#4a4352"/>
      <path d="M364 142.500v-4q0-4 4-4h34q4 0 4 4v4z" fill="#9c0d15"/>
      <path d="M369 147a5 5 0 0 1 10 0z" fill="#4a4352"/>
      <path d="M391 147a5 5 0 0 1 10 0z" fill="#4a4352"/>
      <path d="M528 142.500v-4q0-4 4-4h34q4 0 4 4v4z" fill="#9c0d15"/>
      <path d="M533 147a5 5 0 0 1 10 0z" fill="#4a4352"/>
      <path d="M555 147a5 5 0 0 1 10 0z" fill="#4a4352"/>
      <rect x="585" y="97" width="16" height="3.6" fill="#14120f" rx="0.8"/>
      <rect x="587.5" y="98.1" width="10" height="1.5" fill="#ffcf5a"/></g>
      <path d="M-1800 148.500H2700" stroke="var(--rail)" stroke-width="3" />
    </svg>
  </div>
  {@render children()}
</div>

<style>
  .motiv {
    --sky: #bfe0ee;
    --sky-low: #fbe3cb;
    --far: #e9cdb9;
    --mid: #cfa995;
    --wheel: #c1493d;
    --roof: #8f9e6d;
    --light: #fff1c9;
    --wire: #8a7568;
    --rail: #7c6a5e;
    --glass: #33485a;
    --front: #40566a;
    --steel: #35302d;
    position: relative;
    isolation: isolate;
    margin-bottom: 0.8125rem;
    padding-bottom: calc(0.8125rem + min(6.5rem, 21vw));
  }
  :global(.dark) .motiv {
    --sky: #1a2340;
    --sky-low: #4a3350;
    --far: #36304c;
    --mid: #282238;
    --wheel: #8f3a3a;
    --roof: #3b3a4a;
    --light: #ffd98a;
    --wire: #0b0912;
    --rail: #0f0c14;
    --glass: #ffe2a0;
    --front: #3d4a5c;
    --steel: #7a7385;
  }
  .himmel {
    position: absolute;
    z-index: -1;
    /* Nach oben bis über den Seitenrand: dort schneidet das Dokument ab. */
    inset: -25rem calc(50% - 50vw) 0;
    overflow: hidden;
    pointer-events: none;
    background: linear-gradient(to top, var(--background), var(--sky-low) 3.75rem, var(--sky) 16.25rem);
  }
  svg {
    position: absolute;
    bottom: 0.8125rem;
    left: 50%;
    /* Am Handy schrumpft die Szene, damit die ganze Garnitur zu sehen ist. */
    width: min(56.25rem, 180vw);
    overflow: visible;
    transform: translateX(-43%);
  }
  .bim {
    animation: einfahrt 1.6s cubic-bezier(0.16, 1, 0.3, 1);
  }
  @keyframes einfahrt {
    from {
      transform: translateX(-420px);
    }
  }
</style>
