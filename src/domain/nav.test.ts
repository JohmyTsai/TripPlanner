import { describe, expect, it } from 'vitest'
import { googleMapsDirectionsUrl, googleMapsPlaceUrl } from './nav'

describe('googleMapsDirectionsUrl', () => {
  it('只有目的地', () => {
    expect(googleMapsDirectionsUrl({ lat: 43.06, lng: 141.35 })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=43.06%2C141.35',
    )
  })
})

describe('googleMapsPlaceUrl', () => {
  it('有 placeId → query + query_place_id', () => {
    const u = new URL(googleMapsPlaceUrl({ name: '札幌時計台', placeId: 'ChIJx', lat: 1, lng: 2 }))
    expect(u.searchParams.get('query')).toBe('札幌時計台')
    expect(u.searchParams.get('query_place_id')).toBe('ChIJx')
  })
  it('無 placeId 有座標 → 座標', () => {
    const u = new URL(googleMapsPlaceUrl({ name: 'x', lat: 43.06, lng: 141.35 }))
    expect(u.searchParams.get('query')).toBe('43.06,141.35')
    expect(u.searchParams.has('query_place_id')).toBe(false)
  })
  it('都沒有 → 名稱+地址', () => {
    const u = new URL(googleMapsPlaceUrl({ name: '小樽運河', address: '北海道小樽市' }))
    expect(u.searchParams.get('query')).toBe('小樽運河 北海道小樽市')
  })
  it('只有名稱', () => {
    const u = new URL(googleMapsPlaceUrl({ name: '小樽運河' }))
    expect(u.searchParams.get('query')).toBe('小樽運河')
  })
})
