import { expect, test, type Scene } from './fixtures'

// The playground's patterns scene (`?scene=patterns`): a panel whose first
// save fails with a Retry toast, an XrNotificationCenter named "center", and
// an <XrToaster name="toaster" :duration="2500">.

test.use({ scenePath: '/?e2e&scene=patterns', readyLabel: 'Toasts follow me' })

/** Toasts are named `toast-<id>`; the demo gives its notifications ids. */
const toastShown = (scene: Scene, id: string) => scene.isShown(`#toaster.toast-${id}`)
/** Whether the history in the centre holds a title (it is inside "#center"). */
const inCenter = (scene: Scene, title: string) =>
  scene.page.evaluate((t) => {
    try {
      return window.__xrTest!.isShown('#center.notifications') && window.__xrTest!.texts().filter((x) => x === t).length > 0
    } catch {
      return false
    }
  }, title)

test.describe('notifications in the browser', () => {
  test('a failed save keeps Retry; Retry saves; success closes once seen; the centre keeps both', async ({ scene, page }) => {
    await scene.click('#save')
    await expect.poll(() => toastShown(scene, 'save-error')).toBe(true)
    // Longer than the toaster's 2.5 s: an error does not close on a timer.
    await page.waitForTimeout(3500)
    expect(await toastShown(scene, 'save-error')).toBe(true)
    await scene.expectText('Saved 0 times, 1 unread')

    await scene.click('#toaster.action')
    await scene.expectText('Saved 1 times, 1 unread')
    await expect.poll(() => scene.isShown('#toaster')).toBe(true)
    // The success toast is in view: it closes by itself.
    await expect.poll(() => scene.isShown('#toaster'), { timeout: 8000 }).toBe(false)
    expect(await inCenter(scene, 'Save failed')).toBe(true)
    expect(await inCenter(scene, 'Saved')).toBe(true)
    // Retry was pressed from the centre: the action is still there.
    await scene.click('#center.read-all')
    await scene.expectText('Saved 1 times, 0 unread')
  })

  test('the cross dismisses a toast, the centre removes and clears', async ({ scene }) => {
    await scene.click('#fail')
    await expect.poll(() => toastShown(scene, 'save-error')).toBe(true)
    await scene.click('#toaster.close')
    await expect.poll(() => scene.isShown('#toaster')).toBe(false)
    await scene.expectText('Saved 0 times, 0 unread')
    expect(await inCenter(scene, 'Save failed')).toBe(true)
    // Retry from the history, after the toast is gone.
    await scene.click('#center.action')
    await scene.expectText('Saved 1 times, 1 unread')
    await scene.click('#center.clear-all')
    await expect.poll(() => scene.isShown('#center.empty')).toBe(true)
  })
})

test.describe('notifications in the emulated Quest 3', () => {
  test.beforeEach(async ({ scene, page }) => {
    await scene.emulatorReady()
    await page.getByRole('button', { name: 'Enter VR' }).click()
    await expect.poll(() => scene.state()).toMatchObject({ presenting: true })
  })

  test('a toast out of view does not expire; it does once looked at', async ({ scene, page }) => {
    // Pin the toaster in front, then look away from it.
    await scene.rayClick('right', 'Toasts follow me')
    await scene.rayClick('right', '#info')
    await expect.poll(() => toastShown(scene, 'hello')).toBe(true)
    // A ray resting on a toast pauses it too: point both elsewhere (the
    // left controller's ray rests straight ahead, on the toaster).
    // In one step, right after it shows: on a slow CI runner the toast's
    // in-view time ran out between separate steps (16:32 on 2026-12-09).
    await page.evaluate(async () => {
      window.__xrTest!.aim('right', '#center')
      window.__xrTest!.aim('left', '#center')
      await window.__xrTest!.turnHead(150)
    })
    await page.waitForTimeout(4000)
    await scene.turnHead(0)
    expect(await toastShown(scene, 'hello')).toBe(true)
    await expect.poll(() => toastShown(scene, 'hello'), { timeout: 8000 }).toBe(false)
    expect(await inCenter(scene, 'Hello')).toBe(true)
  })

  test('controller ray: Retry in the toast runs the action', async ({ scene }) => {
    await scene.rayClick('right', '#save')
    await expect.poll(() => toastShown(scene, 'save-error')).toBe(true)
    await scene.rayClick('right', '#toaster.action')
    await scene.expectText('Saved 1 times, 1 unread')
  })

  test('fingertip: dismiss an error, the centre still shows it', async ({ scene }) => {
    await scene.setInputMode('hand')
    await scene.poke('right', '#fail')
    await expect.poll(() => toastShown(scene, 'save-error')).toBe(true)
    await scene.poke('right', '#toaster.close')
    await expect.poll(() => scene.isShown('#toaster')).toBe(false)
    expect(await inCenter(scene, 'Save failed')).toBe(true)
    await scene.poke('right', '#center.action')
    await scene.expectText('Saved 1 times, 1 unread')
  })
})
