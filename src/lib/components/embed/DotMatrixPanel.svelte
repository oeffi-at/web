<!--
  SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
  SPDX-License-Identifier: AGPL-3.0-only
-->
<!--
  DotMatrixPanel.svelte — zeichnet Text als Punktmatrix auf ein Canvas, im
  Stil der Wiener Abfahrtsanzeiger: gelbe LED-Matrix am U-Bahn-Bahnsteig
  (`led`), gelbe LCD-Segmente auf graugrünen Zeichenfeldern der älteren
  U-Bahn-Anzeiger (`segment`, Zeichen aus den echten U3-Segmenten von
  „öffi Segments", abgeleitet von WU3 Segments, siehe u3Segments.ts), gelbe Matrix im Bim-Haltestellenanzeiger
  (`tram`) oder gelbe LCD-Segmente auf dunklem Grund im grauen
  Bim-Anzeiger (`lcd`).

  Die Punktgröße passt sich der Containergröße an; das daraus folgende Raster
  meldet das Panel über `bind:cols`/`bind:textRows` zurück, der Aufrufer
  liefert dazu passende `rows`. Nur Laufschrift und Blinken werden pro Frame
  neu gezeichnet, alles andere liegt auf einer vorberechneten Ebene. Bei
  `prefers-reduced-motion` steht die Laufschrift still und nichts blinkt.

  Das Canvas ist `aria-hidden` — den Inhalt als Text liefert der Aufrufer
  (Screenreader-Liste neben dem Panel).
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import { GLYPH_ROWS, MONO_CELL, textColumns, monoColumns, fitText } from '#lib/embed/dotFont.js'
  import { MATRIX_ROW_PITCH, alternateX, type MatrixRow, type MatrixTone, type MatrixVariant } from './matrix'
  import { U3_BOX, U3_GLYPHS, U3_SEGMENTS } from '#lib/embed/u3Segments.js'

  interface Props {
    variant: MatrixVariant
    rows: MatrixRow[]
    /** Ausgabe: Breite des Rasters in Punkten. */
    cols?: number
    /** Ausgabe: Zahl der Textzeilen, die in die Höhe passen. */
    textRows?: number
    /** Ausgabe: Punktabstand in CSS-Pixeln (für Anzeiger, die ihre Höhe an den Inhalt anpassen). */
    dotPitch?: number
    /** Gewünschte Breite in Punkten; bestimmt die Punktgröße. */
    targetCols?: number
    /** So viele Textzeilen sollen mindestens passen (verkleinert die Punkte, wenn nötig). */
    minTextRows?: number
    /** `top`: Zeilen beginnen oben wie bei den Haltestellenanzeigern, statt mittig. */
    valign?: 'center' | 'top'
    /** Fester Punktabstand in CSS-Pixeln statt aus Breite/Höhe gerechnet (siehe segmentPitch). */
    pitch?: number
  }

  let { variant, rows, cols = $bindable(0), textRows = $bindable(0), dotPitch = $bindable(0), targetCols = 128, minTextRows = 4, valign = 'center', pitch: fixedPitch = 0 }: Props = $props()

  let width = $state(0)
  let height = $state(0)
  let canvas: HTMLCanvasElement | undefined = $state()
  let reducedMotion = $state(false)

  const pitch = $derived.by(() => {
    if (width <= 0 || height <= 0) return 0
    if (fixedPitch > 0) return fixedPitch
    const byWidth = Math.floor(width / targetCols)
    const byHeight = Math.floor(height / (minTextRows * MATRIX_ROW_PITCH))
    return Math.max(2, Math.min(byWidth, byHeight))
  })
  const gridCols = $derived(pitch ? Math.floor(width / pitch) : 0)
  const dotRows = $derived(pitch ? Math.floor(height / pitch) : 0)
  // Die letzte Zeile braucht keinen Zeilenabstand mehr darunter.
  const gridTextRows = $derived(Math.max(1, Math.floor((dotRows - GLYPH_ROWS) / MATRIX_ROW_PITCH) + 1))

  $effect(() => {
    cols = gridCols
    textRows = gridTextRows
    dotPitch = pitch
  })

  interface Ink {
    on: string
    hot: string
    edge: string
    /** Lichthof um einen leuchtenden Punkt (innen); nach außen läuft er auf transparent aus. */
    glow: string
  }
  const YELLOW: Ink = { on: '#ffd21f', hot: '#fff8d6', edge: '#d49a00', glow: 'rgba(255, 196, 24, 0.34)' }
  /** Gelbe LCD-Segmente: reflektierend statt leuchtend, daher ohne Verlauf und Schein. */
  const LCD_YELLOW: Ink = { on: '#efee0a', hot: '#efee0a', edge: '#c9c80a', glow: 'transparent' }
  /** Gelbe LCD-Segmente des grauen Bim-Anzeigers (wärmer, auf dunklem Grund). */
  const LCD_AMBER: Ink = { on: '#f6cf1a', hot: '#f6cf1a', edge: '#c9a312', glow: 'transparent' }
  // Jeder Anzeiger hat genau eine Schriftfarbe — weitere Generationen mit
  // anderer Farbe bekommen hier ihr eigenes Ink.
  const PALETTE: Record<MatrixVariant, { ink: Ink; off: string; dim: number }> = {
    led: { ink: YELLOW, off: 'rgba(255, 215, 60, 0.06)', dim: 0.5 },
    tram: { ink: YELLOW, off: 'rgba(255, 215, 60, 0.06)', dim: 0.5 },
    segment: { ink: LCD_YELLOW, off: 'transparent', dim: 0.55 },
    lcd: { ink: LCD_AMBER, off: 'rgba(246, 207, 26, 0.06)', dim: 0.55 },
  }
  /** Farbe der Modultrennfugen zwischen Anzeigezeilen (Bim-Anzeiger). */
  const DIVIDER = 'rgba(255, 255, 255, 0.07)'
  /** Zeichenfeld der LCD-Anzeiger: graugrün, die Stege dazwischen liefert der Hintergrund des Aufrufers. */
  const SEGMENT_CELL = '#445652'
  /** Höhe eines Zeichenfelds in Punkten (Glyphe plus Rand). */
  const FIELD_H = 8.2
  /**
   * LCD-Segmente leuchten nicht, sie werfen einen schwachen Schatten auf die
   * Rückwand (Versatz in Punkten nach rechts unten, Deckkraft).
   */
  const LCD_SHADOW = { offset: 0.14, color: 'rgba(0, 0, 0, 0.3)' }
  /** Radius des Lichthofs in Punktabständen (das Sprite ist 3 Punkte breit, also höchstens 1,5). */
  const HALO_RADIUS = 1.45

  type Sprite = HTMLCanvasElement

  /** Gleiche Farbe ohne Deckkraft — der Lichthof läuft in der Farbe der Tinte aus, nicht in Grau oder Gelb. */
  function transparentOf(rgba: string): string {
    return rgba.replace(/,\s*[\d.]+\)$/, ', 0)')
  }

  /** Ein Punkt als vorgerendertes Bild — schneller als tausende arc()/shadowBlur pro Frame. */
  function makeSprite(p: number, dpr: number, state: MatrixTone | 'off'): Sprite {
    const size = Math.ceil(p * 3 * dpr)
    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = size
    const ctx = sprite.getContext('2d')!
    const c = size / 2
    const palette = PALETTE[variant]
    const colors = { ...palette.ink, off: palette.off }
    ctx.globalAlpha = state === 'dim' ? palette.dim : 1
    if (variant === 'segment' || variant === 'lcd') {
      // LCD: eckige Segmente, die fast aneinanderstoßen und nur eine feine
      // dunklere Fuge zeigen. Ausgeschaltet beim U-Bahn-Anzeiger unsichtbar,
      // beim grauen Bim-Anzeiger als schwaches Raster erkennbar.
      const s = p * dpr
      if (state === 'off') {
        ctx.fillStyle = colors.off
        ctx.fillRect(c - (s * 0.84) / 2, c - (s * 0.84) / 2, s * 0.84, s * 0.84)
        return sprite
      }
      ctx.fillStyle = LCD_SHADOW.color
      ctx.fillRect(c - s / 2 + s * LCD_SHADOW.offset, c - s / 2 + s * LCD_SHADOW.offset, s, s)
      ctx.fillStyle = colors.edge
      ctx.fillRect(c - s / 2, c - s / 2, s, s)
      const inner = s * 0.84
      ctx.fillStyle = colors.on
      ctx.fillRect(c - inner / 2, c - inner / 2, inner, inner)
      return sprite
    }
    const r = p * (variant === 'tram' ? 0.44 : 0.4) * dpr
    if (state === 'off') {
      ctx.fillStyle = colors.off
    } else {
      // Weicher Lichthof statt shadowBlur: bleibt auch bei kleinen Punkten
      // sichtbar, benachbarte Höfe addieren sich zu einem Schein um die Schrift.
      const halo = ctx.createRadialGradient(c, c, r * 0.5, c, c, p * HALO_RADIUS * dpr)
      halo.addColorStop(0, colors.glow)
      halo.addColorStop(1, transparentOf(colors.glow))
      ctx.fillStyle = halo
      ctx.fillRect(0, 0, size, size)
      const g = ctx.createRadialGradient(c, c, 0, c, c, r)
      g.addColorStop(0, colors.hot)
      g.addColorStop(0.45, colors.on)
      g.addColorStop(1, colors.edge)
      ctx.fillStyle = g
    }
    ctx.beginPath()
    ctx.arc(c, c, r, 0, Math.PI * 2)
    ctx.fill()
    return sprite
  }

  interface Placed {
    columns: number[]
    /** Nur Variante `segment`: der Text, Zeichen für Zeichen als U3-Segmente gezeichnet. */
    text?: string
    x: number
    y: number
    /** Breitenbegrenzung in Punkten (nach Skalierung). */
    maxCols: number
    scale: number
    tone: MatrixTone
  }

  interface Layout {
    still: Placed[]
    blinking: Placed[]
    /** Wandernde Zellen (U-Bahn-Stern) mit Sprungweite. */
    alternating: (Placed & { dx: number })[]
    tickers: { columns: number[]; y: number }[]
    bars: { x: number; y: number; h: number; tone: MatrixTone }[]
    dividers: number[]
    /** Zeichenfelder der Variante `segment` (je MONO_CELL), Position in Punkten. */
    fields: { x: number; y: number }[]
  }

  function placeCells(): Layout {
    const out: Layout = { still: [], blinking: [], alternating: [], tickers: [], bars: [], dividers: [], fields: [] }
    const autoFields = Math.floor(gridCols / MONO_CELL)
    const shown = rows.slice(0, gridTextRows)
    const used = (shown.length - 1) * MATRIX_ROW_PITCH + GLYPH_ROWS
    const top = valign === 'top' ? 1 : Math.max(0, Math.floor((dotRows - used) / 2))
    shown.forEach((row, i) => {
      const y = top + i * MATRIX_ROW_PITCH
      if (row.divider && i > 0) out.dividers.push(y - 1)
      for (const bar of row.bars ?? []) out.bars.push({ x: bar.x, y, h: bar.h, tone: bar.tone ?? 'on' })
      if (row.ticker !== undefined) {
        const columns = textColumns(row.ticker)
        if (reducedMotion || columns.length <= gridCols) {
          out.still.push({ columns: textColumns(fitText(row.ticker, gridCols)), x: 0, y, maxCols: gridCols, scale: 1, tone: 'on' })
        } else {
          out.tickers.push({ columns, y })
        }
        return
      }
      // Wie am echten U3-Anzeiger: jede Zeile zeigt ihr volles Feldraster, auch wenn sie leer ist.
      if (variant === 'segment') {
        for (let k = 0; k < autoFields; k++) out.fields.push({ x: k * MONO_CELL, y })
      }
      for (const cell of row.cells) {
        const scale = cell.scale ?? 1
        // Zeichenfelder: feste Breite je Zeichen, Positionen im Feldraster.
        const columns = variant === 'segment' ? monoColumns(cell.text) : textColumns(cell.text)
        const w = Math.min(columns.length * scale, cell.w)
        const x =
          cell.align === 'right' ? cell.x + cell.w - w : cell.align === 'center' ? cell.x + Math.floor((cell.w - w) / 2) : cell.x
        const placed: Placed = { columns, x, y: y + (cell.dy ?? 0), maxCols: cell.w, scale, tone: cell.tone ?? 'on' }
        if (variant === 'segment') placed.text = cell.text
        if (cell.alternate) {
          if (reducedMotion) out.still.push({ ...placed, x: alternateX(0, placed.x, cell.alternate.dx, true) })
          else out.alternating.push({ ...placed, dx: cell.alternate.dx })
        } else {
          ;(cell.blink && !reducedMotion ? out.blinking : out.still).push(placed)
        }
      }
    })
    return out
  }

  function dot(ctx: CanvasRenderingContext2D, sprite: Sprite, x: number, y: number) {
    const p3 = pitch * 3
    ctx.drawImage(sprite, (x + 0.5) * pitch - p3 / 2, (y + 0.5) * pitch - p3 / 2, p3, p3)
  }

  function drawColumns(ctx: CanvasRenderingContext2D, sprite: Sprite, p: Placed, offset = 0) {
    const s = p.scale
    for (let c = 0; c < p.columns.length && c * s < p.maxCols; c++) {
      const mask = p.columns[c]
      if (!mask) continue
      for (let r = 0; r < GLYPH_ROWS; r++) {
        if (!(mask & (1 << r))) continue
        for (let sx = 0; sx < s; sx++) {
          const x = p.x + c * s + sx + offset
          if (x < 0 || x >= gridCols || c * s + sx >= p.maxCols) continue
          for (let sy = 0; sy < s; sy++) dot(ctx, sprite, x, p.y + r * s + sy)
        }
      }
    }
  }

  /** Segmentpfade einmal je Seite erzeugen (Path2D gibt es nur im Browser). */
  let u3Paths: Path2D[] | null = null

  /**
   * Variante `segment`: jedes Zeichen in sein Zeichenfeld (MONO_CELL breit,
   * FIELD_H hoch) als beleuchtete U3-Segmente. Zeichen ohne U3-Vorlage
   * (Leerzeichen, Umstiegs- und Sondersymbole) fallen auf die 5×7-Glyphe zurück.
   */
  function drawSegmentText(ctx: CanvasRenderingContext2D, sprites: Record<MatrixTone, Sprite>, p: Placed & { text: string }, offset = 0) {
    u3Paths ??= U3_SEGMENTS.map((d) => new Path2D(d))
    const ink = PALETTE[variant].ink
    const inset = 0.35 * pitch
    const fieldW = (MONO_CELL - 0.5) * pitch
    const scale = (FIELD_H * pitch - inset * 2) / U3_BOX.h
    const glyphW = U3_BOX.w * scale
    ;[...p.text].forEach((char, i) => {
      if (i * MONO_CELL >= p.maxCols) return
      const fieldX = p.x + offset + i * MONO_CELL
      if (fieldX < 0 || fieldX >= gridCols) return
      const lit = U3_GLYPHS[char]
      if (!lit) {
        drawColumns(ctx, sprites[p.tone], { ...p, columns: monoColumns(char), x: fieldX, maxCols: MONO_CELL })
        return
      }
      ctx.save()
      ctx.globalAlpha = p.tone === 'dim' ? PALETTE[variant].dim : 1
      ctx.translate((fieldX - 0.45) * pitch + (fieldW - glyphW) / 2 - U3_BOX.x * scale, (p.y - 0.6) * pitch + inset - U3_BOX.y * scale)
      ctx.scale(scale, scale)
      // Schatten der Segmente auf dem Zeichenfeld, dann die Segmente selbst.
      const shadow = (LCD_SHADOW.offset * pitch) / scale
      ctx.translate(shadow, shadow)
      ctx.fillStyle = LCD_SHADOW.color
      for (const index of lit) ctx.fill(u3Paths![index])
      ctx.translate(-shadow, -shadow)
      ctx.fillStyle = ink.on
      for (const index of lit) ctx.fill(u3Paths![index])
      ctx.restore()
    })
  }

  /** Zeichnet eine platzierte Zelle — U3-Segmente oder Punktspalten. */
  function drawPlaced(ctx: CanvasRenderingContext2D, sprites: Record<MatrixTone, Sprite>, p: Placed, offset = 0) {
    if (p.text !== undefined) drawSegmentText(ctx, sprites, { ...p, text: p.text }, offset)
    else drawColumns(ctx, sprites[p.tone], p, offset)
  }

  let frame = 0

  $effect(() => {
    if (!canvas || pitch === 0) return
    const dpr = window.devicePixelRatio || 1
    const pxW = gridCols * pitch
    const pxH = dotRows * pitch
    canvas.width = Math.round(pxW * dpr)
    canvas.height = Math.round(pxH * dpr)
    canvas.style.width = pxW + 'px'
    canvas.style.height = pxH + 'px'

    const sprites = {
      off: makeSprite(pitch, dpr, 'off'),
      on: makeSprite(pitch, dpr, 'on'),
      dim: makeSprite(pitch, dpr, 'dim'),
    }
    const { still, blinking, alternating, tickers, bars, dividers, fields } = placeCells()

    // Statische Ebene: Modulfugen, unbeleuchtete Punkte und alles, was sich nicht bewegt.
    const layer = document.createElement('canvas')
    layer.width = canvas.width
    layer.height = canvas.height
    const lctx = layer.getContext('2d')!
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    lctx.fillStyle = DIVIDER
    for (const y of dividers) lctx.fillRect(0, y * pitch + pitch * 0.35, pxW, Math.max(1, pitch * 0.3))
    if (variant === 'segment') {
      // Je Zeichen ein eigenes graugrünes Feld (auch leere Felder).
      lctx.fillStyle = SEGMENT_CELL
      for (const f of fields) {
        // Etwas breitere Stege als zuvor, wie bei den LCD-Vorbildern.
        lctx.fillRect((f.x - 0.45) * pitch, (f.y - 0.6) * pitch, (MONO_CELL - 0.5) * pitch, FIELD_H * pitch)
      }
    } else {
      for (let y = 0; y < dotRows; y++) {
        for (let x = 0; x < gridCols; x++) dot(lctx, sprites.off, x, y)
      }
    }
    for (const bar of bars) {
      for (let y = bar.y; y < Math.min(dotRows, bar.y + bar.h); y++) dot(lctx, sprites[bar.tone], bar.x, y)
    }
    for (const p of still) drawPlaced(lctx, sprites, p)

    const ctx = canvas.getContext('2d')!
    const paint = (now: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas!.width, canvas!.height)
      ctx.drawImage(layer, 0, 0)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (now % 1000 < 620) for (const p of blinking) drawPlaced(ctx, sprites, p)
      for (const p of alternating) drawPlaced(ctx, sprites, { ...p, x: alternateX(now, p.x, p.dx) })
      for (const t of tickers) {
        // Ruckweise um je einen Punkt, wie echte Laufschriften — kein weiches Scrollen.
        const span = t.columns.length + gridCols
        const step = Math.floor(now / 45) % span
        drawColumns(ctx, sprites.on, { columns: t.columns, x: 0, y: t.y, maxCols: t.columns.length, scale: 1, tone: 'on' }, gridCols - step)
      }
    }

    paint(performance.now())
    if (blinking.length === 0 && alternating.length === 0 && tickers.length === 0) return

    let last = -1
    const loop = (now: number) => {
      // ~22 fps reichen für ruckweise Laufschrift und sparen Akku.
      if (now - last >= 45) {
        last = now
        paint(now)
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  })

  onMount(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotion = media.matches
    const onChange = () => (reducedMotion = media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  })
</script>

<div class="matrix-host" bind:clientWidth={width} bind:clientHeight={height}>
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
</div>

<style>
  .matrix-host {
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }
  canvas {
    display: block;
  }
</style>
