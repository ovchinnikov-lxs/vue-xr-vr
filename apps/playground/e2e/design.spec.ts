import { expect, test } from './fixtures'

// The Design panel (src/components/DesignSwitcher.vue) swaps the app theme
// for an example design (src/designs, built with the public theme API). A
// design carries
// per-component styles, panel shaders, ornaments and an entrance, so every
// component changes its whole look, not only colour, and keeps working with
// every input.

test.describe('example designs, in the browser', () => {
  test('a design restyles components, their shaders and ornaments, and back', async ({ scene }) => {
    expect(await scene.background('Increment')).toBe('#3d6cf2')
    expect(await scene.decorCount('#design-panel')).toBe(0)

    await scene.click('Holo HUD')
    // Colour from the tokens, the hologram shader, brackets instead of a border.
    await expect.poll(() => scene.background('Increment')).toBe('#3ff2ff')
    expect(await scene.panelEffect('Increment')).toBe('holo')
    expect(await scene.panelEffect('#design-panel')).toBe('holo')
    expect(await scene.property('#design-panel', 'borderRightWidth')).toBe(0)
    // Four corner brackets and a status tag on the panel; brackets on the button.
    expect(await scene.decorCount('#design-panel')).toBe(5)
    expect(await scene.decorCount('Increment')).toBe(4)
    // A part: the slider becomes a segmented meter with a bar thumb.
    expect(await scene.panelEffect('#volume.track')).toBe('segments')
    expect(await scene.property('#volume.track.thumb', 'width')).toBe(8)

    await scene.click('Riso Print')
    await expect.poll(() => scene.background('Increment')).toBe('#ff48b0')
    expect(await scene.panelEffect('#design-panel')).toBe('grain')
    // An ink plate behind the panel and a sticker (disc and text); an overprint on the button.
    expect(await scene.decorCount('#design-panel')).toBe(3)
    expect(await scene.decorCount('Increment')).toBe(1)

    await scene.click('Liquid Aurora')
    await expect.poll(() => scene.panelEffect('#design-panel')).toBe('aurora')
    // Two rippling rings around the primary button.
    expect(await scene.decorCount('Increment')).toBe(2)

    await scene.click('Default')
    await expect.poll(() => scene.background('Increment')).toBe('#3d6cf2')
    expect(await scene.panelEffect('Increment')).toBeNull()
    expect(await scene.decorCount('#design-panel')).toBe(0)
    expect(await scene.decorCount('Increment')).toBe(0)
  })

  test('controls keep working under a design', async ({ scene }) => {
    await scene.click('Holo HUD')
    await scene.click('Increment')
    await scene.expectText('Count: 1')
    await scene.click('Sound')
    await scene.expectText('Muted')
    await scene.click('Sound')
    await scene.click('#volume.track', 0.9)
    await scene.expectText('Volume: 90')
  })

  test('ornaments never catch the pointer', async ({ scene }) => {
    await scene.click('Riso Print')
    // The button's overprint covers most of it: the click still lands.
    await scene.click('Increment', 0.8)
    await scene.expectText('Count: 1')
  })
})

test.describe('example designs, in the emulated Quest 3', () => {
  test.beforeEach(async ({ scene, page }) => {
    await scene.emulatorReady()
    await page.getByRole('button', { name: 'Enter VR' }).click()
    await expect.poll(() => scene.state()).toMatchObject({ presenting: true })
  })

  test('a controller ray picks a design and presses a button', async ({ scene }) => {
    await scene.rayClick('right', 'Liquid Aurora')
    await expect.poll(() => scene.background('Increment')).toBe('#c9b8ff')
    await scene.rayClick('right', 'Increment')
    await scene.expectText('Count: 1')
  })

  test('a fingertip presses buttons under the Riso design', async ({ scene }) => {
    await scene.rayClick('right', 'Riso Print')
    await expect.poll(() => scene.background('Increment')).toBe('#ff48b0')
    await scene.setInputMode('hand')
    await scene.poke('right', 'Increment')
    await scene.expectText('Count: 1')
    await scene.poke('right', 'Sound')
    await scene.expectText('Muted')
  })
})
