// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/** Schreibt die Design-Tokens als Kotlin-Datei für Jetpack Compose mit Material 3. Aufruf über scripts/build-tokens.mjs. */

const PACKAGE = 'at.oeffi.app.design'

/** Farben ohne Rolle in Material 3. */
const EXTRA_COLORS = [
  'brand', 'link', 'success', 'success-foreground', 'surface-inset',
  'notice-construction', 'notice-elevator', 'notice-stop-change', 'notice-planned',
  'tile-acute', 'tile-construction', 'tile-elevator', 'tile-stop-change', 'tile-planned', 'tile-success', 'tile-primary',
  'switch-off', 'segment-active', 'floating',
]

/** @typedef {{ path: string[], $value?: any, $description?: string, $extensions?: any }} Token */

/** @param {number} linear */
const gamma = (linear) => (linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055)

/** Farbe als [r, g, b] von 0 bis 255. Kennt #rrggbb und oklch(L C H), mehr verwenden die Tokens hier nicht.
 * @param {string} value @returns {number[]} */
export function toRgb(value) {
  if (/^#[0-9a-f]{6}$/i.test(value)) return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16))
  const match = value.match(/^oklch\(([\d.]+)(%?) ([\d.]+) ([\d.]+)\)$/)
  if (!match) throw new TypeError(`Farbe nicht umrechenbar: ${value}`)
  const lightness = Number(match[1]) / (match[2] ? 100 : 1)
  const hue = (Number(match[4]) * Math.PI) / 180
  const a = Number(match[3]) * Math.cos(hue)
  const b = Number(match[3]) * Math.sin(hue)
  // OKLab → lineares sRGB, https://bottosson.github.io/posts/oklab/
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.round(Math.min(1, Math.max(0, gamma(v))) * 255))
}

/** Farbrollen eines Themes als [r, g, b]. @param {Token[]} tokens @param {'light' | 'dark'} theme */
export function materialColors(tokens, theme) {
  const color = (/** @type {string} */ name) => toRgb(tokens.find((t) => t.path.join('.') === `color.${name}`)?.$value)
  return Object.fromEntries(
    group(tokens, 'material-color').map((t) => {
      const mix = t.$extensions?.['at.oeffi.mix']
      const rgb = toRgb(t.$value)
      return [t.path[1], mix ? rgb.map((v, i) => Math.round(v * mix[theme] + color(mix.over)[i] * (1 - mix[theme]))) : rgb]
    }),
  )
}

const group = (/** @type {Token[]} */ tokens, /** @type {string} */ name) => tokens.filter((t) => t.path[0] === name)
const camel = (/** @type {string} */ name) => name.replace(/-(\w)/g, (_, c) => c.toUpperCase())
/** @param {number[]} rgb @param {string} [alpha] zwei Hex-Ziffern */
const kotlinColor = (rgb, alpha = 'FF') => `Color(0x${alpha}${rgb.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()})`
/** Wie kotlinColor, erlaubt auch #rrggbbaa. @param {string} value */
const extraColor = (value) => (/^#[0-9a-f]{8}$/i.test(value) ? kotlinColor(toRgb(value.slice(0, 7)), value.slice(7).toUpperCase()) : kotlinColor(toRgb(value)))
/** 0.5rem → 8. @param {string} value */
function px(value) {
  if (!/^[\d.]+rem$/.test(value)) throw new TypeError(`Maß nicht in rem: ${value}`)
  return Number((parseFloat(value) * 16).toFixed(2))
}
const em = (/** @type {number} */ value) => (value < 0 ? `(${value}).em` : `${value}.em`)

/** @param {Token} token */
function textStyle({ $value: v }) {
  return `TextStyle(fontFamily = fontFamily, fontSize = ${px(v.fontSize)}.sp, fontWeight = FontWeight(${v.fontWeight}), lineHeight = ${em(v.lineHeight)}, letterSpacing = ${em(parseFloat(v.letterSpacing))})`
}

/** Name des Tokens, auf den `{gruppe.name}` zeigt. @param {any} token */
const refName = (token) => String(token.original.$value).slice(1, -1).split('.')[1]

/** @param {{ light: Token[], dark: Token[], header: string }} input */
export function kotlinFile({ light, dark, header }) {
  const doc = (/** @type {Token} */ t) => (t.$description ? `    /** ${t.$description} */\n` : '')
  const scheme = (/** @type {Token[]} */ tokens, /** @type {'light' | 'dark'} */ theme) =>
    `val Oeffi${theme === 'light' ? 'Light' : 'Dark'}ColorScheme = ${theme}ColorScheme(\n${Object.entries(materialColors(tokens, theme)).map(([name, rgb]) => `    ${camel(name)} = ${kotlinColor(rgb)},\n`).join('')})\n`
  const extra = (/** @type {Token[]} */ tokens, /** @type {string} */ name) =>
    `val Oeffi${name}Colors = OeffiColors(\n${EXTRA_COLORS.map((c) => `    ${camel(c)} = ${extraColor(group(tokens, 'color').find((t) => t.path[1] === c)?.$value)},\n`).join('')})\n`

  return `${header}
package ${PACKAGE}

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

${scheme(light, 'light')}
${scheme(dark, 'dark')}
/** Farben von öffi.at ohne Rolle in Material 3. */
@Immutable
data class OeffiColors(
${EXTRA_COLORS.map((c) => `    val ${camel(c)}: Color,\n`).join('')})

${extra(light, 'Light')}
${extra(dark, 'Dark')}
/** Linienfarben, in hell und dunkel gleich. */
object OeffiLineColors {
${group(light, 'line').map((t) => `${doc(t)}    val ${camel(t.path[1])} = ${kotlinColor(toRgb(t.$value))}\n`).join('')}}

/** Textstile. Die Schrift Inter bringt die App selbst mit. */
@Immutable
class OeffiText(fontFamily: FontFamily) {
${group(light, 'text').map((t) => `${doc(t)}    val ${camel(t.path[1])} = ${textStyle(t)}\n`).join('')}}

fun oeffiTypography(text: OeffiText) = Typography(
${group(light, 'material-type').map((t) => `    ${camel(t.path[1])} = text.${camel(refName(t))},\n`).join('')})

/** Abstände, benannt nach ihrer Größe. */
object OeffiSpace {
${group(light, 'space').map((t) => `    val dp${t.path[1]} = ${px(t.$value)}.dp\n`).join('')}}

object OeffiRadius {
${group(light, 'radius').map((t) => `${doc(t)}    val ${camel(radiusName(t.path[1]))} = ${px(t.$value)}.dp\n`).join('')}}

val OeffiShapes = Shapes(
${group(light, 'material-shape').map((t) => `    ${camel(t.path[1])} = RoundedCornerShape(OeffiRadius.${camel(radiusName(refName(t)))}),\n`).join('')})
`
}

/** Kotlin-Namen beginnen nicht mit einer Ziffer: 2xl → xl2. @param {string} name */
const radiusName = (name) => name.replace(/^(\d)xl$/, 'xl$1')
