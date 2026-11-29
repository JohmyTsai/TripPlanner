import { describe, expect, it } from 'vitest'
import {
  createNote,
  createStop,
  createTripDoc,
  deleteNote,
  deleteStop,
  moveStopToDay,
  reorderStops,
  syncDays,
  updateNote,
  updateStop,
  type Clock,
  type TripDoc,
} from './tripDoc'

function clock(): Clock {
  let n = 0
  let t = 0
  return {
    uid: () => `id${++n}`,
    now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, t++)).toISOString(),
  }
}

function setup() {
  const c = clock()
  let doc = createTripDoc({ name: 'T', startDate: '2026-12-11', endDate: '2026-12-12' }, c)
  const [d1, d2] = doc.days
  const add = (name: string, dayId = d1.id, parentId?: string) => {
    const r = createStop(doc, { name, kind: 'sight', dayId, tripId: doc.trip.id, parentId }, c)
    doc = r.doc
    return r.stop
  }
  return { c, get: () => doc, set: (d: TripDoc) => (doc = d), d1, d2, add }
}

const names = (doc: TripDoc, dayId: string, parentId?: string) =>
  doc.stops
    .filter((s) => s.dayId === dayId && (s.parentId ?? undefined) === parentId)
    .sort((a, b) => a.order - b.order)
    .map((s) => `${s.name}:${s.order}`)

describe('tripDoc', () => {
  it('createTripDoc 依起訖日建 Day', () => {
    const { get } = setup()
    expect(get().days.map((d) => d.date)).toEqual(['2026-12-11', '2026-12-12'])
    expect(get().trip.owner).toBe('local')
  })

  it('createStop 同層 order 遞增,子景點各自計數', () => {
    const { get, add, d1 } = setup()
    const a = add('A')
    add('B')
    add('a1', d1.id, a.id)
    expect(names(get(), d1.id)).toEqual(['A:0', 'B:1'])
    expect(names(get(), d1.id, a.id)).toEqual(['a1:0'])
  })

  it('createStop 不允許孫景點', () => {
    const { add, d1 } = setup()
    const a = add('A')
    const a1 = add('a1', d1.id, a.id)
    expect(() => add('x', d1.id, a1.id)).toThrow('子景點不能再有子景點')
  })

  it('deleteStop 連子景點一起刪並重編兄弟', () => {
    const { get, set, add, d1, c } = setup()
    const a = add('A')
    add('B')
    add('a1', d1.id, a.id)
    set(deleteStop(get(), a.id, c))
    expect(names(get(), d1.id)).toEqual(['B:0'])
    expect(get().stops).toHaveLength(1)
  })

  it('updateStop 改父層:放到新層最後,舊層重編', () => {
    const { get, set, add, d1, c } = setup()
    const a = add('A')
    const b = add('B')
    add('C')
    set(updateStop(get(), b.id, { parentId: a.id }, c))
    expect(names(get(), d1.id)).toEqual(['A:0', 'C:1'])
    expect(names(get(), d1.id, a.id)).toEqual(['B:0'])
  })

  it('updateStop 有子景點者不能變子景點', () => {
    const { get, add, d1, c } = setup()
    const a = add('A')
    const b = add('B')
    add('a1', d1.id, a.id)
    expect(() => updateStop(get(), a.id, { parentId: b.id }, c)).toThrow()
  })

  it('updateStop 清除欄位(undefined)不留殘值', () => {
    const { get, set, add, c } = setup()
    const a = add('A')
    set(updateStop(get(), a.id, { note: 'x' }, c))
    set(updateStop(get(), a.id, { note: undefined }, c))
    expect('note' in get().stops[0]).toBe(false)
  })

  it('reorderStops 依傳入順序重編', () => {
    const { get, set, add, d1, c } = setup()
    const a = add('A')
    const b = add('B')
    set(
      reorderStops(
        get(),
        [
          { ...b, order: 0 },
          { ...a, order: 1 },
        ],
        c,
      ),
    )
    expect(names(get(), d1.id)).toEqual(['B:0', 'A:1'])
  })

  it('moveStopToDay 搬到另一天最後、子景點跟著、舊日重編', () => {
    const { get, set, add, d1, d2, c } = setup()
    const a = add('A')
    add('B')
    add('a1', d1.id, a.id)
    add('X', d2.id)
    set(moveStopToDay(get(), a.id, d2.id, c))
    expect(names(get(), d1.id)).toEqual(['B:0'])
    expect(names(get(), d2.id)).toEqual(['X:0', 'A:1'])
    expect(names(get(), d2.id, a.id)).toEqual(['a1:0'])
  })

  it('moveStopToDay 子景點搬日後成頂層', () => {
    const { get, set, add, d1, d2, c } = setup()
    const a = add('A')
    const a1 = add('a1', d1.id, a.id)
    set(moveStopToDay(get(), a1.id, d2.id, c))
    expect(names(get(), d2.id)).toEqual(['a1:0'])
    expect(get().stops.find((s) => s.id === a1.id)?.parentId).toBeUndefined()
  })

  it('syncDays 有 Stop 的日子擋住縮短,不改任何 Day', () => {
    const { get, add, d2, c } = setup()
    add('X', d2.id)
    const r = syncDays(get(), '2026-12-11', '2026-12-11', c)
    expect(r.blocked.map((d) => d.date)).toEqual(['2026-12-12'])
    expect(r.doc.days).toHaveLength(2)
  })

  it('syncDays 延長補日並保持日期排序', () => {
    const { get, c } = setup()
    const r = syncDays(get(), '2026-12-10', '2026-12-13', c)
    expect(r.doc.days.map((d) => d.date)).toEqual([
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ])
  })

  it('createNote 各類型各自排序', () => {
    const { get, set, c } = setup()
    const tripId = get().trip.id
    for (const [kind, text] of [
      ['buy', 'a'],
      ['memo', 'm'],
      ['buy', 'b'],
    ] as const)
      set(createNote(get(), { tripId, kind, text }, c).doc)
    expect(get().notes.map((n) => `${n.kind}:${n.text}:${n.order}`)).toEqual([
      'buy:a:0',
      'memo:m:0',
      'buy:b:1',
    ])
  })

  it('updateNote 打勾、改日;清除 dayId 不留殘值;deleteNote 移除', () => {
    const { get, set, d1, c } = setup()
    const r = createNote(get(), { tripId: get().trip.id, kind: 'buy', text: 'a', dayId: d1.id }, c)
    set(updateNote(r.doc, r.note.id, { done: true, dayId: undefined }, c))
    expect(get().notes[0].done).toBe(true)
    expect('dayId' in get().notes[0]).toBe(false)
    set(deleteNote(get(), r.note.id, c))
    expect(get().notes).toHaveLength(0)
  })

  it('syncDays 刪掉的日子上的記事保留並改成不限日', () => {
    const { get, set, d1, d2, c } = setup()
    const tripId = get().trip.id
    set(createNote(get(), { tripId, kind: 'memo', text: 'x', dayId: d2.id }, c).doc)
    set(createNote(get(), { tripId, kind: 'memo', text: 'y', dayId: d1.id }, c).doc)
    const r = syncDays(get(), '2026-12-11', '2026-12-11', c)
    expect(r.blocked).toHaveLength(0)
    expect(r.doc.notes.map((n) => n.dayId)).toEqual([undefined, d1.id])
  })
})
