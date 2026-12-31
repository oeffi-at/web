// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Erzeugt die Downloads der eigenen Schriften unter static/downloads/:
 *  - oeffi-punktmatrix-glyphen.json  (CC0 1.0, Glyphentabelle der Anzeiger-Stile)
 *  - oeffi-segments.json             (SIL OFL 1.1, Segmentgeometrie von „öffi Segments")
 * Aufruf: node scripts/build-font-downloads.mjs
 * Die Dateien nicht von Hand bearbeiten; Quelle sind src/lib/embed/dotFont.ts und u3Segments.ts.
 */
import { writeFileSync } from 'node:fs'
import { RAW_GLYPHS, GLYPH_ROWS } from '../src/lib/embed/dotFont.ts'
import { U3_BOX, U3_SEGMENTS, U3_GLYPHS } from '../src/lib/embed/u3Segments.ts'

const out = (name, data) =>
  writeFileSync(new URL(`../static/downloads/${name}`, import.meta.url), JSON.stringify(data, null, 1) + '\n')

out('oeffi-punktmatrix-glyphen.json', {
  name: 'öffi Punktmatrix-Glyphen',
  author: 'öffi.at',
  license: 'CC0 1.0 Universal (https://creativecommons.org/publicdomain/zero/1.0/)',
  format:
    'glyphs: Zeichen -> Zeilen gleicher Breite, "#" = Punkt an, "." = aus. Glyphen mit 7 Zeilen bekommen unten leere Unterlängenzeilen auf rows_total.',
  rows_total: GLYPH_ROWS,
  glyphs: RAW_GLYPHS,
})

out('oeffi-segments.json', {
  name: 'öffi Segments',
  copyright:
    'Abgeleitet von WU3 Segments, Copyright (c) 2024, Gabor Heja and contributors (https://github.com/gheja/wu3-segments). Änderungen: öffi.at.',
  license: 'SIL Open Font License 1.1 (https://openfontlicense.org), Lizenztext: https://wien.öffi.at/licenses/OFL-oeffi-segments.txt',
  format:
    'segments: SVG-Pfade der Segmente eines Zeichenfelds; glyphs: Zeichen -> Indizes der beleuchteten Segmente; box: Umrandung in Pfadkoordinaten.',
  box: U3_BOX,
  segments: U3_SEGMENTS,
  glyphs: U3_GLYPHS,
})
