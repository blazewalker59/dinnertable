// Renders the share card (src/lib/share-card-render.ts) for the test
// fixtures in real Chrome, with the app's web fonts, and writes the PNGs —
// for eyeballing layout changes. Uses local Chrome, or set CHROME_PATH.
//   node scripts/share-card-samples.mjs [out-dir] [recipe.json ...]
// out-dir defaults to share-card-samples/ (gitignored). Each recipe.json
// ({ title, servings, attribution, ingredients, instructions, notes }) is
// rendered too, as <name>.png — for real recipes, which stay uncommitted.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = resolve(process.argv[2] ?? resolve(root, 'share-card-samples'))
mkdirSync(out, { recursive: true })

const entry = `
import { renderCardPng } from '#/lib/share-card-render'
import * as fixtures from '#/__tests__/_setup/share-card-fixtures'
window.renderCardPng = renderCardPng
window.fixtures = fixtures
`
const bundle = await build({
  stdin: { contents: entry, resolveDir: root, loader: 'ts' },
  bundle: true,
  write: false,
  format: 'iife',
  alias: { '#': resolve(root, 'src'), '@': resolve(root, 'src') },
})

// The same font <link> the app uses (src/routes/__root.tsx).
const html = `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..600&family=Nunito+Sans:opsz,wght@6..12,400;6..12,600;6..12,700&display=swap">
<body><script>${bundle.outputFiles[0].text}</script></body>`

const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH, headless: true }
    : { channel: 'chrome', headless: true },
)
const page = await browser.newPage()
await page.setContent(html, { waitUntil: 'networkidle' })

const samples = [
  ['short', 'shortRecipe', false],
  ['typical', 'typicalRecipe', false],
  ['typical-with-photo', 'typicalRecipe', true],
  ['long', 'longRecipe', false],
]
for (const file of process.argv.slice(3)) {
  const name = basename(file, '.json')
  await page.evaluate(
    ({ name, recipe }) =>
      (window.fixtures = { ...window.fixtures, [name]: recipe }),
    { name, recipe: JSON.parse(readFileSync(file, 'utf8')) },
  )
  samples.push([name, name, false], [`${name}-with-photo`, name, true])
}
for (const [name, fixture, photo] of samples) {
  const base64 = await page.evaluate(
    async ({ fixture, photo }) => {
      let photoSrc = null
      if (photo) {
        // A stand-in "photo": warm gradient with a plate, as a blob URL.
        const c = document.createElement('canvas')
        c.width = 1600
        c.height = 1200
        const g = c.getContext('2d')
        const bg = g.createLinearGradient(0, 0, 1600, 1200)
        bg.addColorStop(0, '#7a5536')
        bg.addColorStop(1, '#b08158')
        g.fillStyle = bg
        g.fillRect(0, 0, 1600, 1200)
        g.fillStyle = '#fdfbf6'
        g.beginPath()
        g.arc(800, 600, 420, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = '#c2462f'
        g.beginPath()
        g.arc(800, 600, 300, 0, Math.PI * 2)
        g.fill()
        const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg'))
        photoSrc = URL.createObjectURL(blob)
      }
      const blob = await window.renderCardPng(window.fixtures[fixture], {
        photoSrc,
      })
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let bin = ''
      for (const b of bytes) bin += String.fromCharCode(b)
      return btoa(bin)
    },
    { fixture, photo },
  )
  const file = resolve(out, `${name}.png`)
  writeFileSync(file, Buffer.from(base64, 'base64'))
  console.log(`wrote ${file}`)
}
await browser.close()
