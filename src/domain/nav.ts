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
 * 從行程點名稱取出店家/地點本名,供文字搜尋用。
 * 去掉「午餐:」「備案晚餐:」這類前綴、開頭的「(可選)」與結尾的「(已訂位)」註記。
 * 名稱是路線描述(含 →)時回傳空字串,代表不適合拿來搜尋。
 */
export function placeSearchName(name: string): string {
  if (/[→⇒]/.test(name)) return ''
  return name
    .replace(/^\s*[((][^))]*[))]\s*/, '')
    .replace(/^[^::]{1,8}[::]\s*/, '')
    .replace(/\s*[((][^))]*[))]\s*$/, '')
    .trim()
}

/**
 * 行程點在 Google Maps 的地點頁。
 * 優先 placeId(開完整地點卡),其次店名+地址文字搜尋(通常會直接開店家頁),
 * 名稱不適合搜尋時才退回座標(只有一根針)。
 */
export function googleMapsPlaceUrl(
  stop: Pick<Stop, 'name' | 'placeId' | 'lat' | 'lng' | 'address'>,
): string {
  const p = new URLSearchParams({ api: '1' })
  const searchName = placeSearchName(stop.name)
  if (stop.placeId) {
    p.set('query', stop.name)
    p.set('query_place_id', stop.placeId)
  } else if (searchName) {
    p.set('query', [searchName, stop.address].filter(Boolean).join(' '))
  } else if (stop.lat != null && stop.lng != null) {
    p.set('query', `${stop.lat},${stop.lng}`)
  } else {
    p.set('query', [stop.name, stop.address].filter(Boolean).join(' '))
  }
  return `https://www.google.com/maps/search/?${p.toString()}`
}
