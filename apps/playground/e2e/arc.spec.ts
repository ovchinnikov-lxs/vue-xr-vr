import { expect, test, type Scene } from './fixtures'

// The patterns scene's <XrArc name="arc">, behind the viewer (turned by π,
// radius 1.2 m, centres 1.4 m up): panels "arc-a" … "arc-c" and a window
// "arc-window"; the "Arc +1" button (#arc-add) in front adds a panel.

test.use({ scenePath: '/?e2e&scene=patterns', readyLabel: 'Toasts follow me' })

type V = number[]
const flat = (p: V) => Math.hypot(p[0]!, p[2]!)
const angle = (p: V) => Math.atan2(p[0]!, p[2]!)

/** On the circle, at panel height, side by side without overlapping, facing the centre. */
async function expectOnArc(scene: Scene, labels: string[]) {
  // Behind the viewer, out of the first frames' work: a slow CI renderer lays them out late.
  await expect
    .poll(() => Promise.all(labels.map((l) => scene.worldCenter(l))).then((ps) => ps.every((p) => Math.abs(flat(p) - 1.2) < 0.005), () => false))
    .toBe(true)
  const points = await Promise.all(labels.map((l) => scene.worldCenter(l)))
  for (const p of points) {
    expect(flat(p)).toBeCloseTo(1.2, 2)
    expect(p[2]!).toBeGreaterThan(0)
  }
  const sorted = points.map(angle).sort((a, b) => a - b)
  // ~0.22 m wide each and 8 cm apart: about 0.25 rad between centres at 1.2 m.
  for (let i = 1; i < sorted.length; i++) expect((sorted[i]! - sorted[i - 1]!) * 1.2).toBeGreaterThan(0.25)
  // Centred behind the viewer (+z, angle 0).
  expect(Math.abs((sorted[0]! + sorted.at(-1)!) / 2)).toBeLessThan(0.02)
  for (const [i, label] of labels.entries()) {
    const yaw = await scene.yaw(label)
    const toCentre = Math.atan2(-points[i]![0]!, -points[i]![2]!)
    expect(Math.abs(Math.atan2(Math.sin(yaw - toCentre), Math.cos(yaw - toCentre)))).toBeLessThan(0.01)
  }
  return points
}

test('browser: panels and a window side by side on the arc; a new one re-arranges it', async ({ scene }) => {
  const before = await expectOnArc(scene, ['#arc-a', '#arc-b', '#arc-c', '#arc-window'])
  expect((await scene.worldCenter('#arc-a'))[1]).toBeCloseTo(1.4, 2)
  await scene.click('#arc-add')
  await expect.poll(() => scene.isShown('#arc-d')).toBe(true)
  await expect.poll(() => scene.worldCenter('#arc-d').then(flat, () => 0)).toBeCloseTo(1.2, 2)
  const after = await expectOnArc(scene, ['#arc-a', '#arc-b', '#arc-c', '#arc-window', '#arc-d'])
  // Re-centred: the first panel moved over by half a slot.
  expect(Math.abs(angle(after[0]!) - angle(before[0]!))).toBeGreaterThan(0.05)
})

test.describe('in the emulated Quest 3', () => {
  test.beforeEach(async ({ scene, page }) => {
    await scene.emulatorReady()
    await page.getByRole('button', { name: 'Enter VR' }).click()
    await expect.poll(() => scene.state()).toMatchObject({ presenting: true })
  })

  test('controller ray: Arc +1 adds a panel behind, and the arc re-centres', async ({ scene }) => {
    const before = await expectOnArc(scene, ['#arc-a', '#arc-b', '#arc-c', '#arc-window'])
    await scene.rayClick('right', '#arc-add')
    await expect.poll(() => scene.isShown('#arc-d')).toBe(true)
    await expect.poll(() => scene.worldCenter('#arc-d').then(flat, () => 0)).toBeCloseTo(1.2, 2)
    const after = await expectOnArc(scene, ['#arc-a', '#arc-b', '#arc-c', '#arc-window', '#arc-d'])
    expect(Math.abs(angle(after[0]!) - angle(before[0]!))).toBeGreaterThan(0.05)
  })

  test('hands: a window pinched off the arc stays where it was put', async ({ scene }) => {
    await expectOnArc(scene, ['#arc-a', '#arc-b', '#arc-c', '#arc-window'])
    await scene.setInputMode('hand')
    await scene.turnHead(180)
    await scene.pinchHold('right', '#arc-window.handle')
    await scene.moveHandBy('right', [0, 0.25, 0])
    await scene.releasePinch('right')
    const put = await scene.worldCenter('#arc-window')
    // The others close the gap it left.
    await expectOnArc(scene, ['#arc-a', '#arc-b', '#arc-c'])
    await scene.turnHead(0)
    await scene.poke('right', '#arc-add')
    await expect.poll(() => scene.isShown('#arc-d')).toBe(true)
    await expectOnArc(scene, ['#arc-a', '#arc-b', '#arc-c', '#arc-d'])
    const still = await scene.worldCenter('#arc-window')
    for (let i = 0; i < 3; i++) expect(still[i]!).toBeCloseTo(put[i]!, 3)
  })
})
