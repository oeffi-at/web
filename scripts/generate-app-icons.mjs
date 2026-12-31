#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only
// Erzeugt die Icons fürs Ablegen am Homescreen aus static/favicon.svg
// (das generate-logo.mjs aus dem Logo-Paket schreibt und am Ende dieses
// Skript aufruft):
//
// - apple-touch-icon*.png randlos auf Weiß: iOS rundet die Ecken selbst ab
//   und füllt transparente Pixel schwarz — das abgerundete favicon.svg hätte
//   am Homescreen schwarze Ecken.
// - android-chrome-maskable-*.png für das Web-App-Manifest
//   (purpose "maskable"): Android schneidet Icons je nach Hersteller rund,
//   als Squircle oder Tropfen zu. Das Motiv muss deshalb in der sicheren
//   Zone liegen (Kreis mit 40 % Radius), der Rest ist weißer Hintergrund.
//
// Einzeln ausführbar: node scripts/generate-app-icons.mjs

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const staticDir = path.join(root, 'static')
const source = path.join(staticDir, 'favicon.svg')
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 }

const APPLE_TOUCH = [
  ['apple-touch-icon-60x60.png', 60],
  ['apple-touch-icon-76x76.png', 76],
  ['apple-touch-icon-120x120.png', 120],
  ['apple-touch-icon-152x152.png', 152],
  ['apple-touch-icon-167x167.png', 167],
  ['apple-touch-icon-180x180.png', 180],
  ['apple-touch-icon.png', 180],
]

/** Anteil des Motivs an der Kantenlänge eines maskierbaren Icons. */
export const MASKABLE_SCALE = 0.72
const MASKABLE = [
  ['android-chrome-maskable-192x192.png', 192],
  ['android-chrome-maskable-512x512.png', 512],
]

export async function generateAppIcons() {
  for (const [file, size] of APPLE_TOUCH) {
    await sharp(source, { density: 300 }).resize(size, size).flatten({ background: WHITE }).png().toFile(path.join(staticDir, file))
  }
  for (const [file, size] of MASKABLE) {
    const inner = Math.round(size * MASKABLE_SCALE)
    const art = await sharp(source, { density: 300 }).resize(inner, inner).png().toBuffer()
    await sharp({ create: { width: size, height: size, channels: 4, background: WHITE } })
      .composite([{ input: art, gravity: 'centre' }])
      .flatten({ background: WHITE })
      .png()
      .toFile(path.join(staticDir, file))
  }
  console.log('Wrote %d apple-touch and %d maskable icons', APPLE_TOUCH.length, MASKABLE.length)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generateAppIcons()
}
