/** 行程點類型 */
export type StopKind = 'sight' | 'food' | 'lodging' | 'transit' | 'other'

export const STOP_KIND_LABEL: Record<StopKind, string> = {
  sight: '景點',
  food: '餐廳',
  lodging: '住宿',
  transit: '交通',
  other: '其他',
}

/** 各類型配色:hex 給地圖 pin,Tailwind class 給列表 */
export interface StopKindStyle {
  hex: string
  /** 序號圓圈 */
  circle: string
  /** Badge */
  badge: string
}

export const STOP_KIND_STYLE: Record<StopKind, StopKindStyle> = {
  sight: { hex: '#0d9488', circle: 'bg-teal-600', badge: 'bg-teal-100 text-teal-800' },
  food: { hex: '#ea580c', circle: 'bg-orange-600', badge: 'bg-orange-100 text-orange-800' },
  lodging: { hex: '#7c3aed', circle: 'bg-violet-600', badge: 'bg-violet-100 text-violet-800' },
  transit: { hex: '#475569', circle: 'bg-slate-600', badge: 'bg-slate-100 text-slate-800' },
  other: { hex: '#6b7280', circle: 'bg-gray-500', badge: 'bg-gray-100 text-gray-800' },
}

export const STOP_KINDS = Object.keys(STOP_KIND_LABEL) as StopKind[]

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
  /** 備案:不佔正式序號、地圖不連線、淡化顯示。缺值視為 false */
  isBackup?: boolean
  /** 子景點:所屬父 Stop(同日)。只允許一層,父不可再有父。order 為同父兄弟間排序 */
  parentId?: string
}

/** 記事類型:待買 / 注意事項 */
export type NoteKind = 'buy' | 'memo'

/** 旅程記事:屬整趟旅程,可選擇掛在某一天 */
export interface Note {
  id: string
  tripId: string
  kind: NoteKind
  text: string
  /** 只有待買用:已買。缺值視為 false */
  done?: boolean
  /** 指定第幾天;缺值 = 不限 */
  dayId?: string
  /** 同類型內排序,0 起 */
  order: number
}

/** 匯出/匯入格式 */
export interface TripExport {
  version: 1
  exportedAt: string
  trip: Trip
  days: Day[]
  stops: Stop[]
  /** 舊版匯出檔沒有 */
  notes?: Note[]
}
