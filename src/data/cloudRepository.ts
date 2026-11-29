import { buildExport, remapIds } from '@/domain/transfer'
import * as T from '@/domain/tripDoc'
import type { TripDoc } from '@/domain/tripDoc'
import type { Day, Note, Stop, Trip, TripExport } from '@/domain/types'
import type { TripRepository } from './repository'

/**
 * claude.ai artifact 的共享資料庫(db capability)。
 * 一趟旅程一份文件:trips/{tripId} = { trip, days, stops, notes }。
 * 整個 trips collection 只訂閱一次,畫面與 repository 都讀這份快取。
 */

// ---- db capability 最小型別(完整定義見 artifact-capabilities db.d.ts) ----
interface DocSnap {
  id: string
  exists: boolean
  data(): Record<string, unknown> | undefined
  metadata: { fromCache: boolean; hasPendingWrites: boolean }
}
interface QuerySnap {
  docs: DocSnap[]
  metadata: { fromCache: boolean; hasPendingWrites: boolean }
}
interface DbError {
  code: string
  message: string
}
interface DocRef {
  set(data: Record<string, unknown>): Promise<void>
}
interface CollRef {
  doc(id: string): DocRef
  onSnapshot(next: (s: QuerySnap) => void, error?: (e: DbError) => void): () => void
}
interface Db {
  collection(path: string): CollRef
}
interface ClaudeRuntime {
  use(name: 'db'): Promise<Db | null>
}

// ---- 快取 + 狀態 ----
export type CloudStatus =
  | { kind: 'loading' }
  | { kind: 'slow' }
  | { kind: 'ready' }
  | { kind: 'unavailable' }
  | { kind: 'error'; message: string }

export interface CloudState {
  status: CloudStatus
  /** 尚未收到第一次資料時為 undefined */
  docs: Map<string, TripDoc> | undefined
}

let state: CloudState = { status: { kind: 'loading' }, docs: undefined }
const listeners = new Set<() => void>()
const emit = (patch: Partial<CloudState>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export const cloudStore = {
  getState: () => state,
  subscribe(l: () => void) {
    listeners.add(l)
    start()
    return () => listeners.delete(l)
  },
}

let dbPromise: Promise<Db | null> | undefined
let started = false

function getDb(): Promise<Db | null> {
  if (!dbPromise) {
    const claude = (window as unknown as { claude?: ClaudeRuntime }).claude
    dbPromise = claude?.use ? claude.use('db').catch(() => null) : Promise.resolve(null)
  }
  return dbPromise
}

function start() {
  if (started) return
  started = true
  const slow = setTimeout(() => {
    if (state.status.kind === 'loading') emit({ status: { kind: 'slow' } })
  }, 10_000)
  void getDb().then((db) => {
    if (!db) {
      clearTimeout(slow)
      emit({ status: { kind: 'unavailable' } })
      return
    }
    db.collection('trips').onSnapshot(
      (snap) => {
        const docs = new Map<string, TripDoc>()
        for (const d of snap.docs) {
          const v = d.data() as TripDoc | undefined
          // 舊文件沒有 notes,補成 []
          if (v?.trip) docs.set(d.id, v.notes ? v : { ...v, notes: [] })
        }
        // 自己尚未寫完的修改以本地版本為準,避免畫面跳回舊值
        for (const [id, v] of pending) docs.set(id, v)
        if (!snap.metadata.fromCache) {
          clearTimeout(slow)
          emit({ docs, status: { kind: 'ready' } })
        } else emit({ docs })
      },
      (e) => {
        clearTimeout(slow)
        emit({ status: { kind: 'error', message: errorText(e) } })
      },
    )
  })
}

function errorText(e: unknown): string {
  const code = (e as DbError)?.code
  if (code === 'quota_exceeded') return '雲端空間已滿,請刪除不需要的旅程。'
  if (code === 'revoked' || code === 'not_granted') return '目前沒有這份資料的存取權。'
  if (code === 'invalid_argument') return '沒有寫入權限,或資料格式不符。'
  return (e as DbError)?.message || String(e)
}

// ---- 寫入:同一趟旅程排隊,一次一筆 ----
const pending = new Map<string, TripDoc>()
const queues = new Map<string, Promise<unknown>>()

function enqueue<R>(tripId: string, job: () => Promise<R>): Promise<R> {
  const prev = queues.get(tripId) ?? Promise.resolve()
  const next = prev.catch(() => undefined).then(job)
  queues.set(tripId, next)
  return next
}

function current(tripId: string): TripDoc | undefined {
  return pending.get(tripId) ?? state.docs?.get(tripId)
}

async function write(doc: TripDoc) {
  const db = await getDb()
  if (!db) throw new Error('雲端資料庫無法使用')
  const id = doc.trip.id
  pending.set(id, doc)
  emit({ docs: new Map(state.docs ?? []).set(id, doc) })
  try {
    // JSON 往返:去掉 undefined,確保是純 JSON
    await db
      .collection('trips')
      .doc(id)
      .set(JSON.parse(JSON.stringify(doc)))
  } catch (e) {
    emit({ status: { kind: 'error', message: `儲存失敗:${errorText(e)}` } })
    throw e
  } finally {
    if (pending.get(id) === doc) pending.delete(id)
  }
}

/** 對一趟旅程套用修改;回傳 fn 的附帶結果 */
function mutate<R = void>(
  tripId: string,
  fn: (doc: TripDoc) => { doc: TripDoc; result?: R } | TripDoc,
): Promise<R | undefined> {
  return enqueue(tripId, async () => {
    const cur = current(tripId)
    if (!cur) throw new Error('找不到這趟旅程')
    const out = fn(cur)
    const { doc, result } = 'trip' in out ? { doc: out, result: undefined } : out
    if (doc !== cur) await write(doc)
    return result
  })
}

const tripOfStop = (stopId: string) => findTrip((d) => d.stops.some((s) => s.id === stopId))
const tripOfNote = (noteId: string) => findTrip((d) => d.notes.some((n) => n.id === noteId))
const tripOfDay = (dayId: string) => findTrip((d) => d.days.some((x) => x.id === dayId))
function findTrip(pred: (d: TripDoc) => boolean): string | undefined {
  for (const [id, d] of state.docs ?? []) if (pred(d)) return id
  return undefined
}

export class CloudTripRepository implements TripRepository {
  async listTrips() {
    return [...(state.docs?.values() ?? [])]
      .map((d) => d.trip)
      .filter((t) => !t.deletedAt)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  async getTrip(id: string) {
    return current(id)?.trip
  }

  async createTrip(input: T.TripInput) {
    const doc = T.createTripDoc(input)
    await enqueue(doc.trip.id, () => write(doc))
    return doc.trip
  }

  async updateTrip(id: string, patch: Partial<Omit<Trip, 'id'>>) {
    await mutate(id, (d) => T.updateTrip(d, patch))
  }

  async deleteTrip(id: string) {
    await mutate(id, (d) => T.deleteTrip(d))
  }

  async listDays(tripId: string) {
    return current(tripId)?.days ?? []
  }

  async updateDay(id: string, patch: Partial<Pick<Day, 'title' | 'note'>>) {
    const tripId = tripOfDay(id)
    if (tripId) await mutate(tripId, (d) => T.updateDay(d, id, patch))
  }

  async syncDays(tripId: string, startDate: string, endDate: string) {
    return (
      (await mutate<Day[]>(tripId, (d) => {
        const r = T.syncDays(d, startDate, endDate)
        return { doc: r.doc, result: r.blocked }
      })) ?? []
    )
  }

  async listStops(tripId: string) {
    return current(tripId)?.stops ?? []
  }

  async listStopsOfDay(dayId: string) {
    const tripId = tripOfDay(dayId)
    const stops = tripId ? (current(tripId)?.stops ?? []) : []
    return stops.filter((s) => s.dayId === dayId).sort((a, b) => a.order - b.order)
  }

  async createStop(input: Omit<Stop, 'id' | 'order'>) {
    const stop = await mutate<Stop>(input.tripId, (d) => {
      const r = T.createStop(d, input)
      return { doc: r.doc, result: r.stop }
    })
    return stop!
  }

  async updateStop(id: string, patch: Partial<Omit<Stop, 'id'>>) {
    const tripId = tripOfStop(id)
    if (tripId) await mutate(tripId, (d) => T.updateStop(d, id, patch))
  }

  async deleteStop(id: string) {
    const tripId = tripOfStop(id)
    if (tripId) await mutate(tripId, (d) => T.deleteStop(d, id))
  }

  async reorderStops(stops: Stop[]) {
    if (stops.length) await mutate(stops[0].tripId, (d) => T.reorderStops(d, stops))
  }

  async moveStopToDay(stopId: string, dayId: string) {
    const tripId = tripOfStop(stopId)
    if (tripId) await mutate(tripId, (d) => T.moveStopToDay(d, stopId, dayId))
  }

  async listNotes(tripId: string) {
    return current(tripId)?.notes ?? []
  }

  async createNote(input: T.NoteInput) {
    const note = await mutate<Note>(input.tripId, (d) => {
      const r = T.createNote(d, input)
      return { doc: r.doc, result: r.note }
    })
    return note!
  }

  async updateNote(id: string, patch: T.NotePatch) {
    const tripId = tripOfNote(id)
    if (tripId) await mutate(tripId, (d) => T.updateNote(d, id, patch))
  }

  async deleteNote(id: string) {
    const tripId = tripOfNote(id)
    if (tripId) await mutate(tripId, (d) => T.deleteNote(d, id))
  }

  async exportTrip(tripId: string): Promise<TripExport> {
    const d = current(tripId)
    if (!d) throw new Error('trip not found')
    return buildExport(d.trip, d.days, d.stops, d.notes)
  }

  async importTrip(data: TripExport) {
    const r = remapIds(data)
    const t = new Date().toISOString()
    const trip: Trip = { ...r.trip, owner: 'local', createdAt: t, updatedAt: t }
    delete trip.deletedAt
    const doc: TripDoc = { trip, days: r.days, stops: r.stops, notes: r.notes ?? [] }
    await enqueue(trip.id, () => write(doc))
    return trip
  }
}
