import { describe, expect, it } from 'vitest'
import { googleMapsDirectionsUrl, googleMapsPlaceUrl, placeSearchName } from './nav'

describe('googleMapsDirectionsUrl', () => {
  it('只有目的地', () => {
    expect(googleMapsDirectionsUrl({ lat: 43.06, lng: 141.35 })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=43.06%2C141.35',
    )
  })
})

describe('placeSearchName', () => {
  it.each([
    ['午餐:ラッキーピエロ マリーナ末広店', 'ラッキーピエロ マリーナ末広店'],
    ['備案晚餐:世壱屋 札幌南二条店(海膽丼)', '世壱屋 札幌南二条店'],
    ['晚餐:ジンギスカン羊八 札幌本店(已訂位)', 'ジンギスカン羊八 札幌本店'],
    ['(可選)mont-bell 赤れんがテラス店', 'mont-bell 赤れんがテラス店'],
    ['北海道神宮', '北海道神宮'],
    ['逛街購物:狸小路 → 大通 → 札幌站', ''],
  ])('%s → %s', (input, expected) => {
    expect(placeSearchName(input)).toBe(expected)
  })
})

describe('googleMapsPlaceUrl', () => {
  it('有 placeId → query + query_place_id', () => {
    const u = new URL(googleMapsPlaceUrl({ name: '札幌時計台', placeId: 'ChIJx', lat: 1, lng: 2 }))
    expect(u.searchParams.get('query')).toBe('札幌時計台')
    expect(u.searchParams.get('query_place_id')).toBe('ChIJx')
  })
  it('無 placeId → 店名+地址文字搜尋,不用座標', () => {
    const u = new URL(
      googleMapsPlaceUrl({
        name: '午餐:ラッキーピエロ マリーナ末広店',
        address: '北海道函館市末広町14-17',
        lat: 41.76,
        lng: 140.71,
      }),
    )
    expect(u.searchParams.get('query')).toBe('ラッキーピエロ マリーナ末広店 北海道函館市末広町14-17')
    expect(u.searchParams.has('query_place_id')).toBe(false)
  })
  it('名稱是路線描述 → 退回座標', () => {
    const u = new URL(
      googleMapsPlaceUrl({ name: '逛街購物:狸小路 → 大通 → 札幌站', lat: 43.06, lng: 141.35 }),
    )
    expect(u.searchParams.get('query')).toBe('43.06,141.35')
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
