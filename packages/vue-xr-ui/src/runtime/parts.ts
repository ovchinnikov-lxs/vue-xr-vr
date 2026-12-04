import type { PropType } from 'vue'

/** Raw uikit (`@pmndrs/uikit`) properties per named part of a component, merged after its defaults. */
export type XrParts<Name extends string> = Partial<Record<Name, Record<string, unknown>>>

/** The `parts` prop of a component whose inner parts are `Name`. */
export const partsProp = <Name extends string>() => ({
  type: Object as PropType<XrParts<Name>>,
  default: () => ({}),
})
