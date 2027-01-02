<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Wien-Motiv im Kopf der Startseite: Himmel, Skyline mit Riesenrad,
  Stephansdom, Karlskirche und Gründerzeithäusern, davor ein Flexity. Der Stephansdom (136 m) überragt alles, das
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
      <path d="M0 150V118h-1.5v-2.5h47v2.5h-1.5V150zM0.5 115.5l3-9h37l3 9zM10 107.5v-6h4v6zM30 107.5v-6h4v6zM44 150V112h-1.5v-2.5h39v2.5h-1.5V150zM44.5 109.5l7-9h21l7 9zM64 101.5v-6h4v6zM80 150V116h-1.5v-2.5h53v2.5h-1.5V150zM80.5 113.5l3-9h43l3 9zM108 105.5v-6h4v6zM79 150V108.5h14V150zM79 108.5c0-5 2-9 5-11l1.300-4h1.400l1.300 4c3 2 5 6 5 11zM85.4 94.5v-7h1.200v7zM130 150V121h-1.5v-2.5h43v2.5h-1.5V150zM130.5 118.5l3-9h33l3 9zM142 110.5v-6h4v6zM156 110.5v-6h4v6zM170 150V113h-1.5v-2.5h49v2.5h-1.5V150zM170.5 110.5l3-9h39l3 9zM178 102.5v-6h4v6zM204 102.5v-6h4v6zM216 150V119h-1.5v-2.5h41v2.5h-1.5V150zM216.5 116.5l7-9h23l7 9zM225 108.5v-6h4v6zM254 150V115h-1.5v-2.5h55v2.5h-1.5V150zM254.5 112.5l3-9h45l3 9zM266 104.5v-6h4v6zM293 150V107.5h14V150zM293 107.5c0-5 2-9 5-11l1.300-4h1.400l1.300 4c3 2 5 6 5 11zM299.4 93.5v-7h1.200v7zM306 150V120h-1.5v-2.5h45v2.5h-1.5V150zM306.5 117.5l3-9h35l3 9zM324 109.5v-6h4v6zM348 150V111h-1.5v-2.5h39v2.5h-1.5V150zM348.5 108.5l3-9h29l3 9zM356 100.5v-6h4v6zM372 100.5v-6h4v6zM384 150V117h-1.5v-2.5h51v2.5h-1.5V150zM384.5 114.5l7-9h33l7 9zM414 106.5v-6h4v6zM432 150V114h-1.5v-2.5h47v2.5h-1.5V150zM432.5 111.5l3-9h37l3 9zM456 103.5v-6h4v6zM431 150V106.5h14V150zM431 106.5c0-5 2-9 5-11l1.300-4h1.400l1.300 4c3 2 5 6 5 11zM437.4 92.5v-7h1.200v7zM476 150V120h-1.5v-2.5h43v2.5h-1.5V150zM476.5 117.5l3-9h33l3 9zM486 109.5v-6h4v6zM516 150V112h-1.5v-2.5h53v2.5h-1.5V150zM516.5 109.5l3-9h43l3 9zM530 101.5v-6h4v6zM552 101.5v-6h4v6zM566 150V118h-1.5v-2.5h39v2.5h-1.5V150zM566.5 115.5l7-9h21l7 9zM588 107.5v-6h4v6zM602 150V115h-1.5v-2.5h49v2.5h-1.5V150zM602.5 112.5l3-9h39l3 9zM612 104.5v-6h4v6zM635 150V107.5h14V150zM635 107.5c0-5 2-9 5-11l1.300-4h1.400l1.300 4c3 2 5 6 5 11zM641.4 93.5v-7h1.200v7zM648 150V121h-1.5v-2.5h45v2.5h-1.5V150zM648.5 118.5l3-9h35l3 9zM674 110.5v-6h4v6zM690 150V113h-1.5v-2.5h51v2.5h-1.5V150zM690.5 110.5l3-9h41l3 9zM698 102.5v-6h4v6zM722 102.5v-6h4v6zM738 150V119h-1.5v-2.5h41v2.5h-1.5V150zM738.5 116.5l7-9h23l7 9zM750 108.5v-6h4v6zM776 150V116h-1.5v-2.5h47v2.5h-1.5V150zM776.5 113.5l3-9h37l3 9zM802 105.5v-6h4v6zM775 150V108.5h14V150zM775 108.5c0-5 2-9 5-11l1.300-4h1.400l1.300 4c3 2 5 6 5 11zM781.4 94.5v-7h1.200v7zM820 150V120h-1.5v-2.5h45v2.5h-1.5V150zM820.5 117.5l3-9h35l3 9zM834 109.5v-6h4v6zM862 150V114h-1.5v-2.5h41v2.5h-1.5V150zM862.5 111.5l3-9h31l3 9zM884 103.5v-6h4v6z"/>
      </g></g>
      </defs>
      {#each [-1800, -900, 0, 900, 1800] as x (x)}<use href="#wien-motiv-haeuser" {x} />{/each}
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
      </g>
      <path d="M536 97V60h61v37zM624 105V76h32l8 29z" fill="var(--roof)"/>
      <path d="M537 76l6-7 6 7 6-7 6 7 6-7 6 7 6-7 6 7 6-7 5 6M625 90l6-7 6 7 6-7 6 7 6-7 4 5" stroke="var(--light)" stroke-opacity=".55" stroke-width="2" fill="none"/>
      <path d="M537 98l7-13 7 13zM552 98l7-13 7 13zM567 98l7-13 7 13zM582 98l7-13 7 13zM625 106l6-11 6 11zM638 106l6-11 6 11zM651 106l6-11 6 11z" fill="var(--mid)"/>
      <!-- Karlskirche: grüne Kuppel, davor frei die zwei Säulen -->
      <g fill="var(--mid)">
      <path d="M716 150v-34h-1.500v-2.500h25v2.500H738v10h70v-10h-1.500v-2.500h25v2.500H830v34zM717 113.500c1-7 4-10 7-10h6c3 0 6 3 7 10zM809 113.500c1-7 4-10 7-10h6c3 0 6 3 7 10zM757 128V88h32v40zM755 88v-2.500h36V88z"/>
      <path d="M770 60v-6h6v6zM772.400 51v-7h1.200v7z"/>
      </g>
      <path d="M757.500 85.500c0-15 6-23 15.500-26 9.500 3 15.500 11 15.500 26zM769.500 54.500c.5-2 2-3.500 3.500-4 1.500.5 3 2 3.500 4z" fill="var(--roof)"/>
      <path d="M763 95a3 3 0 0 1 6 0v11h-6zM777 95a3 3 0 0 1 6 0v11h-6zM723 124a4 4 0 0 1 8 0v14h-8zM815 124a4 4 0 0 1 8 0v14h-8z" fill="var(--far)"/>
      <path d="M740.500 126h13v24h-13zM792.500 126h13v24h-13z" fill="var(--far)"/>
      <path d="M743.500 146V77h7v69zM742 77v-2.500h10V77zM744.500 74.500c0-4 1-6.500 2.500-7.500 1.500 1 2.500 3.500 2.500 7.500zM742 150v-4h10v4zM795.500 146V77h7v69zM794 77v-2.500h10V77zM796.500 74.500c0-4 1-6.500 2.500-7.500 1.500 1 2.500 3.500 2.500 7.500zM794 150v-4h10v4z" fill="var(--mid)"/>
      <path d="M743.500 91l7-4M743.500 102l7-4M743.500 113l7-4M743.500 124l7-4M743.500 135l7-4M795.500 91l7-4M795.500 102l7-4M795.500 113l7-4M795.500 124l7-4M795.500 135l7-4" stroke="var(--far)" stroke-width="1.200"/>
      <path d="M757 150v-22l16-9 16 9v22z" fill="var(--mid)"/>
      <path d="M757 128.500h32M761.500 129v21M767.500 129v21M778.500 129v21M784.500 129v21M773 120l15 8.500M773 120l-15 8.500" stroke="var(--far)" stroke-width="1.200" fill="none"/>
      <!-- Gründerzeithäuser vorne -->
      <path d="M40 150V121h-1.5v-2.5h45v2.5h-1.5V150zM40.5 118.5l3-9h35l3 9zM52 110.5v-6h4v6zM83 150V113h-1.5v-2.5h49v2.5h-1.5V150zM83.5 110.5l3-9h39l3 9zM93 102.5v-6h4v6zM116 150V105.5h14V150zM116 105.5c0-5 2-9 5-11l1.300-4h1.400l1.300 4c3 2 5 6 5 11zM122.4 91.5v-7h1.200v7zM340 150V118h-1.5v-2.5h55v2.5h-1.5V150zM340.5 115.5l3-9h45l3 9zM354 107.5v-6h4v6zM374 107.5v-6h4v6zM393 150V114h-1.5v-2.5h49v2.5h-1.5V150zM393.5 111.5l7-9h31l7 9zM413 103.5v-6h4v6zM470 150V119h-1.5v-2.5h55v2.5h-1.5V150zM470.5 116.5l3-9h45l3 9zM482 108.5v-6h4v6zM671 150V120h-1.5v-2.5h43v2.5h-1.5V150zM671.5 117.5l3-9h33l3 9zM693 109.5v-6h4v6zM838 150V114h-1.5v-2.5h51v2.5h-1.5V150zM838.5 111.5l3-9h41l3 9zM868 103.5v-6h4v6zM837 150V106.5h14V150zM837 106.5c0-5 2-9 5-11l1.300-4h1.400l1.300 4c3 2 5 6 5 11zM843.4 92.5v-7h1.200v7zM887 150V121h-1.5v-2.5h45v2.5h-1.5V150zM887.5 118.5l3-9h35l3 9zM899 110.5v-6h4v6zM913 110.5v-6h4v6z" fill="var(--mid)"/>
      <path d="M40 121.8h42M83 113.8h46M340 118.8h52M393 114.8h46M470 119.8h52M671 120.8h40M838 114.8h48M887 121.8h42" stroke="var(--far)" stroke-width="1"/>
      <path d="M43.7 126h4v6h-4zM59 126h4v6h-4zM43.7 136h4v6h-4zM51.3 136h4v6h-4zM59 136h4v6h-4zM66.7 136h4v6h-4zM74.3 136h4v6h-4zM87.3 118h4v6h-4zM95.7 118h4v6h-4zM104 118h4v6h-4zM120.7 118h4v6h-4zM87.3 128h4v6h-4zM95.7 128h4v6h-4zM104 128h4v6h-4zM112.3 128h4v6h-4zM120.7 128h4v6h-4zM87.3 138h4v6h-4zM95.7 138h4v6h-4zM104 138h4v6h-4zM112.3 138h4v6h-4zM120.7 138h4v6h-4zM352 123h4v6h-4zM360 123h4v6h-4zM368 123h4v6h-4zM376 123h4v6h-4zM384 123h4v6h-4zM405.7 119h4v6h-4zM414 119h4v6h-4zM422.3 119h4v6h-4zM430.7 119h4v6h-4zM474 124h4v6h-4zM482 124h4v6h-4zM490 124h4v6h-4zM498 124h4v6h-4zM506 124h4v6h-4zM514 124h4v6h-4zM675.8 125h4v6h-4zM684.6 125h4v6h-4zM693.4 125h4v6h-4zM702.2 125h4v6h-4zM675.8 135h4v6h-4zM702.2 135h4v6h-4zM842.7 119h4v6h-4zM851.3 119h4v6h-4zM860 119h4v6h-4zM868.7 119h4v6h-4zM877.3 119h4v6h-4zM842.7 129h4v6h-4zM851.3 129h4v6h-4zM860 129h4v6h-4zM868.7 129h4v6h-4zM877.3 129h4v6h-4zM842.7 139h4v6h-4zM851.3 139h4v6h-4zM860 139h4v6h-4zM868.7 139h4v6h-4zM877.3 139h4v6h-4zM906 126h4v6h-4zM913.7 126h4v6h-4zM921.3 126h4v6h-4zM890.7 136h4v6h-4zM898.3 136h4v6h-4zM906 136h4v6h-4zM913.7 136h4v6h-4z" fill="var(--far)"/>
      <path d="M51.3 126h4v6h-4zM66.7 126h4v6h-4zM74.3 126h4v6h-4zM112.3 118h4v6h-4zM344 123h4v6h-4zM397.3 119h4v6h-4zM684.6 135h4v6h-4zM693.4 135h4v6h-4zM890.7 126h4v6h-4zM898.3 126h4v6h-4zM921.3 136h4v6h-4z" fill="var(--light)"/>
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
