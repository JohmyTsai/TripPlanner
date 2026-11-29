import { describe, expect, it } from 'vitest'
import { dayLabel, diffDays, enumerateDates } from './days'
import type { Day, Stop } from './types'

const day = (id: string, date: string): Day => ({ id, tripId: 't', date })
const stop = (dayId: string): Stop => ({
  id: crypto.randomUUID(),
  dayId,
  tripId: 't',
  name: 'x',
  kind: 'sight',
  order: 0,
})

describe('dayLabel', () => {
  it('帶星期', () => {
    expect(dayLabel('2026-12-11', 0)).toBe('D1 12-11(五)')
    expect(dayLabel('2026-12-13', 2)).toBe('D3 12-13(日)')
  })
})

describe('enumerateDates', () => {
  it('含起訖、跨年', () => {
    expect(enumerateDates('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ])
  })
  it('單日', () => {
    expect(enumerateDates('2026-05-01', '2026-05-01')).toEqual(['2026-05-01'])
  })
  it('訖早於起 → 空', () => {
    expect(enumerateDates('2026-05-02', '2026-05-01')).toEqual([])
  })
})

describe('diffDays', () => {
  const existing = [day('a', '2026-05-01'), day('b', '2026-05-02'), day('c', '2026-05-03')]

  it('延長補尾', () => {
    const r = diffDays(existing, '2026-05-01', '2026-05-05', [])
    expect(r.toAdd).toEqual(['2026-05-04', '2026-05-05'])
    expect(r.toRemove).toEqual([])
    expect(r.blocked).toEqual([])
  })
  it('縮短無 Stop → 刪', () => {
    const r = diffDays(existing, '2026-05-01', '2026-05-02', [])
    expect(r.toRemove.map((d) => d.id)).toEqual(['c'])
    expect(r.blocked).toEqual([])
  })
  it('縮短有 Stop → 擋', () => {
    const r = diffDays(existing, '2026-05-01', '2026-05-02', [stop('c')])
    expect(r.toRemove).toEqual([])
    expect(r.blocked.map((d) => d.id)).toEqual(['c'])
  })
  it('前移起日', () => {
    const r = diffDays(existing, '2026-04-30', '2026-05-03', [])
    expect(r.toAdd).toEqual(['2026-04-30'])
  })
})
