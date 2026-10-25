import { describe, expect, it } from 'vitest'
import { ImportError, buildExport, parseImport, remapIds } from './transfer'
import type { Day, Stop, Trip } from './types'

const trip: Trip = {
  id: 't1',
  name: '東京',
  startDate: '2026-05-01',
  endDate: '2026-05-02',
  owner: 'local',
  createdAt: 'x',
  updatedAt: 'x',
}
const days: Day[] = [
  { id: 'd1', tripId: 't1', date: '2026-05-01' },
  { id: 'd2', tripId: 't1', date: '2026-05-02' },
]
const stops: Stop[] = [
  { id: 's1', dayId: 'd1', tripId: 't1', name: '淺草', kind: 'sight', order: 0 },
]

describe('transfer', () => {
  it('round trip', () => {
    const json = JSON.stringify(buildExport(trip, days, stops))
    const r = parseImport(json)
    expect(r.trip.name).toBe('東京')
    expect(r.stops).toHaveLength(1)
  })
  it('非 JSON', () => expect(() => parseImport('{')).toThrow(ImportError))
  it('版本不符', () =>
    expect(() => parseImport(JSON.stringify({ version: 2, trip, days, stops }))).toThrow(/版本/))
  it('stop 指向不存在 day', () => {
    const bad = buildExport(trip, days, [{ ...stops[0], dayId: 'zz' }])
    expect(() => parseImport(JSON.stringify(bad))).toThrow(/不存在/)
  })
  it('parentId 指向不存在', () => {
    const bad = buildExport(trip, days, [{ ...stops[0], parentId: 'zz' }])
    expect(() => parseImport(JSON.stringify(bad))).toThrow(/父景點/)
  })
  it('parentId 只允許一層', () => {
    const p = stops[0]
    const c = { ...stops[0], id: 'c', parentId: 'p0' }
    const g = { ...stops[0], id: 'g', parentId: 'c' }
    const bad = buildExport(trip, days, [{ ...p, id: 'p0' }, c, g])
    expect(() => parseImport(JSON.stringify(bad))).toThrow(/一層/)
  })
  it('remapIds 換 parentId', () => {
    let n = 0
    const c = { ...stops[0], id: 'c', parentId: 's1' }
    const r = remapIds(buildExport(trip, days, [stops[0], c]), () => `n${++n}`)
    expect(r.stops[1].parentId).toBe(r.stops[0].id)
  })
  it('remapIds 保持關聯', () => {
    let n = 0
    const r = remapIds(buildExport(trip, days, stops), () => `n${++n}`)
    expect(r.trip.id).toBe('n1')
    expect(r.days.map((d) => d.tripId)).toEqual(['n1', 'n1'])
    expect(r.stops[0].tripId).toBe('n1')
    expect(r.stops[0].dayId).toBe(r.days[0].id)
  })
})
