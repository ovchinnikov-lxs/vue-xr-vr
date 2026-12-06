import { expect, test, type Scene } from './fixtures'
import type { Page } from '@playwright/test'

// Keyboard navigation: Tab moves through the scene's controls in template
// order, Enter / Space press, arrows step through tabs, radios, selects and
// sliders. The ring shows only after keyboard use.

/** Presses Tab until the ring is on `label` (at most `max` times). */
async function tabTo(page: Page, scene: Scene, label: string, max = 30) {
  for (let i = 0; i < max; i++) {
    await tab(page, scene)
    if ((await scene.keyFocus()) === label) return
  }
  throw new Error(`Tab never reached ${label} (last: ${await scene.keyFocus()})`)
}

/**
 * Presses a key that moves focus, and waits for the ring to move: on a slow
 * renderer (CI) reading it at once can see the old state, and the next
 * press would skip a control.
 */
async function tab(page: Page, scene: Scene, key = 'Tab') {
  const before = await scene.keyFocus()
  await page.keyboard.press(key)
  await expect
    .poll(() => scene.keyFocus(), { timeout: 2000 })
    .not.toBe(before)
    .catch(() => {})
}

/** Gives the canvas keyboard focus without pressing a control (a click on empty space). */
async function focusCanvas(page: Page) {
  await page.locator('canvas').focus()
}

test.describe('keyboard navigation', () => {
  test('Tab reaches the controls in order; Enter and Space press', async ({ scene, page }) => {
    await scene.expectText('Count: 0')
    await focusCanvas(page)
    expect(await scene.keyFocus()).toBeNull()
    await tab(page, scene)
    expect(await scene.keyFocus()).toBe('Controls')
    await tabTo(page, scene, 'Increment')
    await page.keyboard.press('Enter')
    await scene.expectText('Count: 1')
    await page.keyboard.press('Space')
    await scene.expectText('Count: 2')
    // Reset is enabled now and comes next; Shift+Tab goes back.
    await tab(page, scene)
    expect(await scene.keyFocus()).toBe('Reset')
    await tab(page, scene, 'Shift+Tab')
    expect(await scene.keyFocus()).toBe('Increment')
  })

  test('a disabled control is skipped', async ({ scene, page }) => {
    await scene.expectText('Count: 0')
    await focusCanvas(page)
    await tabTo(page, scene, 'Increment')
    // Reset is disabled at 0: Tab goes straight to Mode.
    await tab(page, scene)
    expect(await scene.keyFocus()).toBe('Mode')
  })

  test('arrows switch tabs and focus follows; the ring hides on a mouse press', async ({ scene, page }) => {
    await focusCanvas(page)
    await page.keyboard.press('Tab')
    await page.keyboard.press('ArrowRight')
    await scene.expectText('Pick a track')
    await expect.poll(() => scene.keyFocus()).toBe('List')
    await page.keyboard.press('ArrowLeft')
    await expect.poll(() => scene.isShown('Count: 0')).toBe(true)
    await expect.poll(() => scene.keyFocus()).toBe('Controls')

    await scene.click('Increment')
    await scene.expectText('Count: 1')
    expect(await scene.keyFocus()).toBeNull()
    // Tab goes on from the pressed control, as in the DOM.
    await tab(page, scene)
    expect(await scene.keyFocus()).toBe('Reset')
  })

  test('Tab moves from a text field to the next control and back', async ({ scene, page }) => {
    await scene.click('Type')
    await focusCanvas(page)
    await tabTo(page, scene, '#clear')
    await page.keyboard.press('Tab')
    // The field shows focus itself (no ring) and has the DOM focus.
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('INPUT')
    await tab(page, scene, 'Shift+Tab')
    expect(await scene.keyFocus()).toBe('#clear')
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('CANVAS')
  })

  test('arrows step a slider and a select', async ({ scene, page }) => {
    await focusCanvas(page)
    await tabTo(page, scene, '#volume')
    const before = await scene.texts()
    expect(before).toContain('Volume: 40')
    await page.keyboard.press('ArrowRight')
    await scene.expectText('Volume: 41')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await scene.expectText('Volume: 39')

    await scene.click('List')
    await focusCanvas(page)
    await tabTo(page, scene, '#artist')
    const first = await scene.texts()
    await page.keyboard.press('ArrowDown')
    await expect.poll(async () => (await scene.texts()).join('|')).not.toBe(first.join('|'))
  })

  test('Tab scrolls a list to the focused item', async ({ scene, page }) => {
    await scene.click('List')
    await focusCanvas(page)
    // The tab's list lays out a few frames later on a slow CI renderer.
    await expect.poll(() => scene.inViewAt('Track 10', '#tracks').then(Math.abs, () => 0)).toBeGreaterThan(0.5)
    await tabTo(page, scene, 'Track 10')
    await expect.poll(async () => Math.abs(await scene.inViewAt('Track 10', '#tracks'))).toBeLessThan(0.5)
    await tabTo(page, scene, 'Track 12')
    await expect.poll(async () => Math.abs(await scene.inViewAt('Track 12', '#tracks'))).toBeLessThan(0.5)
    // And back up.
    for (let i = 0; i < 11; i++) await tab(page, scene, 'Shift+Tab')
    expect(await scene.keyFocus()).toBe('Track 1')
    await expect.poll(async () => Math.abs(await scene.inViewAt('Track 1', '#tracks'))).toBeLessThan(0.5)
  })

  test('Tab stays inside an open dialog', async ({ scene, page }) => {
    await scene.click('Type')
    await focusCanvas(page)
    await tabTo(page, scene, '#clear')
    await page.keyboard.press('Enter')
    await expect.poll(() => scene.isShown('#clear-dialog')).toBe(true)
    // Let it lay out (a slow CI renderer takes a few frames).
    await page.evaluate(() => window.__xrTest!.frames(5))
    const seen = new Set<string | null>()
    for (let i = 0; i < 8; i++) {
      await tab(page, scene)
      seen.add(await scene.keyFocus())
    }
    // The dialog's own buttons (the note field shows focus itself: null), never the window behind.
    expect(seen).toContain('#clear-cancel')
    expect(seen).toContain('Clear')
    for (const behind of ['#clear', 'Type', 'Controls']) expect(seen).not.toContain(behind)
    // It wraps instead of leaving the canvas for the page.
    expect(await page.evaluate(() => document.activeElement?.tagName)).toMatch(/CANVAS|INPUT/)

    // Enter on Cancel closes it; Enter again must not press the hidden button, nor #clear behind.
    for (let i = 0; i < 8 && (await scene.keyFocus()) !== '#clear-cancel'; i++) await tab(page, scene)
    await page.keyboard.press('Enter')
    await expect.poll(() => scene.isShown('#clear-dialog')).toBe(false)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)
    expect(await scene.isShown('#clear-dialog')).toBe(false)
  })
})

test.describe('keyboard navigation in the emulated Quest 3', () => {
  test('a paired keyboard presses the focused control; tracked hands do not hide the ring', async ({ scene, page }) => {
    await scene.emulatorReady()
    await page.getByRole('button', { name: 'Enter VR' }).click()
    await expect.poll(() => scene.state()).toMatchObject({ presenting: true })
    await focusCanvas(page)
    await tabTo(page, scene, 'Increment')
    // Sphere pointers report presses on empty space all the time; give them a moment.
    await page.waitForTimeout(500)
    expect(await scene.keyFocus()).toBe('Increment')
    await page.keyboard.press('Enter')
    await scene.expectText('Count: 1')
  })
})
