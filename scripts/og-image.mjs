// Renders scripts/og-image.html to public/og.png (1200×630), the static
// link-preview image. Uses local Chrome, or set CHROME_PATH to
// any Chromium binary.
//   node scripts/og-image.mjs
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const html = new URL('./og-image.html', import.meta.url)
const out = fileURLToPath(new URL('../public/og.png', import.meta.url))

// Local Chrome, or any Chromium via CHROME_PATH.
const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH, headless: true }
    : { channel: 'chrome', headless: true },
)
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.goto(html.href, { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: out, type: 'png' })
await browser.close()
console.log(`wrote ${out}`)
