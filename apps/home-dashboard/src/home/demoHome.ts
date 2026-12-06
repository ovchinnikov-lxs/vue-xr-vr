import type { EntityState, HomeBackend, HomeHandlers, HomeLayout } from './types'

/**
 * A home that lives in the page: three rooms with lights, a thermostat and
 * a speaker that answer like Home Assistant does (a short delay, then a
 * `state_changed`). The thermostat drifts toward its target and the track
 * plays on, so the dashboard has something to show without a server.
 */
export function demoHome(options: { latency?: number; tick?: number; flaky?: readonly string[] } = {}): HomeBackend {
  const latency = options.latency ?? 120
  // Devices whose first command times out, like a Zigbee bulb out of range:
  // the dashboard shows the failure with Retry, and Retry works.
  const flaky = new Set(options.flaky ?? ['light.kitchen_pendant'])
  const tickMs = options.tick ?? 1000
  let states = new Map<string, EntityState>()
  let handlers: HomeHandlers | undefined
  let timer: ReturnType<typeof setInterval> | undefined

  const set = (entityId: string, change: Partial<EntityState> & { attributes?: Record<string, unknown> }) => {
    const old = states.get(entityId)
    if (!old) return
    const next: EntityState = { ...old, ...change, attributes: { ...old.attributes, ...change.attributes } }
    states.set(entityId, next)
    handlers?.changed(entityId, next)
  }

  const tick = () => {
    for (const state of states.values()) {
      const a = state.attributes
      if (state.entity_id.startsWith('climate.') && state.state !== 'off') {
        const current = a.current_temperature as number
        const target = a.temperature as number
        if (Math.abs(current - target) >= 0.05) {
          set(state.entity_id, { attributes: { current_temperature: round(current + Math.sign(target - current) * 0.1, 1) } })
        }
      }
      if (state.entity_id.startsWith('media_player.') && state.state === 'playing') {
        const duration = a.media_duration as number
        const position = ((a.media_position as number) + tickMs / 1000) % duration
        set(state.entity_id, { attributes: { media_position: position } })
      }
    }
  }

  const tracks = [
    { media_title: 'Weightless', media_artist: 'Marconi Union', media_duration: 480 },
    { media_title: 'Clair de Lune', media_artist: 'Claude Debussy', media_duration: 300 },
    { media_title: 'Teardrop', media_artist: 'Massive Attack', media_duration: 330 },
  ]

  const services: Record<string, (id: string, data: Record<string, unknown>) => void> = {
    'light.turn_on': (id, data) => {
      const pct = data.brightness_pct as number | undefined
      set(id, { state: 'on', attributes: pct == null ? {} : { brightness: Math.round((pct / 100) * 255) } })
    },
    'light.turn_off': (id) => set(id, { state: 'off' }),
    'light.toggle': (id) => set(id, { state: states.get(id)?.state === 'on' ? 'off' : 'on' }),
    'climate.set_temperature': (id, data) => set(id, { attributes: { temperature: data.temperature as number } }),
    'climate.set_hvac_mode': (id, data) => set(id, { state: data.hvac_mode as string }),
    'media_player.media_play': (id) => set(id, { state: 'playing' }),
    'media_player.media_pause': (id) => set(id, { state: 'paused' }),
    'media_player.media_play_pause': (id) => set(id, { state: states.get(id)?.state === 'playing' ? 'paused' : 'playing' }),
    'media_player.volume_set': (id, data) => set(id, { attributes: { volume_level: data.volume_level as number } }),
    'media_player.media_next_track': (id) => skip(id, 1),
    'media_player.media_previous_track': (id) => skip(id, -1),
  }

  function skip(id: string, by: number) {
    const title = states.get(id)?.attributes.media_title
    const index = Math.max(0, tracks.findIndex((t) => t.media_title === title))
    set(id, { attributes: { ...tracks[(index + by + tracks.length) % tracks.length], media_position: 0 } })
  }

  return {
    kind: 'demo',
    async start(h) {
      handlers = h
      states = new Map(initialStates(tracks[0]!).map((s) => [s.entity_id, s]))
      h.states([...states.values()])
      timer = setInterval(tick, tickMs)
      return layout
    },
    call(domain, service, entityId, data = {}) {
      const run = services[`${domain}.${service}`]
      if (!run) return Promise.reject(new Error(`The demo home has no ${domain}.${service}.`))
      const fails = flaky.delete(entityId)
      return new Promise((resolve, reject) =>
        setTimeout(() => {
          if (fails) return reject(new Error(`${String(states.get(entityId)?.attributes.friendly_name ?? entityId)} did not answer.`))
          run(entityId, data)
          resolve()
        }, latency),
      )
    },
    stop() {
      clearInterval(timer)
      handlers = undefined
    },
  }
}

const round = (value: number, decimals: number) => Math.round(value * 10 ** decimals) / 10 ** decimals

const layout: HomeLayout = {
  areas: [
    { id: 'living_room', name: 'Living room' },
    { id: 'kitchen', name: 'Kitchen' },
    { id: 'bedroom', name: 'Bedroom' },
  ],
  entityArea: {
    'light.ceiling': 'living_room',
    'light.floor_lamp': 'living_room',
    'climate.living_room': 'living_room',
    'media_player.living_room': 'living_room',
    'light.kitchen_counter': 'kitchen',
    'light.kitchen_pendant': 'kitchen',
    'media_player.kitchen': 'kitchen',
    'light.bedside': 'bedroom',
    'climate.bedroom': 'bedroom',
  },
}

const light = (id: string, name: string, on: boolean, brightness: number): EntityState => ({
  entity_id: `light.${id}`,
  state: on ? 'on' : 'off',
  attributes: { friendly_name: name, brightness, supported_color_modes: ['brightness'] },
})

const climate = (id: string, name: string, current: number, target: number, mode: string): EntityState => ({
  entity_id: `climate.${id}`,
  state: mode,
  attributes: {
    friendly_name: name,
    current_temperature: current,
    temperature: target,
    min_temp: 7,
    max_temp: 30,
    target_temp_step: 0.5,
    hvac_modes: ['off', 'heat', 'cool', 'auto'],
    temperature_unit: '°C',
  },
})

const speaker = (id: string, name: string, state: string, volume: number, track: Record<string, unknown>): EntityState => ({
  entity_id: `media_player.${id}`,
  state,
  attributes: { friendly_name: name, volume_level: volume, media_position: 95, ...track },
})

function initialStates(track: Record<string, unknown>): EntityState[] {
  return [
    light('ceiling', 'Ceiling', true, 200),
    light('floor_lamp', 'Floor lamp', false, 120),
    climate('living_room', 'Thermostat', 21.4, 22, 'heat'),
    speaker('living_room', 'Speaker', 'playing', 0.35, track),
    light('kitchen_counter', 'Counter', true, 255),
    light('kitchen_pendant', 'Pendant', true, 90),
    speaker('kitchen', 'Kitchen radio', 'paused', 0.2, { media_title: 'Morning news', media_artist: 'Radio 1', media_duration: 1800 }),
    light('bedside', 'Bedside', false, 60),
    climate('bedroom', 'Bedroom heater', 19, 19, 'off'),
  ]
}
