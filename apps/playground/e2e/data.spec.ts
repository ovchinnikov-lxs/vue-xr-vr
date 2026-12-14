import { expect, test, type Scene } from './fixtures'

// The data scene (?scene=data): an XrTable "sensors" of 10 000 rows (Sensor,
// Room, Temp, Status; striped, sortable), a status line "Selected: … •
// Sort: … • Rows a–b of 10000", a "Jump to 5000" button, and an
// XrVirtualList "events" of 5 000 XrListItems ("Event 1"…) with
// "Picked: …" under it. Temp is 18 + ((i·37) mod 90)/10 for row i from 0:
// sorted ascending, Sensor 1, 91, 181… come first.

test.use({ scenePath: '/?e2e&scene=data', readyLabel: 'Sensor 1' })

const status = async (scene: Scene) => (await scene.texts()).find((t) => t.startsWith('Selected:')) ?? ''
const firstRow = async (scene: Scene) => Number(/Rows (\d+)/.exec(await status(scene))?.[1])
const sensorRows = async (scene: Scene) => (await scene.texts()).filter((t) => /^Sensor \d+$/.test(t)).length

test.describe('table and virtual list in the browser', () => {
  test('builds only the rows in view of 10 000', async ({ scene }) => {
    await expect.poll(() => status(scene)).toMatch(/Rows 1-\d+ of 10000$/)
    const built = await sensorRows(scene)
    expect(built).toBeGreaterThan(4)
    expect(built).toBeLessThan(20)
    expect((await scene.texts()).includes('Sensor 100')).toBe(false)
  })

  test('a header click sorts, a row click selects', async ({ scene }) => {
    await scene.click('Temp')
    await expect.poll(() => status(scene)).toContain('Sort: temp asc')
    await expect.poll(() => scene.isShown('Sensor 91')).toBe(true)
    await scene.click('Temp')
    await expect.poll(() => status(scene)).toContain('Sort: temp desc')
    await scene.click('Temp')
    await expect.poll(() => status(scene)).toContain('Sort: none')
    await scene.click('Sensor 3')
    await expect.poll(() => status(scene)).toContain('Selected: 3 ')
  })

  test('the wheel scrolls far, and rows keep coming', async ({ scene, page }) => {
    const body = await scene.screenPoint('Sensor 2')
    await page.mouse.move(body.x, body.y)
    for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 2000)
    await expect.poll(() => firstRow(scene)).toBeGreaterThan(50)
    expect(await sensorRows(scene)).toBeLessThan(20)
    expect((await scene.texts()).includes('Sensor 1')).toBe(false)
  })

  test('a mouse drag over the rows does not select (the mouse scrolls with the wheel)', async ({ scene, page }) => {
    await scene.mouseDragBy('Sensor 5', 0, -150)
    await page.waitForTimeout(300)
    expect(await status(scene)).toContain('Selected: none')
  })

  test('scrollToIndex jumps to row 5000; the event list picks an item', async ({ scene }) => {
    await scene.click('Jump to 5000')
    await expect.poll(() => scene.isShown('Sensor 5000')).toBe(true)
    await expect.poll(() => firstRow(scene)).toBe(5000)
    await scene.click('Event 2')
    await scene.expectText('Picked: Event 2')
  })
})

test.describe('table and virtual list in the emulated Quest 3', () => {
  test.beforeEach(async ({ scene, page }) => {
    await scene.emulatorReady()
    await page.getByRole('button', { name: 'Enter VR' }).click()
    await expect.poll(() => scene.state()).toMatchObject({ presenting: true })
  })

  test('a ray sorts, drags the body without selecting, and selects', async ({ scene }) => {
    await scene.rayClick('right', 'Room')
    await expect.poll(() => status(scene)).toContain('Sort: room asc')
    await scene.rayClick('right', 'Room')
    await scene.rayClick('right', 'Room')
    await expect.poll(() => status(scene)).toContain('Sort: none')

    await scene.rayCarry('right', 'Sensor 5', [0, 0.12, 0])
    await expect.poll(() => firstRow(scene)).toBeGreaterThan(2)
    expect(await status(scene)).toContain('Selected: none')
    // Wait for the coasting to stop, then tap a row well inside the view.
    let last = -1
    await expect
      .poll(async () => {
        const now = await firstRow(scene)
        const still = now === last
        last = now
        return still
      })
      .toBe(true)
    const target = `Sensor ${last + 2}`
    await scene.rayClick('right', target)
    await expect.poll(() => status(scene)).toContain(`Selected: ${last + 2} `)
  })

  test('a fingertip sorts, selects a row and picks an event', async ({ scene }) => {
    await scene.setInputMode('hand')
    await scene.poke('right', 'Temp')
    await expect.poll(() => status(scene)).toContain('Sort: temp asc')
    await scene.poke('right', 'Sensor 91')
    await expect.poll(() => status(scene)).toContain('Selected: 91 ')
    await scene.poke('right', 'Event 2')
    await scene.expectText('Picked: Event 2')
  })
})
