import { expect, test } from './fixtures'
import type { Locator, Page } from '@playwright/test'

// Screen readers: XrScene mirrors the controls into a visually hidden DOM
// tree next to the canvas (runtime/a11y.ts). A screen reader walks and
// presses those elements; the scene must follow, and they must follow it.

const mirror = (page: Page) => page.locator('[data-xr-a11y]')
const control = (page: Page, role: string, label: string) => mirror(page).locator(`[role="${role}"][aria-label="${label}"]`)
/** What a screen reader's "press" does: a click on the element (it is 1 px and clipped, so no pointer click). */
const press = (el: Locator) => el.evaluate((e) => (e as HTMLElement).click())

test.describe('screen-reader mirror', () => {
  test("mirrors the main window's controls with their role, name and state", async ({ scene, page }) => {
    await scene.expectText('Count: 0')
    await expect(mirror(page).locator('[role=group]')).toHaveAttribute('aria-label', '3D scene')
    await expect(control(page, 'tab', 'Controls')).toHaveAttribute('aria-selected', 'true')
    await expect(control(page, 'tab', 'List')).toHaveAttribute('aria-selected', 'false')
    await expect(control(page, 'button', 'Increment')).toHaveCount(1)
    await expect(control(page, 'button', 'Reset')).toHaveAttribute('aria-disabled', 'true')
    await expect(control(page, 'switch', 'Sound')).toHaveAttribute('aria-checked', 'true')
    const volume = control(page, 'slider', 'Volume')
    await expect(volume).toHaveAttribute('aria-valuenow', '40')
    await expect(volume).toHaveAttribute('aria-valuemax', '100')
    // In Tab order: the tabs come before the buttons.
    const labels = await mirror(page).locator('[role=group] > *').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
    expect(labels.indexOf('Controls')).toBeLessThan(labels.indexOf('Increment'))
    expect(labels.indexOf('Increment')).toBeLessThan(labels.indexOf('Reset'))
  })

  test('pressing a mirrored control presses the real one, and its state follows', async ({ scene, page }) => {
    await scene.expectText('Count: 0')
    await press(control(page, 'button', 'Increment'))
    await scene.expectText('Count: 1')
    await expect(control(page, 'button', 'Reset')).not.toHaveAttribute('aria-disabled', 'true')
    await press(control(page, 'switch', 'Sound'))
    await scene.expectText('Muted')
    await expect(control(page, 'switch', 'Sound')).toHaveAttribute('aria-checked', 'false')
    await expect(control(page, 'slider', 'Volume')).toHaveAttribute('aria-disabled', 'true')
    // Another tab: its controls replace the old ones.
    await press(control(page, 'tab', 'List'))
    await expect(control(page, 'combobox', 'Artist')).toHaveCount(1)
    await expect(control(page, 'button', 'Increment')).toHaveCount(0)
  })

  test('focusing a mirrored control moves key focus there; arrows reach it', async ({ scene, page }) => {
    await scene.expectText('Volume: 40')
    const volume = control(page, 'slider', 'Volume')
    await volume.focus()
    await expect.poll(() => scene.keyFocus()).toBe('#volume')
    await page.keyboard.press('ArrowRight')
    await scene.expectText('Volume: 41')
    await expect(volume).toHaveAttribute('aria-valuenow', '41')
  })

  test('Tab on the canvas reads out each control it reaches', async ({ scene, page }) => {
    await scene.expectText('Count: 0')
    await page.locator('canvas').focus()
    await page.keyboard.press('Tab')
    const status = mirror(page).locator('[role=status]')
    await expect(status).toHaveText('Controls, tab, selected')
    await page.keyboard.press('Tab')
    await expect(status).toHaveText('List, tab')
  })
})
