import { expect, test } from './fixtures'

// The `?scene=objects` scene: a crate in <XrTransformHandles name="crate">
// (handles on hover, v-model on position, yaw and scale) and a lamp with
// handles always shown that only turns.

test.use({ scenePath: '/?e2e&scene=objects', readyLabel: 'Objects' })

const CRATE = '@crate.crate-mesh'
const delta = (a: number[], b: number[]) => b.map((v, i) => v - a[i]!)

test.describe('moving, turning and scaling with the mouse', () => {
  test('drags the crate, and v-model gets where it was put', async ({ scene }) => {
    const before = await scene.object('crate')
    await scene.mouseDragBy(CRATE, 100, -40)
    const after = await scene.object('crate')
    const d = delta(before.position, after.position)
    expect(d[0]).toBeGreaterThan(0.05)
    expect(d[1]).toBeGreaterThan(0.02)
    await scene.expectText('Last: move, ended 1')
    // The same transform went back into v-model: Reset puts it back.
    await scene.click('Reset')
    await expect.poll(async () => (await scene.object('crate')).position).toEqual(before.position)
  })

  test('a corner scales it, a side knob turns it', async ({ scene, page }) => {
    // Handles show while a pointer is on the crate.
    const at = await scene.screenPoint(CRATE)
    await page.mouse.move(at.x, at.y)
    await scene.mouseDragBy('@crate.scale-top-front-right', 50, -50)
    await expect.poll(async () => (await scene.object('crate-mesh')).scale).toBeGreaterThan(1.2)
    await scene.expectText('Last: scale, ended 1')

    await page.mouse.move(at.x, at.y)
    await scene.mouseDragBy('@crate.rotate-front-right', -90, 0)
    await expect.poll(async () => Math.abs((await scene.object('crate')).yaw)).toBeGreaterThan(0.3)
    await expect.poll(() => scene.texts()).toContainEqual(expect.stringMatching(/^Turned -?\d+°, scale \d\.\d\d$/))
  })

  test('the handles hide after the pointer leaves, and then catch no drag', async ({ scene, page }) => {
    expect((await scene.object('lamp.transform-handles')).visible).toBe(true)
    // Shown once, then hidden again.
    const at = await scene.screenPoint(CRATE)
    await page.mouse.move(at.x, at.y)
    await expect.poll(async () => (await scene.object('crate.transform-handles')).visible).toBe(true)
    await page.mouse.move(5, 5)
    await expect.poll(async () => (await scene.object('crate.transform-handles')).visible).toBe(false)
    // A drag from where the hidden corner is (outside the crate) scales nothing.
    await scene.mouseDragBy('@crate.scale-top-front-right', 50, -50)
    expect((await scene.object('crate-mesh')).scale).toBeCloseTo(1, 5)
    expect(await scene.texts()).not.toContain('Last: scale, ended 1')
  })
})

test.describe('in the emulated Quest 3', () => {
  test.beforeEach(async ({ scene, page }) => {
    await scene.emulatorReady()
    await page.getByRole('button', { name: 'Enter VR' }).click()
    await expect.poll(() => scene.state()).toMatchObject({ presenting: true })
  })

  test('a controller ray carries the crate', async ({ scene }) => {
    const before = await scene.object('crate')
    await scene.rayCarry('right', CRATE, [0.2, 0.1, 0])
    const d = delta(before.position, (await scene.object('crate')).position)
    expect(d[0]).toBeCloseTo(0.2, 1)
    expect(d[1]).toBeCloseTo(0.1, 1)
    await scene.expectText('Last: move, ended 1')
  })

  test('a ray turns the lamp by its knob', async ({ scene }) => {
    const before = (await scene.object('lamp')).yaw
    // Wait until the ray is on the knob before pulling the trigger: right
    // after entering VR a slow machine takes a while to give it a pointer.
    await scene.rayHold('right', '@lamp.rotate-front-right')
    await scene.moveHandBy('right', [-0.2, 0, 0])
    await scene.releaseTrigger('right')
    const after = (await scene.object('lamp')).yaw
    expect(Math.abs(after - before)).toBeGreaterThan(0.3)
    // Turning only: its size is unchanged.
    expect((await scene.object('lamp-shade')).scale).toBeCloseTo(1, 5)
  })

  test('two controllers pulled apart scale it up', async ({ scene }) => {
    await scene.rayHold('left', CRATE, 0.25)
    await scene.rayHold('right', CRATE, 0.75)
    await scene.moveHandBy('left', [-0.1, 0, 0])
    await scene.moveHandBy('right', [0.1, 0, 0])
    await scene.releaseTrigger('left')
    await scene.releaseTrigger('right')
    expect((await scene.object('crate-mesh')).scale).toBeGreaterThan(1.8)
    await scene.expectText('Last: both-hands, ended 1')
  })

  test('a hand pinches and carries it', async ({ scene, page }) => {
    await scene.setInputMode('hand')
    await scene.pinchHold('right', CRATE)
    // Measured once the pinch has settled: IWER closes the fingers a frame after the pinch starts.
    const before = await scene.object('crate')
    await scene.moveHandBy('right', [-0.15, 0.1, 0.05])
    await scene.releasePinch('right')
    const d = delta(before.position, (await scene.object('crate')).position)
    expect(d[0]).toBeCloseTo(-0.15, 1)
    expect(d[1]).toBeCloseTo(0.1, 1)
    expect(d[2]).toBeCloseTo(0.05, 1)
  })

  test('a pinch on a knob turns it', async ({ scene }) => {
    // A hand presses 3D objects by pinching: its grab pointer wins over the
    // fingertip's touch pointer on plain meshes (see CLAUDE.md).
    await scene.setInputMode('hand')
    await scene.pinchHold('right', '@lamp.rotate-front-right')
    const before = (await scene.object('lamp')).yaw
    await scene.moveHandBy('right', [-0.2, 0, 0])
    await scene.releasePinch('right')
    expect(Math.abs((await scene.object('lamp')).yaw - before)).toBeGreaterThan(0.3)
  })
})
