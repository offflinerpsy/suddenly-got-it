import { expect, test } from '@playwright/test'

test('the release opens both languages and runs Three.js without a network', async ({ page, context }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await context.setOffline(true)
  await page.goto(new URL('../dist/offline/vnezapno-ponyal-vse.html', import.meta.url).href)
  await expect(page.locator('#stage')).toHaveAttribute('data-render', 'webgl')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Внезапно понял всё.')
  await page.getByRole('button', { name: 'EN' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Suddenly got it.')
  await page.getByRole('button', { name: '03 Done' }).click()
  await expect(page.locator('.message.result')).toContainText('5 tickets')
  expect(errors).toEqual([])
})
