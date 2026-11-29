import type { Day, Note, Stop, Trip, TripExport } from './types'

export function buildExport(
  trip: Trip,
  days: Day[],
  stops: Stop[],
  notes: Note[] = [],
): TripExport {
  return { version: 1, exportedAt: new Date().toISOString(), trip, days, stops, notes }
}

export class ImportError extends Error {}

/** 驗證並解析匯入 JSON;不合格丟 ImportError */
export function parseImport(json: string): TripExport {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    throw new ImportError('不是合法的 JSON')
  }
  if (!raw || typeof raw !== 'object') throw new ImportError('格式錯誤')
  const o = raw as Partial<TripExport>
  if (o.version !== 1) throw new ImportError(`不支援的版本:${String(o.version)}`)
  if (!o.trip || typeof o.trip.id !== 'string' || typeof o.trip.name !== 'string')
    throw new ImportError('缺少 trip')
  if (!Array.isArray(o.days) || !Array.isArray(o.stops)) throw new ImportError('缺少 days/stops')
  const dayIds = new Set(o.days.map((d) => d.id))
  for (const d of o.days) if (d.tripId !== o.trip.id) throw new ImportError('day.tripId 不一致')
  const byId = new Map(o.stops.map((s) => [s.id, s]))
  for (const s of o.stops) {
    if (s.tripId !== o.trip.id) throw new ImportError('stop.tripId 不一致')
    if (!dayIds.has(s.dayId)) throw new ImportError(`stop ${s.name} 指向不存在的 day`)
    if (s.parentId) {
      const p = byId.get(s.parentId)
      if (!p) throw new ImportError(`stop ${s.name} 指向不存在的父景點`)
      if (p.parentId) throw new ImportError(`stop ${s.name} 的父景點本身是子景點(只允許一層)`)
      if (p.dayId !== s.dayId) throw new ImportError(`stop ${s.name} 與父景點不同日`)
    }
  }
  if (o.notes !== undefined) {
    if (!Array.isArray(o.notes)) throw new ImportError('notes 格式錯誤')
    for (const n of o.notes) {
      if (!n || typeof n.text !== 'string' || (n.kind !== 'buy' && n.kind !== 'memo'))
        throw new ImportError('note 格式錯誤')
      if (n.tripId !== o.trip.id) throw new ImportError('note.tripId 不一致')
      if (n.dayId && !dayIds.has(n.dayId)) throw new ImportError(`記事 ${n.text} 指向不存在的 day`)
    }
  }
  return o as TripExport
}

/** 匯入時換新 id,避免與既有資料撞;回傳換過 id 的副本 */
export function remapIds(
  data: TripExport,
  newId: () => string = () => crypto.randomUUID(),
): TripExport {
  const tripId = newId()
  const dayMap = new Map<string, string>()
  const days = data.days.map((d) => {
    const id = newId()
    dayMap.set(d.id, id)
    return { ...d, id, tripId }
  })
  const stopMap = new Map<string, string>()
  for (const s of data.stops) stopMap.set(s.id, newId())
  const stops = data.stops.map((s) => ({
    ...s,
    id: stopMap.get(s.id)!,
    tripId,
    dayId: dayMap.get(s.dayId) ?? s.dayId,
    parentId: s.parentId ? (stopMap.get(s.parentId) ?? s.parentId) : undefined,
  }))
  const notes = (data.notes ?? []).map((n) => ({
    ...n,
    id: newId(),
    tripId,
    dayId: n.dayId ? dayMap.get(n.dayId) : undefined,
  }))
  return { ...data, trip: { ...data.trip, id: tripId }, days, stops, notes }
}
