import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4174, strictPort: true } })
const evidence = new URL('../../docs/screenshots/', import.meta.url)
let browser

try {
  await mkdir(evidence, { recursive: true })
  browser = await chromium.launch()
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1140 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  })
  for (const lang of ['ru', 'en']) {
    await page.goto(`http://127.0.0.1:4174/?lang=${lang}`)
    await page.evaluate(() => document.fonts.ready)
    await page.locator('[data-render="webgl"]').waitFor()
    await page.locator('[data-step="2"]').click()
    await page.locator('.message.result').waitFor()
    await page.screenshot({ path: fileURLToPath(new URL(`demo-${lang}.png`, evidence)), fullPage: true })
  }
} finally {
  await browser?.close()
  server.httpServer.closeAllConnections()
  await new Promise(resolve => server.httpServer.close(resolve))
}
