import type { LatLng } from './types'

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
