import { describe, expect, it } from 'vitest'
import { displayNumbers, moveDown, moveStop, moveUp, renumber, sortStops } from './order'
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
  it('displayNumbers 全備案', () => {
    expect(displayNumbers([{ ...mk('a', 0), isBackup: true }])).toEqual([null])
  })
})
