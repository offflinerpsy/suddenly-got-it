// Records the kick into an animated GIF for the README. Needs ffmpeg on PATH.
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4174, strictPort: true } })
const frames = await mkdtemp(join(tmpdir(), 'vpnv-gif-'))
const target = fileURLToPath(new URL('../docs/screenshots/kick.gif', import.meta.url))
let browser

try {
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 960, height: 900 }, deviceScaleFactor: 1 })
  await page.goto('http://127.0.0.1:4174/?lang=en')
  await page.evaluate(() => document.fonts.ready)
  await page.locator('[data-render="webgl"]').waitFor()
  const clip = await page.locator('.demo').boundingBox()
  let index = 0
  const shot = () => page.screenshot({ path: join(frames, `${String(index++).padStart(4, '0')}.png`), clip })
  await shot()
  await page.locator('#action').click()
  const started = Date.now()
  while (Date.now() - started < 7000) {
    await shot()
    await page.waitForTimeout(60)
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '5', '-i', join(frames, '%04d.png'),
    '-vf', 'scale=800:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=96[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4',
    '-loop', '0', target])
  console.log(JSON.stringify({ frames: index, target }))
} finally {
  await browser?.close()
  server.httpServer.closeAllConnections()
  await new Promise(resolve => server.httpServer.close(resolve))
  await rm(frames, { recursive: true, force: true })
}
