/**
 * Proportionale 5×7-Punktmatrix-Schrift für die Einbett-Stile „Bim-Haltestelle",
 * „U-Bahn" und „U-Bahn alt" — nachempfunden den gelben Wiener Abfahrtsanzeigern
 * an Bahnsteigen und Haltestellen, deren Glyphen 7 Punkte Versalhöhe und
 * 2 Punkte Unterlänge haben.
 *
 * Bewusst als Bitmap-Tabelle statt einer Webfont: die CSP erlaubt nur
 * `font-src 'self'`, und eine echte Punktmatrix lässt sich so pixelgenau
 * auf ein Canvas legen (DotMatrixPanel.svelte) — eine gerasterte Vektor-
 * schrift wirkt bei 7 Punkten Höhe verschwommen.
 *
 * Jede Glyphe sind 7 oder 9 Zeilen gleicher Breite, `#` = Punkt an. Glyphen
 * mit 7 Zeilen bekommen unten 2 leere Unterlängenzeilen.
 *
 * Eigenproduktion von öffi.at (selbst gezeichnet, keine fremde Schrift als
 * Vorlage). Die Glyphentabelle ist unter CC0 1.0 freigegeben
 * (https://creativecommons.org/publicdomain/zero/1.0/), Nachweis auf /lizenzen.
 */

export const GLYPH_ROWS = 9

/** Rollstuhl-Piktogramm (barrierefreies Fahrzeug), eine Zeile hoch, Rad rechts wie auf den Anzeigern. */
export const GLYPH_WHEELCHAIR = '\uE000'
/** Warndreieck für Störungshinweise. */
export const GLYPH_WARNING = '\uE001'
/** Umstieg zur U-Bahn — kleines negatives „U" wie auf den Bim-Anzeigern. */
export const GLYPH_UBAHN = '\uE002'
/** Umstieg zur S-Bahn. */
export const GLYPH_SBAHN = '\uE003'
/** Gefülltes Quadrat: Fahrzeug fährt ein (Bim-Anzeiger statt Minutenzahl). */
export const GLYPH_ARRIVING = '\uE004'
/**
 * Schneeflocke: klimatisiertes Fahrzeug (`air_conditioned === true`). Keine
 * Vorlage auf den echten Anzeigern — öffi-Ergänzung wie im Abfahrtsmonitor.
 * 5 Punkte breit, damit sie auch in ein Zeichenfeld des Stils „U-Bahn alt" passt.
 */
export const GLYPH_SNOWFLAKE = '\uE005'

const RAW: Record<string, string[]> = {
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  Ä: ['#...#', '.###.', '#...#', '#...#', '#####', '#...#', '#...#'],
  Ö: ['#...#', '.###.', '#...#', '#...#', '#...#', '#...#', '.###.'],
  // Punkte innen statt über den Schenkeln, sonst verschmelzen sie zu einem „U".
  Ü: ['.#.#.', '.....', '#...#', '#...#', '#...#', '#...#', '.###.'],
  a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'],
  b: ['#....', '#....', '#.##.', '##..#', '#...#', '#...#', '####.'],
  c: ['....', '....', '.###', '#...', '#...', '#...', '.###'],
  d: ['....#', '....#', '.##.#', '#..##', '#...#', '#...#', '.####'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'],
  f: ['..##', '.#..', '.#..', '###.', '.#..', '.#..', '.#..'],
  g: ['.....', '.....', '.####', '#...#', '#...#', '#...#', '.####', '....#', '.###.'],
  h: ['#....', '#....', '#.##.', '##..#', '#...#', '#...#', '#...#'],
  i: ['#', '.', '#', '#', '#', '#', '#'],
  j: ['...#', '....', '..##', '...#', '...#', '...#', '...#', '#..#', '.##.'],
  k: ['#...', '#...', '#..#', '#.#.', '##..', '#.#.', '#..#'],
  l: ['#.', '#.', '#.', '#.', '#.', '#.', '.#'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
  n: ['.....', '.....', '#.##.', '##..#', '#...#', '#...#', '#...#'],
  o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  p: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '####.', '#....', '#....'],
  q: ['.....', '.....', '.####', '#...#', '#...#', '#...#', '.####', '....#', '....#'],
  r: ['....', '....', '#.##', '##..', '#...', '#...', '#...'],
  s: ['....', '....', '.###', '#...', '.##.', '...#', '###.'],
  t: ['.#..', '.#..', '###.', '.#..', '.#..', '.#..', '..##'],
  u: ['.....', '.....', '#...#', '#...#', '#...#', '#..##', '.##.#'],
  v: ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  w: ['.....', '.....', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  y: ['.....', '.....', '#...#', '#...#', '#...#', '#...#', '.####', '....#', '.###.'],
  z: ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'],
  ä: ['.#.#.', '.....', '.###.', '....#', '.####', '#...#', '.####'],
  ö: ['.#.#.', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  ü: ['.#.#.', '.....', '#...#', '#...#', '#...#', '#..##', '.##.#'],
  ß: ['.###.', '#...#', '#..#.', '#.#..', '#..#.', '#...#', '#.##.'],
  0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  1: ['.#.', '##.', '.#.', '.#.', '.#.', '.#.', '###'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  '.': ['.', '.', '.', '.', '.', '.', '#'],
  ',': ['..', '..', '..', '..', '..', '.#', '.#', '#.', '..'],
  ':': ['.', '.', '#', '.', '.', '#', '.'],
  ';': ['..', '..', '.#', '..', '..', '.#', '.#', '#.', '..'],
  '-': ['....', '....', '....', '####', '....', '....', '....'],
  // Barrierefreier Zug (V-/X-Wagen) auf U1–U4: Unterstrich vor den Minuten.
  _: ['....', '....', '....', '....', '....', '....', '####'],
  '–': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '(': ['..#', '.#.', '#..', '#..', '#..', '.#.', '..#'],
  ')': ['#..', '.#.', '..#', '..#', '..#', '.#.', '#..'],
  "'": ['#', '#', '.', '.', '.', '.', '.'],
  '"': ['#.#', '#.#', '...', '...', '...', '...', '...'],
  '!': ['#', '#', '#', '#', '#', '.', '#'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
  '>': ['#...', '.#..', '..#.', '...#', '..#.', '.#..', '#...'],
  '<': ['...#', '..#.', '.#..', '#...', '.#..', '..#.', '...#'],
  '=': ['....', '....', '####', '....', '####', '....', '....'],
  '°': ['.#.', '#.#', '.#.', '...', '...', '...', '...'],
  [GLYPH_WHEELCHAIR]: ['...##..', '...##..', '.......', '..###..', '...#.#.', '####..#', '.#....#', '.#.###.', '.......'],
  [GLYPH_UBAHN]: ['#######', '#.###.#', '#.###.#', '#.###.#', '#.###.#', '##...##', '#######'],
  [GLYPH_SBAHN]: ['#######', '##....#', '#.#####', '##...##', '#####.#', '#....##', '#######'],
  [GLYPH_ARRIVING]: ['.....', '#####', '#####', '#####', '#####', '#####', '.....'],
  // Volle 7 Zeilen hoch und in der Mitte offen — sonst identisch mit „*" (U-Bahn: „fährt ein").
  [GLYPH_SNOWFLAKE]: ['..#..', '#.#.#', '.###.', '##.##', '.###.', '#.#.#', '..#..'],
  [GLYPH_WARNING]: ['...#...', '..#.#..', '..#.#..', '.#.#.#.', '.#.#.#.', '#.....#', '###.###'],
}

/** Spalten-Bitmasken je Glyphe (Bit 0 = oberste Zeile). */
const GLYPHS = new Map<string, number[]>()
for (const [char, rows] of Object.entries(RAW)) {
  const width = rows[0].length
  const cols: number[] = []
  for (let x = 0; x < width; x++) {
    let mask = 0
    rows.forEach((row, y) => {
      if (row[x] === '#') mask |= 1 << y
    })
    cols.push(mask)
  }
  GLYPHS.set(char, cols)
}

/** Für Tests: die Rohtabelle (Zeilenzahl/-breite prüfen). */
export const RAW_GLYPHS: Readonly<Record<string, readonly string[]>> = RAW

function glyphFor(char: string): number[] {
  const direct = GLYPHS.get(char)
  if (direct) return direct
  // é → e, Ł → L … wenigstens den Grundbuchstaben zeigen statt nichts.
  const base = char.normalize('NFD')[0]
  return GLYPHS.get(base) ?? GLYPHS.get(base.toUpperCase()) ?? GLYPHS.get('?')!
}

/**
 * Rendert Text als Spalten-Bitmasken (je Zeichen die Glyphe, dazwischen
 * eine Leerspalte). Leerraum wird zu je einem Leerzeichen zusammengefasst.
 */
export function textColumns(text: string): number[] {
  const out: number[] = []
  const chars = [...text.replace(/\s+/g, ' ').trim()]
  chars.forEach((char, i) => {
    out.push(...glyphFor(char))
    if (i < chars.length - 1) out.push(0)
  })
  return out
}

/** Breite in Punkten, ohne die Spalten zu erzeugen. */
export function textWidth(text: string): number {
  return textColumns(text).length
}

/**
 * Kürzt Text so, dass er in `maxCols` Punkte passt — mit „." als
 * Auslassung, wie es die echten Anzeiger bei langen Zielen tun
 * („Schottentor (Universität)" → „Schottentor (Univ."), nie mitten im Glyph.
 */
export function fitText(text: string, maxCols: number): string {
  if (textWidth(text) <= maxCols) return text
  const chars = [...text.replace(/\s+/g, ' ').trim()]
  for (let n = chars.length - 1; n > 0; n--) {
    const candidate = chars.slice(0, n).join('').trimEnd() + '.'
    if (textWidth(candidate) <= maxCols) return candidate
  }
  return ''
}

/**
 * Ersetzt alleinstehende „U"/„S" (Umstiegshinweis im Fahrtziel, z. B.
 * „Oper, Karlsplatz U") durch die kleinen Umstiegssymbole.
 */
export function transferGlyphs(text: string): string {
  return text
    .replace(/(^|\s)U(?=$|[\s,])/g, `$1${GLYPH_UBAHN}`)
    .replace(/(^|\s)S(?=$|[\s,])/g, `$1${GLYPH_SBAHN}`)
}

/**
 * Bricht ein Fahrtziel auf höchstens zwei Zeilen um, wie die Bim-Anzeiger:
 * bevorzugt nach Bindestrich („Stefan-" / „Fadinger-Platz") oder Leerzeichen,
 * sonst mit Trennstrich mitten im Wort („Schwarzenberg-" / „platz"). Die
 * zweite Zeile wird bei Bedarf mit „." gekürzt.
 */
export function wrapText(text: string, maxCols: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (textWidth(clean) <= maxCols) return [clean]
  const chars = [...clean]
  // Längste Umbruchstelle, deren erste Zeile noch passt.
  for (let i = chars.length - 1; i > 0; i--) {
    const c = chars[i - 1]
    if (c !== '-' && chars[i] !== ' ') continue
    const first = chars.slice(0, i).join('').trimEnd()
    if (!first || textWidth(first) > maxCols) continue
    const rest = chars.slice(i).join('').trim()
    return [first, fitText(rest, maxCols)]
  }
  for (let i = chars.length - 1; i > 1; i--) {
    const first = chars.slice(0, i).join('') + '-'
    if (textWidth(first) <= maxCols) return [first, fitText(chars.slice(i).join(''), maxCols)]
  }
  return [fitText(clean, maxCols)]
}

/** Breite eines Zeichenfelds der alten U-Bahn-Anzeiger: 5 Punkte Glyphe + 1 Punkt Abstand. */
export const MONO_CELL = 6

/**
 * Text in festen Zeichenfeldern (je MONO_CELL Punkte, Glyphe mittig), wie
 * bei den älteren U-Bahn-Anzeigern, deren Zeichen jeweils ein eigenes
 * rechteckiges Feld haben. Breitere Sonderglyphen werden beschnitten.
 */
export function monoColumns(text: string): number[] {
  const out: number[] = []
  for (const char of text) {
    const glyph = glyphFor(char).slice(0, MONO_CELL - 1)
    const pad = MONO_CELL - 1 - glyph.length
    const left = Math.floor(pad / 2)
    out.push(...Array(left).fill(0), ...glyph, ...Array(pad - left).fill(0), 0)
  }
  return out
}

/** Zeilenumbruch nach Zeichenfeldern (höchstens zwei Zeilen zu je `n` Zeichen). */
export function monoWrap(text: string, n: number): string[] {
  const words = text.split(' ').filter(Boolean)
  const lines: string[] = ['']
  for (const word of words) {
    const current = lines[lines.length - 1]
    const next = current ? current + ' ' + word : word
    if (next.length <= n) lines[lines.length - 1] = next
    // Ein überlanges erstes Wort füllt die erste Zeile, statt sie leer zu lassen.
    else if (!current) lines[lines.length - 1] = word.slice(0, n)
    else if (lines.length < 2) lines.push(word.slice(0, n))
    else {
      lines[1] = (lines[1] + ' ' + word).slice(0, n)
      break
    }
  }
  return lines
}

/**
 * Verteilt einen kurzen Hinweis an der ausgewogensten Wortgrenze auf zwei Zeilen
 * („Derzeit keine / Abfahrten"), damit er im Zwei-Zeilen-Display auch senkrecht mittig steht.
 * Ein einzelnes Wort bleibt eine Zeile; jede Zeile wird auf maxCols gekürzt.
 */
export function balancedLines(text: string, maxCols: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ')
  let best = -1
  let bestGap = Infinity
  for (let k = 1; k < words.length; k++) {
    const gap = Math.abs(textWidth(words.slice(0, k).join(' ')) - textWidth(words.slice(k).join(' ')))
    if (gap < bestGap) [best, bestGap] = [k, gap]
  }
  const lines = best > 0 ? [words.slice(0, best).join(' '), words.slice(best).join(' ')] : [words.join(' ')]
  return lines.map((line) => fitText(line, maxCols))
}
