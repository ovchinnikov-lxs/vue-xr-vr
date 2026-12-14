import { expect, test, type Scene } from './fixtures'

// The Media tab: <XrMediaPlayer name="player" src="/media/clip.webm"> (12 s,
// a big seconds counter on it) and a caption "Playing at 3 s, muted" that
// shows its v-models.

/** The caption under the player: playing or paused, the whole second, muted. */
async function videoState(scene: Scene) {
  const text = (await scene.texts()).find((t) => /^(Playing|Paused) at /.test(t)) ?? ''
  const match = /^(Playing|Paused) at (\d+) s(, muted)?$/.exec(text)
  return { playing: match?.[1] === 'Playing', second: Number(match?.[2] ?? -1), muted: match?.[3] != null }
}

async function openMedia(scene: Scene, xr = false) {
  if (xr) await scene.rayClick('right', 'Media')
  else await scene.click('Media')
  await scene.ready('#player')
}

test.describe('media player in the browser', () => {
  test('a click on the picture plays, the play button pauses, the seek bar seeks', async ({ scene }) => {
    await openMedia(scene)
    expect(await videoState(scene)).toMatchObject({ playing: false, second: 0 })

    await scene.click('#player')
    await expect.poll(async () => (await videoState(scene)).playing).toBe(true)
    // It really plays: the playhead moves on.
    await expect.poll(async () => (await videoState(scene)).second, { timeout: 5000 }).toBeGreaterThanOrEqual(1)

    // While it plays the bar stays up as long as the mouse moves over it.
    await scene.click('#player.play')
    await expect.poll(async () => (await videoState(scene)).playing).toBe(false)

    await scene.click('#player.track', 0.75)
    await expect.poll(async () => (await videoState(scene)).second).toBe(9)
    await scene.expectText('0:09 / 0:12')

    // The picture shows the frame: the clip is blue to violet, the empty player grey.
    const at = await scene.screenPoint('#player', 0.15)
    await expect
      .poll(async () => {
        const [r, , b] = await scene.page.evaluate(({ x, y }) => window.__xrTest!.pixel(x, y), at)
        return b! - r!
      })
      .toBeGreaterThan(40)

    await scene.click('#player.mute')
    await expect.poll(async () => (await videoState(scene)).muted).toBe(true)
  })

  test('the bar hides while playing and comes back when the mouse moves over the player', async ({ scene, page }) => {
    await openMedia(scene)
    await scene.click('#player')
    await expect.poll(async () => (await videoState(scene)).playing).toBe(true)
    // Move the mouse off the scene's panels and wait out autoHide (3 s).
    await page.mouse.move(2, 2)
    await expect.poll(() => scene.isShown('#player.bar'), { timeout: 6000 }).toBe(false)
    const at = await scene.screenPoint('#player')
    await page.mouse.move(at.x, at.y, { steps: 4 })
    await expect.poll(() => scene.isShown('#player.bar')).toBe(true)
    expect((await videoState(scene)).playing).toBe(true)
  })
})

test.describe('media player in the emulated Quest 3', () => {
  test.beforeEach(async ({ scene, page }) => {
    await scene.emulatorReady()
    await page.getByRole('button', { name: 'Enter VR' }).click()
    await expect.poll(() => scene.state()).toMatchObject({ presenting: true })
    await openMedia(scene, true)
  })

  test('controller ray plays the picture and seeks on the bar', async ({ scene }) => {
    await scene.rayClick('right', '#player')
    // Synthetic XR input carries no user activation: it may only be allowed to play muted.
    await expect.poll(async () => (await videoState(scene)).playing).toBe(true)
    await scene.rayClick('right', '#player.play')
    await expect.poll(async () => (await videoState(scene)).playing).toBe(false)
    await scene.rayDrag('right', '#player.track', 0.2, 0.5)
    await expect.poll(async () => (await videoState(scene)).second).toBe(6)
  })

  test('a fingertip pokes play and slides the seek bar', async ({ scene }) => {
    await scene.setInputMode('hand')
    await scene.poke('right', '#player.play')
    await expect.poll(async () => (await videoState(scene)).playing).toBe(true)
    await scene.poke('right', '#player.play')
    await expect.poll(async () => (await videoState(scene)).playing).toBe(false)
    await scene.poke('left', '#player.track', 0.4, 0.25)
    await expect.poll(async () => (await videoState(scene)).second).toBe(3)
  })
})
