import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, type VNodeChild } from 'vue'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { darkTheme } from '@vue-xr-ui/tokens'
import { mount, press } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrButton } from '../src/components/XrButton'
import { XrCheckbox } from '../src/components/XrCheckbox'
import { XrToggle } from '../src/components/XrToggle'
import { XrTabs } from '../src/components/XrTabs'
import { XR_THEME } from '../src/runtime/context'

const CHECK = '<svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>'

async function inPanel(content: () => VNodeChild) {
  const t = mount(() => h(XrPanel, null, () => content()))
  await t.settle()
  return t
}
const props = (node: UikitComponent) => node.properties.value as Record<string, unknown>
const text = (node: UikitComponent): string[] =>
  node.children.flatMap((c) => ((c as { constructor: { name: string } }).constructor.name === 'Text' ? [String((c as UikitComponent).properties.value.text)] : text(c as UikitComponent)))

describe('XrButton', () => {
  it('clicks on press and on Enter, not while disabled', async () => {
    const onClick = vi.fn()
    const disabled = ref(false)
    const t = await inPanel(() => [h(XrButton, { name: 'b', label: 'Save', disabled: disabled.value, onClick })])
    const b = t.byName<UikitComponent>('b')
    press(b)
    expect(onClick).toHaveBeenCalledTimes(1)
    t.keyFocus.move(1)
    expect(t.keyFocus.key('Enter')).toBe(true)
    expect(onClick).toHaveBeenLastCalledWith({ details: { type: 'keyboard' } })
    disabled.value = true
    await nextTick()
    press(b)
    expect(onClick).toHaveBeenCalledTimes(2)
    expect(props(b).cursor).toBe('not-allowed')
    expect(props(b).backgroundColor).toBe(darkTheme.colors.disabled)
  })

  it('variants and sizes: colours from the theme, never below the minimum target', async () => {
    const variant = ref<'primary' | 'secondary' | 'ghost'>('secondary')
    const size = ref<'sm' | 'md' | 'lg'>('sm')
    const t = await inPanel(() => [h(XrButton, { name: 'b', label: 'x', variant: variant.value, size: size.value, block: true })])
    const b = t.byName<UikitComponent>('b')
    expect(props(b).backgroundColor).toBe(darkTheme.colors.secondary)
    expect(props(b).height).toBe(darkTheme.interaction.minTarget)
    expect(props(b).alignSelf).toBe('stretch')
    variant.value = 'ghost'
    size.value = 'lg'
    await nextTick()
    expect(props(b).height).toBe(64)
    expect(props(b).color).toBe(darkTheme.colors.text)
  })

  it('an icon alone makes a round button; with a label it goes before or after', async () => {
    const end = ref(false)
    const t = await inPanel(() => [
      h(XrButton, { name: 'icon', icon: CHECK }),
      h(XrButton, { name: 'both', icon: CHECK, label: 'Ok', iconEnd: end.value }),
      h(XrButton, { name: 'slot' }, () => 'Slot text'),
      h(XrButton, { name: 'rich' }, () => [h(XrToggle, { name: 'inner' })]),
    ])
    const icon = t.byName<UikitComponent>('icon')
    expect(props(icon).width).toBe(props(icon).height)
    expect(props(icon).paddingLeft).toBe(0)
    const both = t.byName<UikitComponent>('both')
    const kinds = () => both.children.filter((c) => c.name !== 'focus-ring').map((c) => c.constructor.name)
    expect(kinds()).toEqual(['Content', 'Text'])
    end.value = true
    await nextTick()
    await nextTick()
    expect(kinds()).toEqual(['Text', 'Content'])
    expect(text(t.byName('slot'))).toEqual(['Slot text'])
    expect(t.byName('inner')).toBeTruthy()
  })
})

describe('XrCheckbox', () => {
  it('toggles v-model on press and on Space, reports the change', async () => {
    const model = ref(false)
    const onChange = vi.fn()
    const t = await inPanel(() => [h(XrCheckbox, { name: 'c', label: 'Agree', modelValue: model.value, 'onUpdate:modelValue': (v: boolean) => (model.value = v), onChange })])
    const c = t.byName<UikitComponent>('c')
    press(c)
    expect(model.value).toBe(true)
    await nextTick()
    expect(t.byName('mark')).toBeTruthy()
    t.keyFocus.move(1)
    t.keyFocus.key(' ')
    expect(model.value).toBe(false)
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('a press on the indeterminate dash checks it', async () => {
    // Checked underneath: the dash still checks, it does not toggle.
    const model = ref(true)
    const t = await inPanel(() => [h(XrCheckbox, { name: 'c', indeterminate: true, modelValue: model.value, 'onUpdate:modelValue': (v: boolean) => (model.value = v) }, () => 'Slot')])
    expect(t.byName<UikitComponent>('box').properties.value.backgroundColor).toBe(darkTheme.colors.primary)
    press(t.byName('c'))
    expect(model.value).toBe(true)
  })

  it('disabled: greyed out and inert', async () => {
    const onChange = vi.fn()
    const t = await inPanel(() => [h(XrCheckbox, { name: 'c', disabled: true, modelValue: true, onChange }, () => [h(XrToggle, { name: 'rich' })])])
    press(t.byName('c'))
    expect(onChange).not.toHaveBeenCalled()
    expect(t.byName<UikitComponent>('box').properties.value.backgroundColor).toBe(darkTheme.colors.disabled)
    expect(t.byName('rich')).toBeTruthy()
  })
})

describe('XrToggle', () => {
  it('switches on press and Enter, the thumb moves to the end', async () => {
    const model = ref(false)
    const t = await inPanel(() => [h(XrToggle, { name: 't', label: 'Wi-Fi', modelValue: model.value, 'onUpdate:modelValue': (v: boolean) => (model.value = v) })])
    const toggle = t.byName<UikitComponent>('t')
    const track = toggle.children.find((c) => c.name !== 'focus-ring' && c.constructor.name === 'Container') as UikitComponent
    expect(track.properties.value.justifyContent).toBe('flex-start')
    press(toggle)
    await nextTick()
    expect(model.value).toBe(true)
    expect(track.properties.value.justifyContent).toBe('flex-end')
    t.keyFocus.move(1)
    t.keyFocus.key('Enter')
    expect(model.value).toBe(false)
  })

  it('disabled: inert, with slot content', async () => {
    const onChange = vi.fn()
    const t = await inPanel(() => [h(XrToggle, { name: 't', disabled: true, onChange }, () => 'Slot')])
    press(t.byName('t'))
    expect(onChange).not.toHaveBeenCalled()
    expect(text(t.byName('t'))).toEqual(['Slot'])
  })
})

describe('XrTabs', () => {
  async function tabs(options: unknown[], extra: Record<string, unknown> = {}) {
    const model = ref('A')
    const onChange = vi.fn()
    const t = await inPanel(() => [h(XrTabs, { name: 'tabs', options, modelValue: model.value, 'onUpdate:modelValue': (v: string) => (model.value = v), onChange, ...extra })])
    const row = t.byName<UikitComponent>('tabs')
    return { t, model, onChange, row, tab: (i: number) => row.children[i] as UikitComponent }
  }

  it('chooses a tab on press, once; the chosen one is filled', async () => {
    const s = await tabs(['A', 'B', { label: 'Gone', value: 'C', disabled: true }])
    press(s.tab(1))
    press(s.tab(2))
    expect(s.model.value).toBe('B')
    expect(s.onChange).toHaveBeenCalledWith('B', { label: 'B', value: 'B' })
    await nextTick()
    press(s.tab(1))
    expect(s.onChange).toHaveBeenCalledTimes(1)
    expect(s.tab(1).properties.value.backgroundColor).toBe(darkTheme.colors.primary)
  })

  it('Left and Right step past disabled tabs, stop at the ends; Up and Down are not theirs', async () => {
    const s = await tabs(['A', { label: 'X', value: 'X', disabled: true }, 'B'])
    s.t.keyFocus.move(1)
    s.t.keyFocus.move(1)
    // Up and Down belong to the page (a list around it), even from the last tab.
    expect(s.t.keyFocus.key('ArrowUp')).toBe(false)
    expect(s.model.value).toBe('A')
    s.t.keyFocus.move(-1)
    expect(s.t.keyFocus.key('ArrowDown')).toBe(false)
    expect(s.model.value).toBe('A')
    expect(s.t.keyFocus.key('ArrowLeft')).toBe(false)
    expect(s.t.keyFocus.key('ArrowRight')).toBe(true)
    expect(s.model.value).toBe('B')
    expect(s.t.keyFocus.current.value?.node).toBe(s.tab(2))
    await nextTick()
    expect(s.t.keyFocus.key('Enter')).toBe(true)
    expect(s.onChange).toHaveBeenCalledTimes(1)
  })

  it('a disabled row ignores everything; block tabs share the width', async () => {
    const s = await tabs(['A', 'B'], { disabled: true, block: true })
    press(s.tab(1))
    expect(s.model.value).toBe('A')
    expect(s.row.properties.value.alignSelf).toBe('stretch')
    expect(s.tab(0).properties.value.flexGrow).toBe(1)
    expect(s.tab(0).properties.value.backgroundColor).toBe(darkTheme.colors.disabled)
  })

  it('a theme can restyle tabs through components.XrTabs', async () => {
    const theme = ref({ ...darkTheme, components: { XrTabs: { parts: { selected: { opacity: 0.5 } } } } })
    const t = mount(() => h(XrPanel, null, () => [h(XrTabs, { name: 'tabs', options: ['A'], modelValue: 'A' })]), [[XR_THEME, theme]])
    await t.settle()
    expect((t.byName<UikitComponent>('tabs').children[0] as UikitComponent).properties.value.opacity).toBe(0.5)
  })
})
