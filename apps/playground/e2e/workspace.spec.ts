import { expect, test, type Scene } from './fixtures'

// The patterns scene's workspace: windows "player", "notes" (closable) and
// "arc-window" (behind, in the arc, mounted last: active at first) open,
// "mail" (closable, no position) closed; a "workspace-demo" panel with
// Recenter, Save layout, Restore, Notes and Mail buttons and a status line.

test.use({ scenePath: '/?e2e&scene=patterns', readyLabel: 'Toasts follow me' })

const status = (active: string, note = 'No layout saved') => `Workspace • Active: ${active} • ${note}`
const opacity = (scene: Scene, label: string) => scene.property(label, 'opacity')
const distance = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]!))

/** Close notes, make the player active, open mail: it must not cover the player. */
async function useWindows(scene: Scene, press: (label: string) => Promise<void>) {
  await scene.expectText(status('arc-window'))
  await expect.poll(() => opacity(scene, '#player')).toBe(0.8)
  await press('Press a window to make it active; the others dim.')
  await scene.expectText(status('notes'))
  await press('Track 1')
  await scene.expectText(status('player'))
  await expect.poll(() => opacity(scene, '#notes')).toBe(0.8)
  await expect.poll(() => opacity(scene, '#player')).not.toBe(0.8)

  await press('#notes.close')
  await expect.poll(() => scene.isShown('#notes')).toBe(false)

  await press('#open-mail')
  await expect.poll(() => scene.isShown('#mail')).toBe(true)
  await scene.expectText(status('mail'))
  const player = await scene.worldCenter('#player')
  // Each is ~0.33 m wide: centres further apart than that do not overlap.
  // Polled: it moves to its free place once laid out, a few frames after it opens.
  await expect.poll(() => scene.worldCenter('#mail').then((m) => Math.abs(m[0]! - player[0]!), () => 0)).toBeGreaterThan(0.33)
}

test.describe('workspace in the browser', () => {
  test('mouse: active window, close, a new window finds room', async ({ scene }) => {
    await useWindows(scene, (l) => scene.click(l))
  })

  test('mouse: recenter, then restore a saved layout', async ({ scene }) => {
    await scene.click('#save-layout')
    await scene.expectText(status('arc-window', 'Layout saved'))
    const before = await scene.worldCenter('#player')
    await scene.click('#recenter')
    // The player was off to the right: now it is in the arc in front.
    await expect.poll(async () => distance(before, await scene.worldCenter('#player'))).toBeGreaterThan(0.1)
    const notes = await scene.worldCenter('#notes')
    const player = await scene.worldCenter('#player')
    expect(notes[0]!).toBeLessThan(player[0]!)
    expect(Math.abs(notes[1]! - player[1]!)).toBeLessThan(0.01)
    // The window from the turned arc behind came to the front, facing the viewer (+z).
    const arcWindow = await scene.worldCenter('#arc-window')
    expect(arcWindow[2]!).toBeLessThan(0)
    expect(Math.abs(await scene.yaw('#arc-window') - Math.atan2(-arcWindow[0]!, -arcWindow[2]!))).toBeLessThan(0.05)
    await scene.click('#restore-layout')
    await expect.poll(async () => distance(before, await scene.worldCenter('#player'))).toBeLessThan(0.005)
  })
})

test.describe('workspace in the emulated Quest 3', () => {
  test.beforeEach(async ({ scene, page }) => {
    await scene.emulatorReady()
    await page.getByRole('button', { name: 'Enter VR' }).click()
    await expect.poll(() => scene.state()).toMatchObject({ presenting: true })
  })

  test('controller ray: active window, close, a new window finds room', async ({ scene }) => {
    await useWindows(scene, (l) => scene.rayClick('right', l))
    await scene.rayClick('right', '#mail.close')
    await expect.poll(() => scene.isShown('#mail')).toBe(false)
  })

  test('controller ray: save a layout, recenter, restore', async ({ scene }) => {
    await scene.rayClick('right', '#save-layout')
    await scene.expectText(status('arc-window', 'Layout saved'))
    const before = await scene.worldCenter('#player')
    await scene.rayClick('right', '#recenter')
    await expect.poll(async () => distance(before, await scene.worldCenter('#player'))).toBeGreaterThan(0.1)
    // Every open window in front of the viewer (-z), the arc's window too.
    for (const label of ['#player', '#notes', '#arc-window']) expect((await scene.worldCenter(label))[2]!).toBeLessThan(0)
    await scene.rayClick('right', '#restore-layout')
    await scene.expectText(status('arc-window', 'Layout restored'))
    await expect.poll(async () => distance(before, await scene.worldCenter('#player'))).toBeLessThan(0.005)
    // The arc's window went back behind the viewer.
    expect((await scene.worldCenter('#arc-window'))[2]!).toBeGreaterThan(0)
  })

  test('hands: poke close and open', async ({ scene }) => {
    await scene.setInputMode('hand')
    await useWindows(scene, (l) => scene.poke('right', l))
    await scene.poke('right', '#open-notes')
    await expect.poll(() => scene.isShown('#notes')).toBe(true)
    await scene.expectText(status('notes'))
  })
})
