import { diffDays } from './days'
import { childrenOf, renumber, siblingsOf, sortStops } from './order'
import type { Day, Note, Stop, Trip } from './types'

/**
 * 一趟旅程的完整資料(Trip + Day + Stop + Note)。
 * 雲端版以「一趟一份文件」存放;所有修改都是純函式:舊 doc → 新 doc。
 * 規則與 DexieTripRepository 相同。
 */
export interface TripDoc {
  trip: Trip
  days: Day[]
  stops: Stop[]
  /** 舊文件沒有此欄,讀入時補成 [] */
  notes: Note[]
}

export type NoteInput = Omit<Note, 'id' | 'order'>
export type NotePatch = Partial<Pick<Note, 'text' | 'done' | 'dayId'>>

export type TripInput = Pick<Trip, 'name' | 'startDate' | 'endDate' | 'destination' | 'timezone'>

export interface Clock {
  now: () => string
  uid: () => string
}

export const realClock: Clock = {
  now: () => new Date().toISOString(),
  uid: () => crypto.randomUUID(),
}

const sortDays = (days: Day[]) => [...days].sort((a, b) => a.date.localeCompare(b.date))

/** 用新版本取代 stops 中同 id 的項目 */
function putStops(stops: Stop[], changed: Stop[]): Stop[] {
  const m = new Map(changed.map((s) => [s.id, s]))
  return stops.map((s) => m.get(s.id) ?? s)
}

/** 同日同層兄弟(頂層或同父),已排序 */
function siblings(stops: Stop[], dayId: string, parentId?: string): Stop[] {
  const day = stops.filter((s) => s.dayId === dayId)
  return parentId ? childrenOf(day, parentId) : sortStops(day.filter((s) => !s.parentId))
}

function touch(doc: TripDoc, c: Clock): TripDoc {
  return { ...doc, trip: { ...doc.trip, updatedAt: c.now() } }
}

/** 去掉值為 undefined 的欄位(JSON 存不了 undefined,也避免殘留舊值) */
function clean<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

export function createTripDoc(input: TripInput, c: Clock = realClock): TripDoc {
  const t = c.now()
  const trip: Trip = clean({ id: c.uid(), owner: 'local', createdAt: t, updatedAt: t, ...input })
  const r = syncDays({ trip, days: [], stops: [], notes: [] }, trip.startDate, trip.endDate, c)
  return r.doc
}

export function updateTrip(
  doc: TripDoc,
  patch: Partial<Omit<Trip, 'id'>>,
  c: Clock = realClock,
): TripDoc {
  return { ...doc, trip: clean({ ...doc.trip, ...patch, updatedAt: c.now() }) }
}

export function deleteTrip(doc: TripDoc, c: Clock = realClock): TripDoc {
  return updateTrip(doc, { deletedAt: c.now() }, c)
}

export function updateDay(
  doc: TripDoc,
  id: string,
  patch: Partial<Pick<Day, 'title' | 'note'>>,
): TripDoc {
  return { ...doc, days: doc.days.map((d) => (d.id === id ? clean({ ...d, ...patch }) : d)) }
}

/** 依起訖日補缺、刪空;有擋住的 Day 時原樣返回 */
export function syncDays(
  doc: TripDoc,
  startDate: string,
  endDate: string,
  c: Clock = realClock,
): { doc: TripDoc; blocked: Day[] } {
  const { toAdd, toRemove, blocked } = diffDays(doc.days, startDate, endDate, doc.stops)
  if (blocked.length) return { doc, blocked }
  const gone = new Set(toRemove.map((d) => d.id))
  const days = sortDays([
    ...doc.days.filter((d) => !gone.has(d.id)),
    ...toAdd.map((date) => ({ id: c.uid(), tripId: doc.trip.id, date })),
  ])
  // 被刪掉的日子上的記事:保留,改成不限日
  const notes = doc.notes.some((n) => n.dayId && gone.has(n.dayId))
    ? doc.notes.map((n) => (n.dayId && gone.has(n.dayId) ? clean({ ...n, dayId: undefined }) : n))
    : doc.notes
  return { doc: { ...doc, days, notes }, blocked: [] }
}

/** 新增記事,放在同類型最後 */
export function createNote(
  doc: TripDoc,
  input: NoteInput,
  c: Clock = realClock,
): { doc: TripDoc; note: Note } {
  const same = doc.notes.filter((n) => n.kind === input.kind)
  const order = same.reduce((m, n) => Math.max(m, n.order + 1), 0)
  const note: Note = clean({ id: c.uid(), order, ...input })
  return { doc: touch({ ...doc, notes: [...doc.notes, note] }, c), note }
}

export function updateNote(
  doc: TripDoc,
  id: string,
  patch: NotePatch,
  c: Clock = realClock,
): TripDoc {
  if (!doc.notes.some((n) => n.id === id)) return doc
  const notes = doc.notes.map((n) => (n.id === id ? clean({ ...n, ...patch }) : n))
  return touch({ ...doc, notes }, c)
}

export function deleteNote(doc: TripDoc, id: string, c: Clock = realClock): TripDoc {
  if (!doc.notes.some((n) => n.id === id)) return doc
  return touch({ ...doc, notes: doc.notes.filter((n) => n.id !== id) }, c)
}

export function createStop(
  doc: TripDoc,
  input: Omit<Stop, 'id' | 'order'>,
  c: Clock = realClock,
): { doc: TripDoc; stop: Stop } {
  if (input.parentId) {
    const p = doc.stops.find((s) => s.id === input.parentId)
    if (!p) throw new Error('父景點不存在')
    if (p.parentId) throw new Error('子景點不能再有子景點')
  }
  const order = siblings(doc.stops, input.dayId, input.parentId).length
  const stop: Stop = clean({ id: c.uid(), order, ...input })
  return { doc: touch({ ...doc, stops: [...doc.stops, stop] }, c), stop }
}

export function updateStop(
  doc: TripDoc,
  id: string,
  patch: Partial<Omit<Stop, 'id'>>,
  c: Clock = realClock,
): TripDoc {
  const before = doc.stops.find((s) => s.id === id)
  if (!before) return doc
  const parentChanged =
    'parentId' in patch && (patch.parentId ?? undefined) !== (before.parentId ?? undefined)
  if (!parentChanged) {
    const stops = doc.stops.map((s) => (s.id === id ? clean({ ...s, ...patch }) : s))
    return touch({ ...doc, stops }, c)
  }
  if (patch.parentId) {
    const p = doc.stops.find((s) => s.id === patch.parentId)
    if (!p || p.parentId) throw new Error('父景點無效')
    if (doc.stops.some((s) => s.parentId === id))
      throw new Error('已有子景點的行程點不能變成子景點')
  }
  const order = siblings(doc.stops, before.dayId, patch.parentId).length
  let stops = doc.stops.map((s) => (s.id === id ? clean({ ...s, ...patch, order }) : s))
  stops = putStops(stops, renumber(siblings(stops, before.dayId, before.parentId)))
  return touch({ ...doc, stops }, c)
}

/** 硬刪,連同子景點 */
export function deleteStop(doc: TripDoc, id: string, c: Clock = realClock): TripDoc {
  const s = doc.stops.find((x) => x.id === id)
  if (!s) return doc
  let stops = doc.stops.filter((x) => x.id !== id && x.parentId !== id)
  stops = putStops(stops, renumber(siblings(stops, s.dayId, s.parentId)))
  return touch({ ...doc, stops }, c)
}

/** 整批覆寫同層 Stop 的 order */
export function reorderStops(doc: TripDoc, list: Stop[], c: Clock = realClock): TripDoc {
  if (!list.length) return doc
  return touch({ ...doc, stops: putStops(doc.stops, renumber(sortStops(list))) }, c)
}

/** 搬到另一天,放最後;子景點搬日會脫離父層,自己的子景點跟著搬 */
export function moveStopToDay(
  doc: TripDoc,
  stopId: string,
  dayId: string,
  c: Clock = realClock,
): TripDoc {
  const s = doc.stops.find((x) => x.id === stopId)
  if (!s || s.dayId === dayId) return doc
  const fromDay = doc.stops.filter((x) => x.dayId === s.dayId)
  const oldSib = siblingsOf(fromDay, s).filter((x) => x.id !== stopId)
  const order = siblings(doc.stops, dayId).length
  const kids = new Set(childrenOf(fromDay, stopId).map((k) => k.id))
  let stops = doc.stops.map((x) => {
    if (x.id === stopId) return clean({ ...x, dayId, order, parentId: undefined })
    if (kids.has(x.id)) return { ...x, dayId }
    return x
  })
  stops = putStops(stops, renumber(oldSib))
  return touch({ ...doc, stops }, c)
}
