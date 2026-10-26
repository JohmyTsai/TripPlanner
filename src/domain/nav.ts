import type { LatLng, Stop } from './types'

/** 開 Google Maps 導航網址,免 API key */
export function googleMapsDirectionsUrl(dest: LatLng, origin?: LatLng): string {
  const p = new URLSearchParams({ api: '1', destination: `${dest.lat},${dest.lng}` })
  if (origin) p.set('origin', `${origin.lat},${origin.lng}`)
  return `https://www.google.com/maps/dir/?${p.toString()}`
}

/** 在 Google Maps 查看地點 */
export function googleMapsSearchUrl(dest: LatLng): string {
  const p = new URLSearchParams({ api: '1', query: `${dest.lat},${dest.lng}` })
  return `https://www.google.com/maps/search/?${p.toString()}`
}

/**
 * 行程點在 Google Maps 的地點頁。
 * 優先 placeId(開完整地點卡),其次座標,最後名稱+地址文字搜尋。
 */
export function googleMapsPlaceUrl(
  stop: Pick<Stop, 'name' | 'placeId' | 'lat' | 'lng' | 'address'>,
): string {
  const p = new URLSearchParams({ api: '1' })
  if (stop.placeId) {
    p.set('query', stop.name)
    p.set('query_place_id', stop.placeId)
  } else if (stop.lat != null && stop.lng != null) {
    p.set('query', `${stop.lat},${stop.lng}`)
  } else {
    p.set('query', [stop.name, stop.address].filter(Boolean).join(' '))
  }
  return `https://www.google.com/maps/search/?${p.toString()}`
}
