import { watch } from 'vue'
import type { Object3D } from 'three'
import type { Focusable, KeyFocus } from './focus'

/** The ARIA role a control is announced as. */
export type XrAccessibleRole = 'button' | 'checkbox' | 'switch' | 'slider' | 'radio' | 'tab' | 'combobox' | 'textbox'

/** What a screen reader says about a control: its role, name and state. */
export interface XrAccessibleInfo {
  role: XrAccessibleRole
  /** The name read out. Left out: the control's own text (its label, the text inside it). */
  label?: string
  /** checkbox, switch, radio: checked, or `'mixed'` for an indeterminate checkbox. */
  checked?: boolean | 'mixed'
  /** tab: the chosen one. */
  selected?: boolean
  /** combobox: its list is open. */
  expanded?: boolean
  /** slider: its value. */
  value?: number
  /** slider: the lowest value. */
  min?: number
  /** slider: the highest value. */
  max?: number
  /** Read instead of `value` (a select's chosen option, a text field's text). */
  valueText?: string
}

/**
 * The text a control shows, for its accessible name when it has no label:
 * the uikit Text nodes under it, in order. Not the focus ring or hidden parts.
 */
export function textOf(node: Object3D): string {
  const out: string[] = []
  const walk = (o: Object3D) => {
    if (o.name === 'focus-ring') return
    const uikit = o as { displayed?: { value: boolean }; properties?: { value?: { text?: unknown } } }
    if (uikit.displayed && !uikit.displayed.value) return
    const text = uikit.properties?.value?.text
    if (typeof text === 'string' || typeof text === 'number') {
      const s = String(text).trim()
      if (s) out.push(s)
    }
    for (const child of o.children) walk(child)
  }
  walk(node)
  return out.join(' ')
}

const ROLE_NAMES: Record<XrAccessibleRole, string> = {
  button: 'button',
  checkbox: 'checkbox',
  switch: 'switch',
  slider: 'slider',
  radio: 'radio button',
  tab: 'tab',
  combobox: 'pop-up button',
  textbox: 'text field',
}

/** One control as its mirror shows it: everything that ends up in DOM attributes. */
export interface MirroredControl {
  role: XrAccessibleRole
  label: string
  disabled: boolean
  info: XrAccessibleInfo
}

export function describeControl(f: Focusable): MirroredControl {
  const info = f.describe?.() ?? { role: 'button' }
  // A select or text field shows its value, not its name: do not name it by that.
  const ownText = info.role === 'combobox' || info.role === 'textbox' ? '' : textOf(f.node)
  return { role: info.role, label: info.label?.trim() || ownText, disabled: f.disabled(), info }
}

/** "Volume, slider, 40" — what the live region says when key focus moves while the canvas has DOM focus. */
export function announcement(c: MirroredControl): string {
  const { info } = c
  const parts = [c.label, ROLE_NAMES[c.role]]
  if (info.checked === 'mixed') parts.push('mixed')
  else if (info.checked != null) parts.push(c.role === 'switch' ? (info.checked ? 'on' : 'off') : info.checked ? 'checked' : 'not checked')
  if (info.selected) parts.push('selected')
  if (info.expanded != null) parts.push(info.expanded ? 'expanded' : 'collapsed')
  if (info.valueText != null && info.valueText !== '') parts.push(info.valueText)
  else if (info.value != null) parts.push(String(info.value))
  if (c.disabled) parts.push('dimmed')
  return parts.filter(Boolean).join(', ')
}

function attributes(c: MirroredControl): Record<string, string | undefined> {
  const { info } = c
  const ranged = c.role === 'slider'
  return {
    role: c.role,
    'aria-label': c.label || undefined,
    'aria-disabled': c.disabled ? 'true' : undefined,
    'aria-checked': info.checked == null ? undefined : String(info.checked),
    'aria-selected': info.selected == null ? undefined : String(info.selected),
    'aria-expanded': info.expanded == null ? undefined : String(info.expanded),
    'aria-valuenow': ranged && info.value != null ? String(info.value) : undefined,
    'aria-valuemin': ranged && info.min != null ? String(info.min) : undefined,
    'aria-valuemax': ranged && info.max != null ? String(info.max) : undefined,
    'aria-valuetext': ranged && info.valueText ? info.valueText : undefined,
    // A combobox or text field's current value is read from its content.
  }
}

/** Visually hidden, still read: the usual "sr-only" rule. */
const HIDDEN =
  'position:absolute;top:0;left:0;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap'

export interface ScreenReaderMirror {
  /** The hidden element that holds the mirror. */
  readonly root: HTMLElement
  /** Brings the DOM in line with the scene now (it also does so a few times a second). */
  sync(): void
  dispose(): void
}

/**
 * WebGL draws pixels a screen reader cannot read, and WebXR has no
 * accessibility tree. This keeps a visually hidden DOM copy of the scene's
 * controls next to the canvas: one element per control Tab can reach (and
 * the disabled ones, read as dimmed), with its role, name and state, in Tab
 * order. A screen reader's cursor can walk it and press its elements, which
 * act on the real controls; focusing one moves key focus (and the ring) to
 * the control. While the canvas itself has DOM focus (a keyboard user
 * Tabbing through the scene), a live region reads out each control that key
 * focus reaches, and its state when that changes.
 */
export function createScreenReaderMirror(
  keyFocus: KeyFocus,
  options: {
    host: HTMLElement
    before?: Node | null
    label: () => string
    /** The canvas: the live region speaks only while it has DOM focus. */
    canvas: HTMLElement
    /** False in an immersive session, where no screen reader runs: no polling then. */
    active?: () => boolean
    interval?: number
  },
): ScreenReaderMirror {
  const doc = options.host.ownerDocument
  const root = doc.createElement('div')
  root.setAttribute('data-xr-a11y', '')
  root.setAttribute('style', HIDDEN)
  const group = doc.createElement('div')
  group.setAttribute('role', 'group')
  const status = doc.createElement('div')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  status.setAttribute('aria-atomic', 'true')
  status.setAttribute('data-xr-a11y-status', '')
  root.append(group, status)
  options.host.insertBefore(root, options.before ?? null)

  const elements = new Map<Focusable, HTMLElement>()
  let spoken = ''

  // A screen reader left the mirror for the page: no ring in the scene, as when the canvas loses focus.
  root.addEventListener('focusout', (event) => {
    const to = event.relatedTarget as Node | null
    if (to && (root.contains(to) || to === options.canvas)) return
    // A text field's own input taking focus is still inside the scene.
    if (to && keyFocus.current.value?.focus) return
    keyFocus.visible.value = false
  })

  const elementFor = (f: Focusable) => {
    let el = elements.get(f)
    if (el) return el
    el = doc.createElement('div')
    el.tabIndex = -1
    elements.set(f, el)
    el.addEventListener('focus', () => {
      keyFocus.visible.value = true
      keyFocus.note(f)
      // A text field takes DOM focus itself, so typing reaches it; anything
      // else leaves DOM focus here, where the screen reader put it. Not
      // through keyFocus.set: it does nothing when f is current already.
      f.focus?.()
    })
    el.addEventListener('click', () => {
      if (f.disabled()) return
      keyFocus.note(f)
      f.focus?.()
      f.activate?.()
      sync()
    })
    el.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key !== 'Enter' && event.key !== ' ' && !event.key.startsWith('Arrow')) return
      keyFocus.note(f)
      keyFocus.visible.value = true
      if (keyFocus.key(event.key)) {
        event.preventDefault()
        sync()
        // An arrow on a tab or radio moves key focus to its neighbour (and DOM
        // focus to the canvas): bring the screen reader along to its element.
        const now = keyFocus.current.value
        if (now && now !== f && !now.focus) elements.get(now)?.focus()
      }
    })
    return el
  }

  const apply = (el: HTMLElement, c: MirroredControl) => {
    for (const [name, value] of Object.entries(attributes(c))) {
      if (value == null) {
        if (el.hasAttribute(name)) el.removeAttribute(name)
      } else if (el.getAttribute(name) !== value) el.setAttribute(name, value)
    }
    // A select reads its chosen option, a text field its text.
    const content = c.role === 'combobox' || c.role === 'textbox' ? (c.info.valueText ?? '') : ''
    if (el.textContent !== content) el.textContent = content
  }

  function sync() {
    const label = options.label()
    if (group.getAttribute('aria-label') !== label) group.setAttribute('aria-label', label)
    const list = keyFocus.controls()
    const keep = new Set(list)
    // Drop the gone ones first, so the loop below moves only new elements, not
    // the one a screen reader is on (moving it would lose its place).
    for (const [f, el] of elements) {
      if (keep.has(f)) continue
      el.remove()
      elements.delete(f)
    }
    let at = 0
    for (const f of list) {
      const el = elementFor(f)
      apply(el, describeControl(f))
      if (group.children[at] !== el) group.insertBefore(el, group.children[at] ?? null)
      at++
    }
    announce()
  }

  const announce = () => {
    const f = keyFocus.current.value
    if (!f || !keyFocus.visible.value || doc.activeElement !== options.canvas) {
      spoken = ''
      return
    }
    const text = announcement(describeControl(f))
    if (text === spoken) return
    spoken = text
    status.textContent = text
  }

  const stop = watch([keyFocus.current, keyFocus.visible], () => {
    if (!keyFocus.visible.value) spoken = ''
    announce()
  })
  const timer = setInterval(() => {
    if (doc.visibilityState !== 'hidden' && (options.active?.() ?? true)) sync()
  }, options.interval ?? 250)
  sync()

  return {
    root,
    sync,
    dispose() {
      clearInterval(timer)
      stop()
      root.remove()
      elements.clear()
    },
  }
}
