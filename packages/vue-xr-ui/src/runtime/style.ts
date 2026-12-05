import { computed } from 'vue'
import type { ComponentParts, ComponentStyle, UiProps, XrComponentName } from '@vue-xr-ui/tokens'
import { useXrTheme } from '../composables/useXrTheme'
import type { XrParts } from './parts'
import { registerDecor } from './decor'

/**
 * A component's `ui` and `parts`, with the theme's styles for it
 * (`theme.components[name]`) merged under the instance's own: theme first,
 * then the props, one level deep (a part's `hover` from the props replaces
 * the theme's `hover` for that part).
 */
export function useComponentStyle<Name extends XrComponentName>(
  name: Name,
  props: { ui?: UiProps; parts?: XrParts<ComponentParts[Name]> },
): { readonly ui: UiProps; readonly parts: XrParts<ComponentParts[Name]> } {
  const theme = useXrTheme()
  const themed = computed<ComponentStyle>(() => {
    const entry = theme.value.components?.[name]
    return (typeof entry === 'function' ? entry(props as Readonly<Record<string, unknown>>) : entry) ?? {}
  })
  registerDecor(() => themed.value.decor)
  const ui = computed(() => {
    const base = themed.value.ui
    return base ? { ...base, ...props.ui } : (props.ui ?? {})
  })
  const parts = computed(() => {
    const base = themed.value.parts as Record<string, UiProps | undefined> | undefined
    const own = (props.parts ?? {}) as Record<string, UiProps | undefined>
    if (!base) return own
    const merged: Record<string, UiProps> = {}
    for (const key of new Set([...Object.keys(base), ...Object.keys(own)])) merged[key] = { ...base[key], ...own[key] }
    return merged
  })
  return {
    get ui() {
      return ui.value
    },
    get parts() {
      return parts.value as XrParts<ComponentParts[Name]>
    },
  }
}
