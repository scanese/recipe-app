import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const TITLE = 'Sweet & Spicy Korean Fried Chicken'
const openSeed = async (page: Page) => {
  await page.goto('./')
  await page.getByRole('link', { name: new RegExp(TITLE) }).click()
  await expect(page.getByRole('heading', { name: 'Ingredients', exact: true })).toBeVisible()
}
const cook = async (page: Page, step: number, servings = 2) => {
  await page.goto('./')
  await expect(page.getByRole('link', { name: new RegExp(TITLE) })).toBeVisible()
  await page.goto(`./#/recipe/recipe-korean-fried-chicken/cook?servings=${servings}&step=${step}`)
  await expect(page.getByText(`Step ${step} of 8`)).toBeVisible()
}
const SAFETY = 'Never put water on hot oil.'

test('scales ingredients but not times or temperatures, through to cook mode', async ({ page }) => {
  await openSeed(page)
  await page.getByRole('button', { name: 'More servings' }).click()
  await expect(page.getByText('3 servings')).toBeVisible()
  await expect(page.getByText('750 g')).toBeVisible()
  await expect(page.getByText('2 1/4 tbsp')).toBeVisible()
  await expect(page.getByText('170 °C · 6:00 per batch · 2 batches')).toBeVisible()
  await expect(page.getByText(SAFETY)).toHaveCount(4)
  await page.getByRole('link', { name: 'Start cooking' }).click()
  await expect(page.getByText('7 1/2 tbsp')).toBeVisible()
  await expect(page.getByText(SAFETY)).toHaveCount(0)
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText(SAFETY)).toBeInViewport()
})

test('timers stay right with the page frozen and after a reload, and sound at the end', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { tones: number }
    w.tones = 0
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when) { w.tones++; return start.call(this, when) }
  })
  await page.clock.install()
  await cook(page, 4)
  await page.getByRole('button', { name: /Batch 1/ }).click()
  await page.clock.runFor(60_000)
  await page.getByRole('button', { name: /Batch 2/ }).click()
  const timers = page.getByRole('region', { name: 'Timers' })
  await expect(timers.getByRole('listitem')).toHaveCount(2)
  await expect(timers.getByRole('listitem').first()).toContainText('First fry, batch 1')
  await expect(timers.getByRole('listitem').first()).toContainText('5:00')

  // Jumps ahead without running the ticks in between, like a suspended app.
  await page.clock.fastForward(120_000)
  await expect(timers.getByRole('listitem').first()).toContainText('3:00')
  await page.reload()
  await page.clock.runFor(500)
  await expect(timers.getByRole('listitem').first()).toContainText(/2:59|3:00/)
  await expect(timers.getByRole('listitem').last()).toContainText(/3:59|4:00/)

  await page.getByText('Step 4 of 8').click() // Sound needs a tap after a reload.
  await page.clock.fastForward(200_000)
  await expect(page.getByRole('button', { name: 'Stop First fry, batch 1' })).toBeVisible()
  await expect(timers.getByRole('listitem').first()).toContainText(/Done 0:(19|2\d) ago/)
  await page.clock.runFor(3000)
  expect(await page.evaluate(() => (window as unknown as { tones: number }).tones)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Stop First fry, batch 1' }).click()
  await expect(timers.getByRole('listitem')).toHaveCount(1)
})

test('keeps the screen awake in cook mode and takes the lock again after returning', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { locks: EventTarget[] }
    w.locks = []
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => {
      const lock = Object.assign(new EventTarget(), { released: false, release: async () => { lock.released = true } })
      w.locks.push(lock)
      return lock
    } } })
  })
  const held = () => page.evaluate(() => (window as unknown as { locks: Array<{ released: boolean }> }).locks.filter((l) => !l.released).length)
  await cook(page, 1)
  await expect(page.getByText('Screen stays on')).toBeVisible()
  await page.evaluate(() => {
    const lock = (window as unknown as { locks: Array<EventTarget & { released: boolean }> }).locks.at(-1)!
    lock.released = true
    lock.dispatchEvent(new Event('release'))
  })
  await expect(page.getByText('Screen may turn off')).toBeVisible()
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByText('Screen stays on')).toBeVisible()
  await page.getByRole('link', { name: 'Leave cook mode' }).click()
  await expect.poll(held).toBe(0)
})

test('works offline and can be installed', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  const cdp = await context.newCDPSession(page)
  const { errors } = await cdp.send('Page.getAppManifest')
  expect(errors).toEqual([])
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([])
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('link', { name: new RegExp(TITLE) }).click()
  await page.getByRole('link', { name: 'Start cooking' }).click()
  await expect(page.getByText('Step 1 of 8')).toBeVisible()
})

test('adds, edits, finds, duplicates and deletes a recipe', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Add' }).click()
  await page.getByRole('button', { name: 'Save recipe' }).click()
  await expect(page.getByText('Give the recipe a title')).toBeVisible()
  await page.getByLabel('Title').fill('Rice')
  await page.getByLabel('Tags').fill('side, quick')
  await page.getByRole('button', { name: 'Add ingredient' }).click()
  await page.getByLabel('Name').fill('jasmine rice')
  await page.getByLabel('Amount').fill('1 1/2')
  await page.getByLabel('Unit').fill('tbsp')
  await page.getByRole('button', { name: 'Add step' }).click()
  await page.getByLabel('Instructions').fill('Simmer.')
  await page.getByLabel('Timer (m:ss)').fill('12')
  await page.getByText('Ingredients used here').click()
  await page.getByLabel('1 1/2 tbsp jasmine rice').check()
  await page.getByRole('button', { name: 'Save recipe' }).click()
  await expect(page.getByText('12:00 timer')).toBeVisible()

  await page.getByLabel('What would you change next time?').fill('Less water')
  await page.getByRole('button', { name: 'Add note' }).click()
  await expect(page.getByText('Less water')).toBeVisible()
  await page.getByRole('button', { name: '4 stars' }).click()
  await expect(page.getByText('4 of 5')).toBeVisible()

  await page.getByRole('button', { name: 'Duplicate' }).click()
  await expect(page.getByLabel('Title').first()).toHaveValue('Rice (copy)')
  await page.getByLabel('Title').first().fill('Brown rice')
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(page.getByRole('heading', { name: 'Discard your changes?' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Save recipe' }).click()
  await expect(page.getByRole('heading', { name: 'Brown rice' })).toBeVisible()

  await page.getByRole('button', { name: 'Delete recipe' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete recipe' }).click()
  await expect(page.getByRole('link', { name: /Serves/ })).toHaveCount(2)
  await page.getByRole('searchbox').fill('jasmine')
  await expect(page.getByRole('link', { name: /Serves/ })).toHaveCount(1)
  await page.getByRole('searchbox').fill('')
  await page.getByRole('button', { name: 'Korean', exact: true }).click()
  await expect(page.getByRole('link', { name: /Serves/ })).toHaveCount(1)
})

test('exports a file that imports again, and refuses a bad one', async ({ page }) => {
  await page.goto('./#/settings')
  await expect(page.getByText('€8.95, sold out when checked on 29 Dec 2026')).toBeVisible()
  const waiting = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export recipes' }).click()
  const json = await readFile(await (await waiting).path(), 'utf8')
  const upload = (text: string) =>
    page.getByLabel('Import from file').setInputFiles({ name: 'r.json', mimeType: 'application/json', buffer: Buffer.from(text) })
  await upload(json.replace('"amount": 500', '"amount": "lots"'))
  await expect(page.getByText('Nothing was imported.')).toBeVisible()
  await upload(json.replaceAll('recipe-korean-fried-chicken', 'second').replace(TITLE, 'Second'))
  await page.getByRole('button', { name: 'Merge' }).click()
  await expect(page.getByText('Imported 1 recipe and 1 product.')).toBeVisible()
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(page.getByRole('link', { name: /Serves/ })).toHaveCount(2)
})

test('fits a 320 px screen without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await openSeed(page)
  const id = 'recipe/recipe-korean-fried-chicken'
  for (const path of ['', id, `${id}/edit`, `${id}/cook?step=4`, `${id}/cook?step=6`, 'settings', 'product/new']) {
    await page.goto(`./#/${path}`)
    await page.waitForTimeout(150)
    const extra = await page.evaluate(() =>
      Math.max(...[...document.querySelectorAll('html, main, main div')].map((e) => {
        const style = getComputedStyle(e)
        return e.tagName === 'HTML' || style.overflowY === 'auto' ? e.scrollWidth - e.clientWidth : 0
      })))
    expect(extra, path).toBeLessThanOrEqual(0)
  }
})
