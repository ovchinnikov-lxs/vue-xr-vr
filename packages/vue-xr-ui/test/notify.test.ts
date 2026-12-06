import { describe, expect, it, vi } from 'vitest'
import { createNotifier } from '../src/runtime/notify'

describe('createNotifier', () => {
  it('keeps a history, newest first, and counts unread', () => {
    const n = createNotifier()
    n.notify({ title: 'One' })
    n.notify({ title: 'Two', type: 'success' })
    expect(n.history.value.map((x) => x.title)).toEqual(['Two', 'One'])
    expect(n.toasts.value.map((x) => x.title)).toEqual(['One', 'Two'])
    expect(n.unread.value).toBe(2)
  })

  it('errors, warnings and actions stay; info and success may close', () => {
    const n = createNotifier()
    const ids = [
      n.notify({ title: 'info' }),
      n.notify({ title: 'ok', type: 'success' }),
      n.notify({ title: 'warn', type: 'warning' }),
      n.notify({ title: 'fail', type: 'error' }),
      n.notify({ title: 'undo', action: { label: 'Undo', onPress: () => {} } }),
      n.notify({ title: 'pinned', persistent: true }),
    ]
    expect(ids.map((id) => n.history.value.find((x) => x.id === id)!.persistent)).toEqual([false, false, true, true, true, true])
  })

  it('a dismissed or expired toast stays in the history; expired stays unread', () => {
    const n = createNotifier()
    const a = n.notify({ title: 'A' })
    const b = n.notify({ title: 'B', type: 'error' })
    n.expire(a)
    n.dismiss(b)
    expect(n.toasts.value).toEqual([])
    expect(n.history.value.map((x) => [x.title, x.read])).toEqual([
      ['B', true],
      ['A', false],
    ])
  })

  it('act runs the action once, closes the toast and marks it read', () => {
    const n = createNotifier()
    const retry = vi.fn()
    const id = n.notify({ title: 'Save failed', type: 'error', action: { label: 'Retry', onPress: retry } })
    n.act(id)
    expect(retry).toHaveBeenCalledTimes(1)
    expect(n.toasts.value).toEqual([])
    expect(n.unread.value).toBe(0)
    n.act('missing')
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('the same id replaces an entry and makes it news again', () => {
    const n = createNotifier()
    n.notify({ id: 'save', title: 'Saving…', persistent: true })
    n.notify({ title: 'Other' })
    n.markRead()
    n.notify({ id: 'save', title: 'Saved', type: 'success' })
    expect(n.history.value.map((x) => x.title)).toEqual(['Saved', 'Other'])
    expect(n.unread.value).toBe(1)
  })

  it('markRead, remove, clear and max', () => {
    const n = createNotifier({ max: 2 })
    const a = n.notify({ title: 'A' })
    n.notify({ title: 'B' })
    n.notify({ title: 'C' })
    expect(n.history.value.map((x) => x.title)).toEqual(['C', 'B'])
    expect(n.history.value.some((x) => x.id === a)).toBe(false)
    n.markRead(n.history.value[0]!.id)
    expect(n.unread.value).toBe(1)
    n.remove(n.history.value[0]!.id)
    expect(n.history.value.map((x) => x.title)).toEqual(['B'])
    n.clear()
    expect(n.history.value).toEqual([])
  })
})
