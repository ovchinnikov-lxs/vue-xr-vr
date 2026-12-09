import { expect, test } from './fixtures'

// The Theme tab's "Own look" controls (src/components/CustomControls.vue)
// are built only from useXrCheckbox / useXrSlider / useXrSelect on XrBox,
// in a scrolling XrList; the select's options float in an XrPopupLayer.

const level = async (scene: { texts(): Promise<string[]> }) =>
  Number((await scene.texts()).find((t) => t.startsWith('Custom level: '))?.slice(14))

test.describe('controls built from the headless composables, in the browser', () => {
  test.beforeEach(async ({ scene }) => {
    await scene.click('Theme')
    await scene.expectText('Own look')
  })

  test('a mouse click flips the custom checkbox', async ({ scene }) => {
    await scene.click('#custom-check')
    await scene.expectText('Custom: on')
    await scene.click('#custom-check')
    await scene.expectText('Custom: off')
  })

  test('a mouse click and keys move the custom slider', async ({ scene, page }) => {
    await scene.click('#custom-slider', 0.92)
    await expect.poll(() => level(scene)).toBe(90)
    // Tab reaches it like a built-in control; arrows step it.
    for (let i = 0; i < 40 && (await scene.keyFocus()) !== '#custom-slider'; i++) await page.keyboard.press('Tab')
    expect(await scene.keyFocus()).toBe('#custom-slider')
    await page.keyboard.press('ArrowLeft')
    await expect.poll(() => level(scene)).toBe(80)
  })

  test('the custom select opens, chooses, and closes on a press outside', async ({ scene }) => {
    await scene.expectText('Speed: Normal')
    await scene.click('#custom-select')
    await expect.poll(() => scene.isShown('#custom-speed-fast')).toBe(true)
    await scene.click('#custom-speed-fast')
    await scene.expectText('Speed: Fast')
    await expect.poll(() => scene.isShown('#custom-speed-fast')).toBe(false)
    await scene.click('#custom-select')
    await expect.poll(() => scene.isShown('#custom-speed-slow')).toBe(true)
    await scene.click('Own look')
    await expect.poll(() => scene.isShown('#custom-speed-slow')).toBe(false)
    await scene.expectText('Speed: Fast')
  })

  test('the custom select floats its options past the scrolling list around it', async ({ scene }) => {
    await scene.click('#custom-select')
    await expect.poll(() => scene.isShown('#custom-speed-fast')).toBe(true)
    // Below the list's bottom edge: a child of the list would be clipped there.
    expect(await scene.inViewAt('#custom-speed-fast', '#custom-list')).toBeLessThan(-0.5)
    await scene.click('#custom-speed-fast')
    await scene.expectText('Speed: Fast')
  })

  test('parts restyle a built-in slider', async ({ scene }) => {
    expect(await scene.property('#parts-slider.track', 'height')).toBe(4)
    // The thumb stays centred on the value at its new size: 16 wide on a 4 high track.
    expect(await scene.property('#parts-slider.track.thumb', 'marginLeft')).toBe(-8)
    expect(await scene.property('#parts-slider.track.thumb', 'positionTop')).toBe(-10)
  })
})

test.describe('controls built from the headless composables, in the emulated Quest 3', () => {
  test.beforeEach(async ({ scene, page }) => {
    await scene.emulatorReady()
    await page.getByRole('button', { name: 'Enter VR' }).click()
    await expect.poll(() => scene.state()).toMatchObject({ presenting: true })
    await scene.rayClick('right', 'Theme')
    await scene.expectText('Own look')
  })

  test('a controller ray flips the checkbox and picks a speed', async ({ scene }) => {
    await scene.rayClick('right', '#custom-check')
    await scene.expectText('Custom: on')
    await scene.rayClick('right', '#custom-select')
    await expect.poll(() => scene.isShown('#custom-speed-slow')).toBe(true)
    await scene.rayClick('right', '#custom-speed-slow')
    await scene.expectText('Speed: Slow')
  })

  test('a controller ray drags the slider', async ({ scene }) => {
    await scene.rayDrag('right', '#custom-slider', 0.2, 0.7)
    await expect.poll(() => level(scene)).toBe(70)
  })

  test('a fingertip pokes the checkbox, the slider and the select', async ({ scene }) => {
    await scene.setInputMode('hand')
    await scene.poke('right', '#custom-check')
    await scene.expectText('Custom: on')
    await scene.poke('right', '#custom-slider', 0.5)
    await expect.poll(() => level(scene)).toBe(50)
    await scene.poke('right', '#custom-select')
    await expect.poll(() => scene.isShown('#custom-speed-fast')).toBe(true)
    await scene.poke('right', '#custom-speed-fast')
    await scene.expectText('Speed: Fast')
  })
})
