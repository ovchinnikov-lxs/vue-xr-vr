/** One Home Assistant entity, as its WebSocket API sends it. */
export interface EntityState {
  entity_id: string
  state: string
  attributes: Record<string, unknown>
}

export interface Area {
  id: string
  name: string
}

/** What a backend knows about the home besides the states. */
export interface HomeLayout {
  areas: Area[]
  /** Area id of each entity that has one (entity or its device). */
  entityArea: Record<string, string>
}

export interface HomeHandlers {
  /** Every state, once connected. */
  states(states: EntityState[]): void
  /** One entity changed (`new_state` null: it was removed). */
  changed(entityId: string, state: EntityState | null): void
  /** The connection dropped after it was up. */
  lost(reason: string): void
}

/** A smart home the dashboard can show and control: Home Assistant or the demo home. */
export interface HomeBackend {
  readonly kind: 'demo' | 'home-assistant'
  start(handlers: HomeHandlers): Promise<HomeLayout>
  call(domain: string, service: string, entityId: string, data?: Record<string, unknown>): Promise<void>
  stop(): void
}

/** The domains the dashboard draws. */
export const SHOWN_DOMAINS = ['light', 'climate', 'media_player'] as const
export type ShownDomain = (typeof SHOWN_DOMAINS)[number]

export const domainOf = (entityId: string) => entityId.slice(0, entityId.indexOf('.'))

export const friendlyName = (state: EntityState) =>
  (state.attributes.friendly_name as string | undefined) ?? state.entity_id.slice(state.entity_id.indexOf('.') + 1).replace(/_/g, ' ')
