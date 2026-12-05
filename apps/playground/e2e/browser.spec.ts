import { expect, test } from './fixtures'

test.describe('in the browser', () => {
  test('lays out the panel and its text', async ({ scene }) => {
    expect(await scene.texts()).toEqual(
      expect.arrayContaining(['vue-xr-ui', 'Count: 0', 'In the browser', 'Increment', 'Reset', 'Mode']),
    )
    const [width, height] = (await scene.size('Increment'))!
    // Buttons never go below the theme's 48 dmm minimum target.
    expect(height).toBeGreaterThanOrEqual(48)
    expect(width).toBeGreaterThanOrEqual(48)
  })

  test('mouse click fires the button', async ({ scene }) => {
    await scene.click('Increment')
    await scene.expectText('Count: 1')
    await scene.click('Increment')
    await scene.expectText('Count: 2')
  })

  test('disabled button ignores clicks', async ({ scene, page }) => {
    await scene.click('Reset')
    await page.waitForTimeout(300)
    expect(await scene.texts()).toContain('Count: 0')

    await scene.click('Increment')
    await scene.expectText('Count: 1')
    await scene.click('Reset')
    await scene.expectText('Count: 0')
  })

  test('draws the main window in a handful of draw calls', async ({ scene, page }) => {
    // uikit batches each root: its panels in one or two instanced meshes, its
    // text in one per font weight. 9 calls for the main window (docs:
    // guide/performance), a few more for the Design panel beside it; a jump
    // means something stopped batching.
    await scene.expectText('Count: 0')
    await page.waitForFunction(() => window.__xrTest!.renderStats().calls >= 9)
    const { calls } = await page.evaluate(() => window.__xrTest!.renderStats())
    expect(calls).toBeLessThanOrEqual(16)
  })
})

test.describe('frame stats', () => {
  test.use({ scenePath: '/?e2e&stats' })

  test('?stats shows the frame rate and draw calls', async ({ scene }) => {
    await expect.poll(() => scene.texts().then((t) => t.some((l) => /\d+ fps/.test(l) && /draw calls/.test(l)))).toBe(true)
  })
})
