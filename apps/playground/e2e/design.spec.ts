import { expect, test } from './fixtures'

// The Design panel (src/components/DesignSwitcher.vue) swaps the app theme
// for a preset (themePresets in @vue-xr-ui/tokens). A preset carries
// per-component styles (`components`), so every component changes shape,
// not only colour, and keeps working with every input.

test.describe('design presets, in the browser', () => {
  test('a preset restyles components and their parts, and back', async ({ scene }) => {
    expect(await scene.background('Increment')).toBe('#3d6cf2')

    await scene.click('Brutal')
    // Colours from the preset's tokens, a hard shadow from its XrButton style.
    await expect.poll(() => scene.background('Increment')).toBe('#ffd23f')
    expect(await scene.property('Increment', 'borderRightWidth')).toBe(6)
    expect(await scene.property('#design-panel', 'borderRightWidth')).toBe(9)

    await scene.click('Neon')
    // A part: the slider thumb turns into a diamond.
    await expect.poll(() => scene.property('#volume.track.thumb', 'transformRotateZ')).toBe(45)
    expect(await scene.property('#volume.track', 'height')).toBe(4)

    await scene.click('Default')
    await expect.poll(() => scene.background('Increment')).toBe('#3d6cf2')
    expect(await scene.property('#volume.track.thumb', 'transformRotateZ')).not.toBe(45)
  })

  test('controls keep working under a preset', async ({ scene }) => {
    await scene.click('Neon')
    await scene.click('Increment')
    await scene.expectText('Count: 1')
    await scene.click('Sound')
    await scene.expectText('Muted')
    await scene.click('Sound')
    await scene.click('#volume.track', 0.9)
    await scene.expectText('Volume: 90')
  })
})

test.describe('design presets, in the emulated Quest 3', () => {
  test.beforeEach(async ({ scene, page }) => {
    await scene.emulatorReady()
    await page.getByRole('button', { name: 'Enter VR' }).click()
    await expect.poll(() => scene.state()).toMatchObject({ presenting: true })
  })

  test('a controller ray picks a preset and presses a button', async ({ scene }) => {
    await scene.rayClick('right', 'Glass')
    await expect.poll(() => scene.background('Increment')).toBe('#f4f6fb')
    await scene.rayClick('right', 'Increment')
    await scene.expectText('Count: 1')
  })

  test('a fingertip presses the raised Clay controls', async ({ scene }) => {
    await scene.rayClick('right', 'Clay')
    // Clay buttons stand 8 dmm off the panel: the poke has to meet them there.
    await expect.poll(() => scene.property('Increment', 'transformTranslateZ')).toBe(8)
    await scene.setInputMode('hand')
    await scene.poke('right', 'Increment')
    await scene.expectText('Count: 1')
    await scene.poke('right', 'Sound')
    await scene.expectText('Muted')
  })
})
