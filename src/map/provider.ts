import type { LatLng, Place } from '@/domain/types'

/**
 * 地點搜尋介面。
 * 階段 1:Nominatim(OSM);階段 3:Google Places。
 * 地圖顯示元件各自實作(Leaflet / Google),搜尋走此介面。
 */
export interface PlaceSearchProvider {
  /** 關鍵字搜尋;near 為偏向中心(Trip 目的地) */
  search(query: string, near?: LatLng, signal?: AbortSignal): Promise<Place[]>
}
