import { computed, ref, shallowRef, triggerRef } from 'vue'
import { demoHome } from './demoHome'
import { homeAssistant } from './homeAssistant'
import { domainOf, SHOWN_DOMAINS, type Area, type EntityState, type HomeBackend, type ShownDomain } from './types'

export type HomeStatus = 'idle' | 'connecting' | 'connected' | 'error'

export interface Connection {
  source: 'demo' | 'home-assistant'
  url: string
  token: string
}

const STORAGE_KEY = 'home-dashboard:connection'

/** Read and write the saved connection. The token stays in this browser only. */
export function loadConnection(): Connection {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Connection> | null
    if (saved) return { source: saved.source === 'home-assistant' ? 'home-assistant' : 'demo', url: saved.url ?? '', token: saved.token ?? '' }
  } catch {
    // Private mode or a corrupt entry: start from the demo home.
  }
  return { source: 'demo', url: '', token: '' }
}

export function saveConnection(connection: Connection) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(connection))
  } catch {
    // Not saved; it still works for this visit.
  }
}

export interface AreaView extends Area {
  entities: EntityState[]
}

/**
 * The home the dashboard shows: the states of the lights, thermostats and
 * speakers, grouped by area, kept live, and a way to call services. One
 * instance for the app.
 */
export function createHome() {
  const status = ref<HomeStatus>('idle')
  const error = ref('')
  const source = ref<Connection['source']>('demo')
  const states = shallowRef(new Map<string, EntityState>())
  const areas = shallowRef<Area[]>([])
  const entityArea = shallowRef<Record<string, string>>({})
  let backend: HomeBackend | undefined
  let attempt = 0

  const shown = (id: string) => (SHOWN_DOMAINS as readonly string[]).includes(domainOf(id))

  /** Areas with something to show, in registry order; entities without an area go to "Home". */
  const rooms = computed<AreaView[]>(() => {
    const byArea = new Map<string, EntityState[]>()
    for (const state of states.value.values()) {
      if (!shown(state.entity_id)) continue
      const area = entityArea.value[state.entity_id] ?? ''
      byArea.set(area, [...(byArea.get(area) ?? []), state])
    }
    const order = (s: EntityState) => SHOWN_DOMAINS.indexOf(domainOf(s.entity_id) as ShownDomain)
    const list: AreaView[] = [...areas.value, { id: '', name: 'Home' }]
      .filter((a) => byArea.has(a.id))
      .map((a) => ({ ...a, entities: byArea.get(a.id)!.sort((x, y) => order(x) - order(y)) }))
    return list
  })

  async function connect(connection: Connection) {
    disconnect()
    const mine = ++attempt
    source.value = connection.source
    status.value = 'connecting'
    error.value = ''
    const next = connection.source === 'home-assistant' ? homeAssistant(connection.url, connection.token) : demoHome()
    backend = next
    try {
      const layout = await next.start({
        states(list) {
          if (mine !== attempt) return
          states.value = new Map(list.map((s) => [s.entity_id, s]))
        },
        changed(id, state) {
          if (mine !== attempt) return
          if (state) states.value.set(id, state)
          else states.value.delete(id)
          triggerRef(states)
        },
        lost(reason) {
          if (mine !== attempt) return
          status.value = 'error'
          error.value = reason
        },
      })
      if (mine !== attempt) return
      areas.value = layout.areas
      entityArea.value = layout.entityArea
      status.value = 'connected'
    } catch (e) {
      if (mine !== attempt) return
      next.stop()
      status.value = 'error'
      error.value = e instanceof Error ? e.message : String(e)
    }
  }

  function disconnect() {
    attempt++
    backend?.stop()
    backend = undefined
    states.value = new Map()
    areas.value = []
    entityArea.value = {}
    status.value = 'idle'
  }

  /** Calls a service; a failure shows as the error line and does not throw. */
  async function call(domain: string, service: string, entityId: string, data?: Record<string, unknown>) {
    try {
      await backend?.call(domain, service, entityId, data)
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
    }
  }

  return { status, error, source, states, rooms, connect, disconnect, call }
}

export type Home = ReturnType<typeof createHome>
