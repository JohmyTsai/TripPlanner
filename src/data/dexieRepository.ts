import Dexie, { type EntityTable } from 'dexie'
import { diffDays } from '@/domain/days'
import { childrenOf, renumber, siblingsOf, sortStops } from '@/domain/order'
import { buildExport, remapIds } from '@/domain/transfer'
import type { NoteInput, NotePatch } from '@/domain/tripDoc'
import type { Day, Note, Stop, Trip, TripExport } from '@/domain/types'
import type { TripRepository } from './repository'

export class TripDb extends Dexie {
  trips!: EntityTable<Trip, 'id'>
  days!: EntityTable<Day, 'id'>
  stops!: EntityTable<Stop, 'id'>
  notes!: EntityTable<Note, 'id'>

  constructor(name = 'tripplanner') {
    super(name)
    this.version(1).stores({
      trips: 'id, updatedAt, deletedAt',
      days: 'id, tripId, [tripId+date]',
      stops: 'id, tripId, dayId, [dayId+order]',
    })
    this.version(2).stores({
      stops: 'id, tripId, dayId, parentId, [dayId+order]',
    })
    this.version(3).stores({
      notes: 'id, tripId',
    })
  }
}

export const db = new TripDb()

const now = () => new Date().toISOString()
const uid = () => crypto.randomUUID()

export class DexieTripRepository implements TripRepository {
  private readonly d: TripDb
  constructor(d: TripDb = db) {
    this.d = d
  }

  async listTrips() {
    const all = await this.d.trips.orderBy('updatedAt').reverse().toArray()
    return all.filter((t) => !t.deletedAt)
  }

  getTrip(id: string) {
    return this.d.trips.get(id)
  }

  async createTrip(
    input: Pick<Trip, 'name' | 'startDate' | 'endDate' | 'destination' | 'timezone'>,
  ) {
    const t = now()
    const trip: Trip = { id: uid(), owner: 'local', createdAt: t, updatedAt: t, ...input }
    await this.d.transaction(
      'rw',
      [this.d.trips, this.d.days, this.d.stops, this.d.notes],
      async () => {
        await this.d.trips.add(trip)
        await this.syncDays(trip.id, trip.startDate, trip.endDate)
      },
    )
    return trip
  }

  async updateTrip(id: string, patch: Partial<Omit<Trip, 'id'>>) {
    await this.d.trips.update(id, { ...patch, updatedAt: now() })
  }

  async deleteTrip(id: string) {
    await this.d.trips.update(id, { deletedAt: now(), updatedAt: now() })
  }

  async listDays(tripId: string) {
    return this.d.days.where('tripId').equals(tripId).sortBy('date')
  }

  async updateDay(id: string, patch: Partial<Pick<Day, 'title' | 'note'>>) {
    await this.d.days.update(id, patch)
  }

  async syncDays(tripId: string, startDate: string, endDate: string) {
    return this.d.transaction('rw', this.d.days, this.d.stops, this.d.notes, async () => {
      const existing = await this.listDays(tripId)
      const stops = await this.d.stops.where('tripId').equals(tripId).toArray()
      const { toAdd, toRemove, blocked } = diffDays(existing, startDate, endDate, stops)
      if (blocked.length) return blocked
      await this.d.days.bulkAdd(toAdd.map((date) => ({ id: uid(), tripId, date })))
      await this.d.days.bulkDelete(toRemove.map((d) => d.id))
      // 被刪掉的日子上的記事:保留,改成不限日
      const gone = new Set(toRemove.map((d) => d.id))
      if (gone.size)
        await this.d.notes
          .where('tripId')
          .equals(tripId)
          .filter((n) => !!n.dayId && gone.has(n.dayId))
          .modify((n) => {
            delete n.dayId
          })
      return []
    })
  }

  async listStops(tripId: string) {
    return this.d.stops.where('tripId').equals(tripId).toArray()
  }

  async listStopsOfDay(dayId: string) {
    return this.d.stops
      .where('[dayId+order]')
      .between([dayId, Dexie.minKey], [dayId, Dexie.maxKey])
      .toArray()
  }

  /** 同層兄弟數(頂層或同父) */
  private async siblingCount(dayId: string, parentId?: string) {
    const all = await this.d.stops.where('dayId').equals(dayId).toArray()
    return all.filter((s) => (s.parentId ?? undefined) === (parentId ?? undefined)).length
  }

  /** 重編同層兄弟 order */
  private async renumberSiblings(dayId: string, parentId?: string) {
    const all = await this.d.stops.where('dayId').equals(dayId).toArray()
    const sib = parentId ? childrenOf(all, parentId) : sortStops(all.filter((s) => !s.parentId))
    await this.d.stops.bulkPut(renumber(sib))
  }

  async createStop(input: Omit<Stop, 'id' | 'order'>) {
    if (input.parentId) {
      const p = await this.d.stops.get(input.parentId)
      if (!p) throw new Error('父景點不存在')
      if (p.parentId) throw new Error('子景點不能再有子景點')
    }
    const count = await this.siblingCount(input.dayId, input.parentId)
    const stop: Stop = { id: uid(), order: count, ...input }
    await this.d.stops.add(stop)
    await this.touch(input.tripId)
    return stop
  }

  async updateStop(id: string, patch: Partial<Omit<Stop, 'id'>>) {
    await this.d.transaction('rw', this.d.stops, this.d.trips, async () => {
      const before = await this.d.stops.get(id)
      if (!before) return
      const parentChanged =
        'parentId' in patch && (patch.parentId ?? undefined) !== (before.parentId ?? undefined)
      if (parentChanged) {
        if (patch.parentId) {
          const p = await this.d.stops.get(patch.parentId)
          if (!p || p.parentId) throw new Error('父景點無效')
          const kids = await this.d.stops.where('parentId').equals(id).count()
          if (kids > 0) throw new Error('已有子景點的行程點不能變成子景點')
        }
        const order = await this.siblingCount(before.dayId, patch.parentId)
        await this.d.stops.update(id, { ...patch, order })
        await this.renumberSiblings(before.dayId, before.parentId)
      } else {
        await this.d.stops.update(id, patch)
      }
      await this.touch(before.tripId)
    })
  }

  async deleteStop(id: string) {
    const s = await this.d.stops.get(id)
    if (!s) return
    await this.d.transaction('rw', this.d.stops, this.d.trips, async () => {
      const kids = await this.d.stops.where('parentId').equals(id).primaryKeys()
      await this.d.stops.bulkDelete([id, ...kids])
      await this.renumberSiblings(s.dayId, s.parentId)
      await this.touch(s.tripId)
    })
  }

  async reorderStops(stops: Stop[]) {
    if (!stops.length) return
    await this.d.stops.bulkPut(renumber(sortStops(stops)))
    await this.touch(stops[0].tripId)
  }

  async moveStopToDay(stopId: string, dayId: string) {
    const s = await this.d.stops.get(stopId)
    if (!s || s.dayId === dayId) return
    await this.d.transaction('rw', this.d.stops, this.d.trips, async () => {
      const all = await this.d.stops.where('dayId').equals(s.dayId).toArray()
      const sib = siblingsOf(all, s)
      // 子景點搬日 → 脫離父層成頂層
      const count = await this.siblingCount(dayId, undefined)
      await this.d.stops.update(stopId, { dayId, order: count, parentId: undefined })
      const kids = childrenOf(all, stopId)
      await this.d.stops.bulkPut(kids.map((k) => ({ ...k, dayId })))
      await this.d.stops.bulkPut(renumber(sib.filter((x) => x.id !== stopId)))
      await this.touch(s.tripId)
    })
  }

  async listNotes(tripId: string) {
    return this.d.notes.where('tripId').equals(tripId).toArray()
  }

  async createNote(input: NoteInput) {
    return this.d.transaction('rw', this.d.notes, this.d.trips, async () => {
      const all = await this.listNotes(input.tripId)
      const order = all
        .filter((n) => n.kind === input.kind)
        .reduce((m, n) => Math.max(m, n.order + 1), 0)
      const note: Note = { id: uid(), order, ...input }
      await this.d.notes.add(note)
      await this.touch(input.tripId)
      return note
    })
  }

  async updateNote(id: string, patch: NotePatch) {
    await this.d.transaction('rw', this.d.notes, this.d.trips, async () => {
      const n = await this.d.notes.get(id)
      if (!n) return
      await this.d.notes.update(id, patch)
      await this.touch(n.tripId)
    })
  }

  async deleteNote(id: string) {
    await this.d.transaction('rw', this.d.notes, this.d.trips, async () => {
      const n = await this.d.notes.get(id)
      if (!n) return
      await this.d.notes.delete(id)
      await this.touch(n.tripId)
    })
  }

  async exportTrip(tripId: string) {
    const trip = await this.d.trips.get(tripId)
    if (!trip) throw new Error('trip not found')
    const [days, stops, notes] = await Promise.all([
      this.listDays(tripId),
      this.listStops(tripId),
      this.listNotes(tripId),
    ])
    return buildExport(trip, days, stops, notes)
  }

  async importTrip(data: TripExport) {
    const r = remapIds(data)
    const t = now()
    const trip: Trip = {
      ...r.trip,
      owner: 'local',
      createdAt: t,
      updatedAt: t,
      deletedAt: undefined,
    }
    await this.d.transaction(
      'rw',
      [this.d.trips, this.d.days, this.d.stops, this.d.notes],
      async () => {
        await this.d.trips.add(trip)
        await this.d.days.bulkAdd(r.days)
        await this.d.stops.bulkAdd(r.stops)
        await this.d.notes.bulkAdd(r.notes ?? [])
      },
    )
    return trip
  }

  private touch(tripId: string) {
    return this.d.trips.update(tripId, { updatedAt: now() })
  }
}
