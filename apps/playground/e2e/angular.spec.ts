import { expect, test, type Scene } from './fixtures'

// The patterns scene's "far-toolbar" panel, 2.4 m ahead on the wall: an upper
// row of fixed-size icon buttons (first: "tb-fixed") and a lower row with
// angular-size 4° (first: "tb-angular"). Every press counts in the caption.

test.use({ scenePath: '/?e2e&scene=patterns', readyLabel: 'Toasts follow me' })

const caption = (n: number) => `Fixed size • angular-size 4° • ${n} presses`
const height = (scene: Scene, label: string) => scene.property(label, 'height') as Promise<number>
const degrees = (dmm: number, pixelSize: number, distance: number) => (2 * Math.atan((dmm * pixelSize) / 2 / distance) * 180) / Math.PI

async function distanceTo(scene: Scene, label: string) {
  const [head, at] = await Promise.all([scene.head(), scene.worldCenter(label)])
  return Math.hypot(...head.position.map((v, i) => v - at[i]!))
}

/** Angle the button's height subtends from the head right now. */
async function seen(scene: Scene, label: string) {
  const [h, pixelSize, d] = await Promise.all([height(scene, label), scene.property(label, 'pixelSize') as Promise<number>, distanceTo(scene, label)])
  return degrees(h, pixelSize, d)
}

// Outside a session `scene.head()` is the XR camera, not the view: compare the rows instead.
test('browser: the angular row is about three times the fixed row at 2.4 m; a click presses it', async ({ scene }) => {
  // 4° vs 56 dmm (about 1.3° at 2.4 m from a panel sized for reading distance).
  await expect.poll(async () => (await height(scene, '#tb-angular')) / (await height(scene, '#tb-fixed'))).toBeGreaterThan(2.5)
  await scene.click('#tb-angular')
  await scene.expectText(caption(1))
})

test.describe('in the emulated Quest 3', () => {
  test.beforeEach(async ({ scene, page }) => {
    await scene.emulatorReady()
    await page.getByRole('button', { name: 'Enter VR' }).click()
    await expect.poll(() => scene.state()).toMatchObject({ presenting: true })
  })

  test('stepping back: the angular button grows to keep 4°, the fixed one does not; ray and poke press it', async ({ scene }) => {
    await expect.poll(() => seen(scene, '#tb-angular')).toBeCloseTo(4, 0)
    const near = await height(scene, '#tb-angular')
    const fixed = await height(scene, '#tb-fixed')
    const { position } = await scene.head()
    await scene.moveHead([position[0]!, position[1]!, position[2]! + 1.2])
    await expect.poll(() => height(scene, '#tb-angular')).toBeGreaterThan(near * 1.3)
    await expect.poll(() => seen(scene, '#tb-angular')).toBeCloseTo(4, 0)
    expect(await height(scene, '#tb-fixed')).toBe(fixed)

    await scene.rayClick('right', '#tb-angular')
    await scene.expectText(caption(1))
    await scene.setInputMode('hand')
    await scene.poke('right', '#tb-angular')
    await scene.expectText(caption(2))
  })
})
