import type { EntityState, HomeBackend, HomeHandlers, HomeLayout } from './types'

/**
 * Home Assistant over its WebSocket API (https://developers.home-assistant.io/docs/api/websocket):
 * authenticate with a long-lived access token, read the states and the
 * area registry, subscribe to `state_changed`, call services.
 *
 * The page must reach Home Assistant over the same scheme: a page on https
 * (the deployed demo, a Quest) can only open `wss://`, so use Home
 * Assistant Cloud or a reverse proxy with TLS, or run the demo locally.
 */
export function homeAssistant(url: string, token: string): HomeBackend {
  let socket: WebSocket | undefined
  let nextId = 1
  const pending = new Map<number, { resolve(result: unknown): void; reject(error: Error): void }>()
  let stopped = false

  const send = <T>(message: Record<string, unknown>): Promise<T> => {
    const id = nextId++
    return new Promise<T>((resolve, reject) => {
      pending.set(id, { resolve: resolve as (r: unknown) => void, reject })
      socket!.send(JSON.stringify({ id, ...message }))
    })
  }

  return {
    kind: 'home-assistant',
    async start(handlers: HomeHandlers): Promise<HomeLayout> {
      stopped = false
      socket = new WebSocket(websocketUrl(url))
      let subscription = -1
      let ready = false
      await new Promise<void>((resolve, reject) => {
        const fail = (message: string) => {
          reject(new Error(message))
          socket?.close()
        }
        socket!.onerror = () => fail(`Could not reach ${websocketUrl(url)}.`)
        socket!.onclose = (event) => {
          for (const { reject: rejectCall } of pending.values()) rejectCall(new Error('Connection closed.'))
          pending.clear()
          if (!stopped && ready) handlers.lost(event.reason || 'Connection closed.')
          fail('Connection closed before it was ready.')
        }
        socket!.onmessage = (event) => {
          const message = JSON.parse(event.data as string)
          switch (message.type) {
            case 'auth_required':
              socket!.send(JSON.stringify({ type: 'auth', access_token: token }))
              break
            case 'auth_ok':
              ready = true
              resolve()
              break
            case 'auth_invalid':
              fail('Home Assistant refused the access token.')
              break
            case 'result': {
              const call = pending.get(message.id)
              pending.delete(message.id)
              if (!call) break
              if (message.success) call.resolve(message.result)
              else call.reject(new Error(message.error?.message ?? 'Request failed.'))
              break
            }
            case 'event':
              if (message.id === subscription) {
                const data = message.event?.data
                if (data?.entity_id) handlers.changed(data.entity_id, data.new_state ?? null)
              }
              break
          }
        }
      })

      // Subscribe first, so no change between the two is missed.
      const subscribe = send<unknown>({ type: 'subscribe_events', event_type: 'state_changed' })
      subscription = nextId - 1
      const [states, areas, entities, devices] = await Promise.all([
        send<EntityState[]>({ type: 'get_states' }),
        send<{ area_id: string; name: string }[]>({ type: 'config/area_registry/list' }),
        send<{ entity_id: string; area_id: string | null; device_id: string | null }[]>({ type: 'config/entity_registry/list' }),
        send<{ id: string; area_id: string | null }[]>({ type: 'config/device_registry/list' }),
        subscribe,
      ])
      handlers.states(states)
      const deviceArea = new Map(devices.map((d) => [d.id, d.area_id]))
      const entityArea: Record<string, string> = {}
      for (const entity of entities) {
        const area = entity.area_id ?? (entity.device_id ? deviceArea.get(entity.device_id) : null)
        if (area) entityArea[entity.entity_id] = area
      }
      return { areas: areas.map((a) => ({ id: a.area_id, name: a.name })), entityArea }
    },
    async call(domain, service, entityId, data = {}) {
      await send({ type: 'call_service', domain, service, service_data: data, target: { entity_id: entityId } })
    },
    stop() {
      stopped = true
      socket?.close()
      socket = undefined
    },
  }
}

/** `http://host:8123` → `ws://host:8123/api/websocket`; a bare host gets the page's scheme. */
export function websocketUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '')
  const withScheme = /^[a-z]+:\/\//i.test(trimmed)
    ? trimmed
    : `${typeof location !== 'undefined' && location.protocol === 'http:' ? 'http' : 'https'}://${trimmed}`
  const ws = withScheme.replace(/^http(s?):\/\//i, 'ws$1://')
  return ws.endsWith('/api/websocket') ? ws : `${ws}/api/websocket`
}
