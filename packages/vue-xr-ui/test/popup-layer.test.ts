// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { mount, press } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrBox } from '../src/components/XrBox'
import { XrList } from '../src/components/XrList'
import { XrPopupLayer } from '../src/components/XrPopupLayer'
import { useXrSelect, type XrSelectChoice } from '../src/composables/useXrControls'

const choices: XrSelectChoice<string>[] = [
  { label: 'Slow', value: 'slow' },
  { label: 'Fast', value: 'fast' },
]

// A select of one's own: useXrSelect + XrPopupLayer, its trigger inside a scrolling XrList.
async function customSelect() {
  const value = ref('slow')
  const hidden = ref(0)
  let api!: ReturnType<typeof useXrSelect<string>>
  const Probe = defineComponent({
    setup() {
      const trigger = ref()
      const list = ref()
      api = useXrSelect({ target: trigger, inside: [list], modelValue: value, options: choices, onUpdate: (v) => (value.value = v) })
      return () => [
        h(XrBox, { ref: trigger, name: 'speed', ui: { width: 120, height: 30, ...api.triggerHandlers } }),
        h(
          XrPopupLayer,
          {
            ref: list,
            anchor: trigger.value,
            open: api.open.value,
            onAnchorHidden: () => (hidden.value++, api.setOpen(false)),
          },
          () => choices.map((c) => h(XrBox, { name: `speed-${c.value}`, ui: { height: 30, ...api.optionHandlers(c) } })),
        ),
        h(XrBox, { name: 'filler', ui: { height: 400 } }),
      ]
    },
  })
  const t = mount(() => h(XrPanel, null, () => [h(XrList, { name: 'list', maxHeight: 100 }, () => [h(Probe)])]))
  await t.settle()
  const layer = () => t.byName<UikitComponent>('speed-popup')
  const settle = async () => {
    await nextTick()
    t.frame()
    await t.settle()
  }
  return { t, value, hidden, api: () => api, layer, settle }
}

describe('XrPopupLayer', () => {
  it('floats the content at the anchor as a root of its own, not clipped by the list', async () => {
    const s = await customSelect()
    // Closed, it is not in the scene yet.
    expect(s.layer).toThrow()
    press(s.t.byName('speed'))
    await s.settle()
    expect(s.api().open.value).toBe(true)
    const layer = s.layer()
    expect(layer.properties.value.display).toBe('flex')
    // Its own root in the scene, not a child of the list that scrolls.
    expect(layer.parent).toBe(s.t.scene)
    expect(layer.parentContainer.value).toBeUndefined()
    // Under the anchor, as wide as it.
    expect(layer.properties.value.anchorY).toBe('top')
    expect(layer.properties.value.width).toBe(s.t.byName<UikitComponent>('speed').size.value![0])
    // The trigger stays put: the options are not in its layout.
    expect(s.t.byName<UikitComponent>('filler').parentContainer.value).not.toBe(layer)
  })

  it('a press on an option inside the layer chooses it; it then hides', async () => {
    const s = await customSelect()
    press(s.t.byName('speed'))
    await s.settle()
    press(s.t.byName('speed-fast'))
    expect(s.value.value).toBe('fast')
    await s.settle()
    expect(s.layer().properties.value.display).toBe('none')
  })

  it('closes when the anchor scrolls out of its list', async () => {
    const s = await customSelect()
    press(s.t.byName('speed'))
    await s.settle()
    const list = s.t.byName<UikitComponent>('list')
    list.scrollPosition.value = [0, 200]
    await s.settle()
    expect(s.hidden.value).toBeGreaterThan(0)
    expect(s.api().open.value).toBe(false)
    expect(s.layer().properties.value.display).toBe('none')
  })
})
