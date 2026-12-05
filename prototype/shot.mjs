import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { join } from 'node:path'
const out = process.argv[2]
const server = await preview({ preview: { host: '127.0.0.1', port: 4176, strictPort: true }, logLevel: 'silent' })
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)) })
  await page.goto('http://127.0.0.1:4176/?lang=en')
  await page.waitForTimeout(1800)
  await page.locator('[data-render="webgl"]').waitFor({ timeout: 15000 }).catch(() => errors.push('webgl stage never appeared'))
  await page.screenshot({ path: join(out, 'p0-idle.png'), fullPage: true })
  const scenes = ['02', '03', '04']
  for (const [i, n] of scenes.entries()) {
    await page.getByRole('button', { name: new RegExp(n) }).first().click()
    await page.waitForTimeout(2600)
    await page.screenshot({ path: join(out, `p${i + 1}-scene.png`), fullPage: true })
  }
  const info = await page.evaluate(() => ({
    render: document.querySelector('[data-render]')?.getAttribute('data-render'),
    title: document.title,
    h1: document.querySelector('h1')?.textContent,
    bubbles: document.querySelectorAll('[class*="rounded"]').length,
    hasCanvas: !!document.querySelector('canvas'),
  }))
  console.log(JSON.stringify({ info, errors }, null, 1))
} finally {
  await browser?.close()
  server.httpServer.closeAllConnections()
  await new Promise(r => server.httpServer.close(r))
}
