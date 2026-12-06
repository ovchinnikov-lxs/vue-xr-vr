import { afterEach, describe, expect, it, vi } from 'vitest'
import { demoHome } from '../src/home/demoHome'
import { websocketUrl } from '../src/home/homeAssistant'
import { createHome } from '../src/home/useHome'
import type { EntityState } from '../src/home/types'

afterEach(() => vi.useRealTimers())

describe('websocketUrl', () => {
  it('maps http(s) to ws(s) and adds the API path', () => {
    expect(websocketUrl('http://homeassistant.local:8123')).toBe('ws://homeassistant.local:8123/api/websocket')
    expect(websocketUrl('https://my.ui.nabu.casa/')).toBe('wss://my.ui.nabu.casa/api/websocket')
    expect(websocketUrl('wss://x/api/websocket')).toBe('wss://x/api/websocket')
  })
})

describe('demo home', () => {
  it('answers a service call with a state change, like Home Assistant', async () => {
    vi.useFakeTimers()
    const changed: EntityState[] = []
    const backend = demoHome({ latency: 10 })
    await backend.start({ states() {}, changed: (_, s) => s && changed.push(s), lost() {} })
    const done = backend.call('light', 'turn_on', 'light.floor_lamp', { brightness_pct: 50 })
    await vi.advanceTimersByTimeAsync(10)
    await done
    expect(changed.at(-1)).toMatchObject({ entity_id: 'light.floor_lamp', state: 'on', attributes: { brightness: 128 } })
    backend.stop()
  })

  it('a flaky device fails its first command, then answers', async () => {
    vi.useFakeTimers()
    const backend = demoHome({ latency: 10, flaky: ['light.bedside'] })
    await backend.start({ states() {}, changed() {}, lost() {} })
    const first = backend.call('light', 'turn_on', 'light.bedside')
    const failed = expect(first).rejects.toThrow('Bedside did not answer.')
    await vi.advanceTimersByTimeAsync(10)
    await failed
    const second = backend.call('light', 'turn_on', 'light.bedside')
    await vi.advanceTimersByTimeAsync(10)
    await expect(second).resolves.toBeUndefined()
    backend.stop()
  })

  it('rejects a service it does not have', async () => {
    const backend = demoHome()
    await backend.start({ states() {}, changed() {}, lost() {} })
    await expect(backend.call('lock', 'unlock', 'lock.front')).rejects.toThrow('lock.unlock')
    backend.stop()
  })
})

describe('createHome', () => {
  it('groups the shown entities by area, lights first', async () => {
    const home = createHome()
    await home.connect({ source: 'demo', url: '', token: '' })
    expect(home.status.value).toBe('connected')
    const rooms = home.rooms.value
    expect(rooms.map((r) => r.name)).toEqual(['Living room', 'Kitchen', 'Bedroom'])
    expect(rooms[0]!.entities.map((e) => e.entity_id)).toEqual([
      'light.ceiling',
      'light.floor_lamp',
      'climate.living_room',
      'media_player.living_room',
    ])
    home.disconnect()
  })

  it('a failed command reaches the failure listeners with a Retry that works', async () => {
    const home = createHome()
    await home.connect({ source: 'demo', url: '', token: '' })
    const failures: Array<{ entityId: string; message: string; retry: () => Promise<boolean> }> = []
    const stop = home.onCallFailed((f) => failures.push(f))
    const before = home.states.value.get('light.kitchen_pendant')?.state
    // The demo's kitchen pendant misses its first command (see demoHome `flaky`).
    expect(await home.call('light', 'toggle', 'light.kitchen_pendant')).toBe(false)
    expect(failures).toHaveLength(1)
    expect(failures[0]).toMatchObject({ entityId: 'light.kitchen_pendant', message: expect.stringContaining('did not answer') })
    expect(await failures[0]!.retry()).toBe(true)
    await vi.waitFor(() => expect(home.states.value.get('light.kitchen_pendant')?.state).not.toBe(before))
    stop()
    expect(await home.call('light', 'nope', 'light.kitchen_pendant')).toBe(false)
    expect(failures).toHaveLength(1)
    home.disconnect()
  })
})

