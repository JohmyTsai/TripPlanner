/** 行程點類型 */
export type StopKind = 'sight' | 'food' | 'lodging' | 'transit' | 'other'

export const STOP_KIND_LABEL: Record<StopKind, string> = {
  sight: '景點',
  food: '餐廳',
  lodging: '住宿',
  transit: '交通',
  other: '其他',
}

export interface LatLng {
  lat: number
  lng: number
}

/** 目的地:一個地點名稱 + 座標,搜尋偏向中心 */
export interface Place extends LatLng {
  name: string
  address?: string
  /** 階段 3 Google Places 用,階段 1 留空 */
  placeId?: string
}

export interface Trip {
  id: string
  name: string
  /** YYYY-MM-DD */
  startDate: string
  /** YYYY-MM-DD */
  endDate: string
  destination?: Place
  /** IANA 時區,如 Asia/Tokyo;僅記錄,時間一律存當地 */
  timezone?: string
  /** 階段 2 多人用,階段 1 固定 'local' */
  owner: string
  createdAt: string
  updatedAt: string
  /** 軟刪 */
  deletedAt?: string
}

export interface Day {
  id: string
  tripId: string
  /** YYYY-MM-DD */
  date: string
  title?: string
  note?: string
}

export interface Stop {
  id: string
  dayId: string
  tripId: string
  name: string
  kind: StopKind
  placeId?: string
  lat?: number
  lng?: number
  address?: string
  /** 當地時間 HH:mm,無時區 */
  startTime?: string
  /** 停留分鐘 */
  durationMin?: number
  url?: string
  note?: string
  /** 同日內排序,0 起 */
  order: number
}

/** 匯出/匯入格式 */
export interface TripExport {
  version: 1
  exportedAt: string
  trip: Trip
  days: Day[]
  stops: Stop[]
}
