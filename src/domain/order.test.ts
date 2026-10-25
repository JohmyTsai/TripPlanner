import { describe, expect, it } from 'vitest'
import {
  childrenOf,
  displayLabels,
  displayNumbers,
  moveDown,
  moveStop,
  moveUp,
  renumber,
  siblingsOf,
  sortStops,
  topLevel,
} from './order'
import type { Stop } from './types'

const mk = (id: string, order: number): Stop => ({
  id,
  dayId: 'd',
  tripId: 't',
  name: id,
  kind: 'sight',
  order,
})
const ids = (s: Stop[]) => s.map((x) => x.id)
const orders = (s: Stop[]) => s.map((x) => x.order)

describe('order', () => {
  const list = [mk('c', 2), mk('a', 0), mk('b', 1)]

  it('sortStops', () => expect(ids(sortStops(list))).toEqual(['a', 'b', 'c']))
  it('renumber 補洞', () => {
    expect(orders(renumber([mk('a', 3), mk('b', 7)]))).toEqual([0, 1])
  })
  it('moveStop 0→2', () => {
    const r = moveStop(list, 0, 2)
    expect(ids(r)).toEqual(['b', 'c', 'a'])
    expect(orders(r)).toEqual([0, 1, 2])
  })
  it('moveStop 越界不動', () => expect(ids(moveStop(list, 0, 9))).toEqual(['a', 'b', 'c']))
  it('moveUp', () => expect(ids(moveUp(list, 'b'))).toEqual(['b', 'a', 'c']))
  it('moveUp 頂端不動', () => expect(ids(moveUp(list, 'a'))).toEqual(['a', 'b', 'c']))
  it('moveDown', () => expect(ids(moveDown(list, 'b'))).toEqual(['a', 'c', 'b']))
  it('moveDown 底端不動', () => expect(ids(moveDown(list, 'c'))).toEqual(['a', 'b', 'c']))
  it('displayNumbers 備案不佔號', () => {
    const l = [mk('a', 0), { ...mk('b', 1), isBackup: true }, mk('c', 2)]
    expect(displayNumbers(l)).toEqual([1, null, 2])
  })
  it('topLevel / childrenOf / siblingsOf', () => {
    const p = mk('p', 1)
    const c1 = { ...mk('c1', 1), parentId: 'p' }
    const c0 = { ...mk('c0', 0), parentId: 'p' }
    const all = [c1, mk('a', 0), p, c0]
    expect(ids(topLevel(all))).toEqual(['a', 'p'])
    expect(ids(childrenOf(all, 'p'))).toEqual(['c0', 'c1'])
    expect(ids(siblingsOf(all, c1))).toEqual(['c0', 'c1'])
    expect(ids(siblingsOf(all, p))).toEqual(['a', 'p'])
  })
  it('displayLabels 備案另編號', () => {
    const l = [
      mk('a', 0),
      { ...mk('b', 1), isBackup: true },
      mk('c', 2),
      { ...mk('d', 3), isBackup: true },
    ]
    expect(displayLabels(l)).toEqual(['1', '備1', '2', '備2'])
  })
  it('displayNumbers 全備案', () => {
    expect(displayNumbers([{ ...mk('a', 0), isBackup: true }])).toEqual([null])
  })
})
