import { expect, test, type Scene } from './fixtures'

// The patterns scene: <XrWindow name="player"> with an <XrOrnament
// name="controls" edge="bottom"> (previous / play / next), an <XrPopover
// name="more"> menu (rename / duplicate / delete) on its "…" button, and an
// <XrPopover name="cube-info" :target> at a mesh named "cube".

test.use({ scenePath: '/?e2e&scene=patterns', readyLabel: 'Toasts follow me' })

const menu = '#more-popup.popover'
const cubeInfo = '#cube-info-popup.popover'
const moved = (a: number[], b: number[]) => b.map((v, i) => v - a[i]!)

async function useMenu(scene: Scene, press: (label: string) => Promise<void>) {
  await press('#more-button')
  await expect.poll(() => scene.isShown(menu)).toBe(true)
  await press('#rename')
  await expect.poll(() => scene.isShown(menu)).toBe(false)
  await scene.expectText('Paused • Renamed')
  // A press outside closes it without acting.
  await press('#more-button')
  await expect.poll(() => scene.isShown(menu)).toBe(true)
  await press('Notifications')
  await expect.poll(() => scene.isShown(menu)).toBe(false)
  await scene.expectText('Paused • Renamed')
}

test.describe('contextual panels in the browser', () => {
  test('mouse: the ornament plays, and stays under the window while it is carried', async ({ scene }) => {
    await scene.click('#play')
    await scene.expectText('Playing • No action yet')
    await scene.click('#next')
    await scene.expectText('Track 2')
    const window = await scene.worldCenter('#player')
    const controls = await scene.worldCenter('#controls')
    expect(controls[1]).toBeLessThan(window[1])
    await scene.mouseDragBy('#player.handle', -80, -40)
    const dWindow = moved(window, await scene.worldCenter('#player'))
    expect(Math.hypot(...dWindow)).toBeGreaterThan(0.03)
    // The ornament is placed in the frame after the window moved: on a slow CI renderer it can lag a frame.
    await expect
      .poll(async () => {
        const dControls = moved(controls, await scene.worldCenter('#controls'))
        return Math.max(...dControls.map((d, i) => Math.abs(d - dWindow[i]!)))
      })
      .toBeLessThan(0.005)
    await scene.click('#play')
    await scene.expectText('Paused • No action yet')
  })

  test('mouse: a menu at a button; Escape closes it', async ({ scene, page }) => {
    await useMenu(scene, (l) => scene.click(l))
    await scene.click('#more-button')
    await expect.poll(() => scene.isShown(menu)).toBe(true)
    await page.keyboard.press('Escape')
    await expect.poll(() => scene.isShown(menu)).toBe(false)
    // The button toggles it too.
    await scene.click('#more-button')
    await expect.poll(() => scene.isShown(menu)).toBe(true)
    await scene.click('#more-button')
    await expect.poll(() => scene.isShown(menu)).toBe(false)
  })

  test('mouse: a popover at a 3D object', async ({ scene }) => {
    await scene.click('@cube')
    await expect.poll(() => scene.isShown(cubeInfo)).toBe(true)
    // Beside the cube, on its right as the viewer sees it.
    const cube = await scene.screenPoint('@cube')
    const panel = await scene.screenPoint(cubeInfo)
    expect(panel.x).toBeGreaterThan(cube.x)
    await scene.click('#cube-pink')
    await expect.poll(() => scene.isShown(cubeInfo)).toBe(false)
  })
})

test.describe('contextual panels in the emulated Quest 3', () => {
  test.beforeEach(async ({ scene, page }) => {
    await scene.emulatorReady()
    await page.getByRole('button', { name: 'Enter VR' }).click()
    await expect.poll(() => scene.state()).toMatchObject({ presenting: true })
  })

  test('controller ray: menu, ornament, carried window', async ({ scene }) => {
    await useMenu(scene, (l) => scene.rayClick('right', l))
    await scene.rayClick('right', '#play')
    await scene.expectText('Playing • Renamed')
    const window = await scene.worldCenter('#player')
    const controls = await scene.worldCenter('#controls')
    await scene.rayCarry('right', '#player.handle', [-0.15, 0.1, 0])
    const dWindow = moved(window, await scene.worldCenter('#player'))
    const dControls = moved(controls, await scene.worldCenter('#controls'))
    for (let i = 0; i < 3; i++) expect(dControls[i]).toBeCloseTo(dWindow[i]!, 2)
    await scene.rayClick('right', '#play')
    await scene.expectText('Paused • Renamed')
  })

  test('hands: poke the menu and the ornament, pinch the cube for its popover', async ({ scene }) => {
    await scene.setInputMode('hand')
    await useMenu(scene, (l) => scene.poke('right', l))
    await scene.poke('right', '#next')
    await scene.expectText('Track 2')
    // A 3D object: a pinch on the hand ray (fingertip touch is for UI).
    await scene.pinchClick('right', '@cube')
    await expect.poll(() => scene.isShown(cubeInfo)).toBe(true)
    await scene.poke('right', '#cube-blue')
    await expect.poll(() => scene.isShown(cubeInfo)).toBe(false)
  })
})
