import { expect, test } from '@playwright/test'

test('a kick plays the scene through to the verified result and back', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await expect(page.locator('#stage')).toHaveAttribute('data-render', 'webgl')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Внезапно понял всё.')
  await expect(page.locator('.message')).toHaveCount(2)
  await page.getByRole('button', { name: 'Дать пинка' }).click()
  await expect(page.getByRole('button', { name: 'Пауза' })).toBeVisible()
  await expect(page.locator('.message.kick')).toContainText('Открой файлы')
  await expect(page.locator('.message.result')).toContainText('5 билетов')
  await page.getByRole('button', { name: 'Сыграть ещё раз' }).click()
  await expect(page.locator('.message')).toHaveCount(2)
  expect(errors).toEqual([])
})

test('pausing preserves the stage and direct steps can jump through it', async ({ page }) => {
  await page.goto('/?lang=en')
  await page.getByRole('button', { name: 'Give it a kick' }).click()
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByRole('button', { name: 'Show the result' })).toBeVisible()
  await page.getByRole('button', { name: '03 Done' }).click()
  await expect(page.locator('.message.result')).toContainText('Orbit 3, Crater 2')
  await page.getByRole('button', { name: '01 Stalled' }).click()
  await expect(page.locator('.message')).toHaveCount(2)
})

test('the English locale persists, and reduced motion uses manual progression on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'EN' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveURL(/lang=en/)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Suddenly got it.')
  await page.getByRole('button', { name: 'Give it a kick' }).click()
  await page.getByRole('button', { name: 'Show the result' }).click()
  await expect(page.locator('.message.result')).toContainText('5 tickets')
  expect(await page.locator('body').evaluate(body => body.scrollWidth)).toBeLessThanOrEqual(390)
})

test('the transcript works without WebGL and the command can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...options) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...options)
    }
  })
  await page.goto('/?lang=en')
  await expect(page.locator('#stage')).toHaveAttribute('data-render', 'fallback')
  await page.locator('#copy').click()
  await expect(page.locator('#copy')).toHaveText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('/vnezapno_ponyal_vse')
  await page.locator('#install-copy').click()
  await expect(page.locator('#install-copy')).toHaveText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('npx skills add offflinerpsy/suddenly-got-it')
  await page.getByRole('button', { name: '03 Done' }).click()
  await expect(page.locator('.message.result')).toContainText('5 tickets')
})

test.describe('a browser that is not set to Russian', () => {
  test.use({ locale: 'en-US' })

  test('lands on English without a query parameter', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Suddenly got it.')
  })
})
