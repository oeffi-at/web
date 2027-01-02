<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  Wien-Motiv im Kopf der Startseite: Himmel, Wiener Skyline, davor ein Flexity.
  Reine Dekoration, für Screenreader unsichtbar.

  Von links: Rathaus, Votivkirche, Riesenrad, Hochhäuser an der Donau mit
  Donauturm und DC Tower, Stephansdom, Karlskirche, Spittelau, dahinter
  Kahlenberg und Leopoldsberg. Die Reihenfolge ist frei, damit Riesenrad,
  Donauturm und Dom auch am Handy im Bild sind. Was weiter weg steht, ist
  kleiner und blasser; der Stephansdom (136 m) überragt alles.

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
      <!-- Ganz hinten: Kahlenberg mit Sender und Leopoldsberg mit Kirche -->
      <path d="M600 150c90-6 130-40 210-52 50-8 80-4 120-16 40-10 70-10 100 0 34 12 60 8 92 6 40-2 60 16 96 30 50 18 120 26 200 32zM1000 75.500l.8-25h1l.8 25zM1108 89v-6h3v-5l1.500-3 1.500 3v5h7v6z" fill="var(--far)" fill-opacity=".55"/>
      <!-- Hochhäuser an der Donau im selben Maßstab: Millennium Tower 202 m, Donauturm 252 m, DC Tower 1 250 m, DC Tower 2, IZD Tower -->
      <g fill="var(--mid)" fill-opacity=".6">
      <path d="M338 150V76c0-2 3-3 7-3s7 1 7 3v74zM346 150V70c0-2 3-3 6-3s6 1 6 3v80zM351.300 67l.4-12h.6l.4 12z"/>
      <path d="M389.500 150l1.300-72h-1.800l-3.500-3v-2.500h1.500v-2.200h1v-2.300h8v2.300h1v2.200h1.500v2.500l-3.500 3h-1.800l1.300 72zM390.800 68l.6-12h1.200l.6 12zM391.500 56l.2-24h.6l.2 24z"/>
      <path d="M426 150V47h9l7 2.500V150zM429.700 47l.2-14h.6l.2 14zM452 150V66l6-2h8v86zM477 150V74h13v76z"/>
      </g>
      <path d="M435 47v103M428.500 52l4 6-4 6 4 6-4 6 4 6-4 6M458 64v86M480.300 76v20M483.500 76v20M486.700 76v20M342 78v18M352 71v25" stroke="var(--mid)" stroke-opacity=".5" stroke-width=".9" fill="none"/>
      <!-- Spittelau mit goldener Kugel -->
      <path d="M948 150v-30h10v-4h22v34zM951 120l.8-58h4.400l.8 58zM950.500 64v-3h7v3zM952.500 61v-4h3v4z" fill="var(--mid)"/>
      <circle cx="954" cy="82" r="6.500" fill="var(--light)"/>
      <path d="M948 82h12M954 75.500v13" stroke="var(--mid)" stroke-opacity=".5" stroke-width=".8"/>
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
      <!-- Karlskirche, um die Mitte gespiegelt: Seitentürme, Triumphsäulen, Tambour, Kuppel, Portikus -->
      <g transform="translate(773 0)">
      <path d="M-28 150v-37h56v37zM-20 113V95.500h40V113zM-4.300 74v-9h8.600v9z" fill="var(--mid)"/>
      <path d="M-16.500 93.500C-17.500 82-10 74-4.500 73.500h9C10 74 17.500 82 16.500 93.500zM-4.500 65c.3-3 2-4.500 3.700-5V55H.8v5c1.700.5 3.400 2 3.700 5z" fill="var(--roof)"/>
      <path d="M-20.800 96v-2.600h41.600V96z" fill="var(--mid)"/>
      <path d="M-9 93c0-7 2-13.500 5-18.500M9 93c0-7-2-13.500-5-18.500" stroke="var(--mid)" stroke-width=".8" fill="none"/>
      <circle cx="0" cy="88.500" r="3.800" fill="var(--mid)"/>
      <circle cx="0" cy="88.500" r="2" fill="var(--far)"/>
      <path d="M-2.400 110v-7.500a2.400 2.400 0 0 1 4.800 0v7.500zM-14.500 110v-7a1.700 1.700 0 0 1 3.400 0v7zM11.100 110v-7a1.700 1.700 0 0 1 3.400 0v7zM-1.200 73.500V68a1.200 1.200 0 0 1 2.400 0v5.500z" fill="var(--far)"/>
      <path d="M-28 113.500h56" stroke="var(--far)" stroke-width="1"/>
      {#each [1, -1] as seite (seite)}<g transform="scale({seite} 1)">
      <path d="M36 150v-37h22.500v37zM37 113c0-4 3-3.500 4-7l1-5h10.500l1 5c1 3.500 4 3 4 7z" fill="var(--mid)"/>
      <path d="M40.500 101.500c2-1 2.500-3 3-5h7.500c.5 2 1 4 3 5z" fill="var(--roof)"/>
      <path d="M46.600 97v-5h1.300v5z" fill="var(--mid)"/>
      <path d="M43 150v-12a4.300 4.300 0 0 1 8.600 0v12zM45 122v-4.500h4.600v4.500zM45.600 109.500v-2a1.700 1.700 0 0 1 3.400 0v2z" fill="var(--far)"/>
      <path d="M36 113.200h23M36 126h23" stroke="var(--far)" stroke-width="1"/>
      <path d="M24.500 149v-12.500h2V84h-2v-4.500h2.700V72h7v7.500h2.700V84h-2v52.500h2V149z" fill="var(--mid)" stroke="var(--far)" stroke-width="1"/>
      <path d="M26.700 72c0-3 1.500-4.500 4-5 2.500.5 4 2 4 5z" fill="var(--roof)"/>
      </g>{/each}
      <path d="M26.700 94l8-3.500M26.700 104l8-3.500M26.700 114l8-3.500M26.700 124l8-3.500M26.700 134l8-3.500M-34.700 94l8-3.500M-34.700 104l8-3.500M-34.700 114l8-3.500M-34.700 124l8-3.500M-34.700 134l8-3.500" stroke="var(--far)" stroke-width="1"/>
      <path d="M-20.500 126.500L0 116.500l20.500 10z" fill="var(--mid)" stroke="var(--far)" stroke-width="1" stroke-linejoin="round"/>
      <path d="M-17 146v-17h4.500v17zM-10.500 146v-17h4.500v17zM-3.500 146v-17h7v17zM6 146v-17h4.500v17zM12.500 146v-17H17v17z" fill="var(--far)"/>
      </g>
      <!-- Rathaus: Mittelturm 104 m mit Rathausmann, vier Nebentürme -->
      <g transform="translate(-78 0)">
      <path d="M-44 150v-30h88v30zM-44 120l4-8h80l4 8zM-7 150V82h14v68zM-8 82v-2.500l1-5 1 5h12l1-5 1 5V82zM-5 79.500l3.500-19h3l3.500 19zM-.5 60.500v-9h1v9zM-1.300 53.500h2.600v2h-2.600z" fill="var(--mid)"/>
      {#each [-37, -19, 19, 37] as x (x)}<path transform="translate({x} 0)" d="M-4 150v-46h8v46zM-5 104v-1.500h10v1.500zM-4 102.500l3.500-15h1l3.500 15z" fill="var(--mid)"/>{/each}
      <circle cx="0" cy="90" r="2.800" fill="var(--far)"/>
      <path d="M-4 112v-12h2.200v12zM1.800 112v-12h2.200v12zM-1.100 112v-12h2.200v12z" fill="var(--far)"/>
      <path d="M-44 121h88M-44 136h88" stroke="var(--far)" stroke-width="1"/>
      {#each [-31, -26, -14, -9.500, 9.500, 14, 26, 31] as x (x)}<path transform="translate({x} 0)" d="M-1.500 133v-6l1.500-2.500 1.500 2.500v6zM-1.700 150v-7a1.700 1.700 0 0 1 3.400 0v7z" fill="var(--far)"/>{/each}
      </g>
      <!-- Votivkirche: zwei Türme 99 m -->
      <g transform="translate(4 0)">
      <path d="M-20 150v-28h40v28zM-9 124v-12l9-12 9 12v12z" fill="var(--mid)"/>
      {#each [-12, 12] as x (x)}<path transform="translate({x} 0)" d="M-6 150V96l1-5 1 5v-8l1-5 1 5L-.5 58v-5h1v5L2 88l1-5 1 5v8l1-5 1 5v54z" fill="var(--mid)"/><path transform="translate({x} 0)" d="M-1.700 108V98L0 94.500 1.700 98v10zM-1.700 126v-10l1.700-3 1.700 3v10z" fill="var(--far)"/>{/each}
      <circle cx="0" cy="118" r="3.400" fill="var(--far)"/>
      <path d="M-2.800 150v-12l2.800-4.500 2.800 4.500v12zM-14 150v-9l2-3 2 3v9zM10 150v-9l2-3 2 3v9z" fill="var(--far)"/>
      </g>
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
