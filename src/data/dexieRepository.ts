import Dexie, { type EntityTable } from 'dexie'
import { diffDays } from '@/domain/days'
import { renumber, sortStops } from '@/domain/order'
import { buildExport, remapIds } from '@/domain/transfer'
import type { Day, Stop, Trip, TripExport } from '@/domain/types'
import type { TripRepository } from './repository'

export class TripDb extends Dexie {
  trips!: EntityTable<Trip, 'id'>
  days!: EntityTable<Day, 'id'>
  stops!: EntityTable<Stop, 'id'>

  constructor(name = 'tripplanner') {
    super(name)
    this.version(1).stores({
      trips: 'id, updatedAt, deletedAt',
      days: 'id, tripId, [tripId+date]',
      stops: 'id, tripId, dayId, [dayId+order]',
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
    await this.d.transaction('rw', this.d.trips, this.d.days, this.d.stops, async () => {
      await this.d.trips.add(trip)
      await this.syncDays(trip.id, trip.startDate, trip.endDate)
    })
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
    return this.d.transaction('rw', this.d.days, this.d.stops, async () => {
      const existing = await this.listDays(tripId)
      const stops = await this.d.stops.where('tripId').equals(tripId).toArray()
      const { toAdd, toRemove, blocked } = diffDays(existing, startDate, endDate, stops)
      if (blocked.length) return blocked
      await this.d.days.bulkAdd(toAdd.map((date) => ({ id: uid(), tripId, date })))
      await this.d.days.bulkDelete(toRemove.map((d) => d.id))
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

  async createStop(input: Omit<Stop, 'id' | 'order'>) {
    const count = await this.d.stops.where('dayId').equals(input.dayId).count()
    const stop: Stop = { id: uid(), order: count, ...input }
    await this.d.stops.add(stop)
    await this.touch(input.tripId)
    return stop
  }

  async updateStop(id: string, patch: Partial<Omit<Stop, 'id'>>) {
    await this.d.stops.update(id, patch)
    const s = await this.d.stops.get(id)
    if (s) await this.touch(s.tripId)
  }

  async deleteStop(id: string) {
    const s = await this.d.stops.get(id)
    if (!s) return
    await this.d.transaction('rw', this.d.stops, this.d.trips, async () => {
      await this.d.stops.delete(id)
      const rest = renumber(sortStops(await this.listStopsOfDay(s.dayId)))
      await this.d.stops.bulkPut(rest)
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
      const count = await this.d.stops.where('dayId').equals(dayId).count()
      await this.d.stops.update(stopId, { dayId, order: count })
      const rest = renumber(sortStops(await this.listStopsOfDay(s.dayId)))
      await this.d.stops.bulkPut(rest)
      await this.touch(s.tripId)
    })
  }

  async exportTrip(tripId: string) {
    const trip = await this.d.trips.get(tripId)
    if (!trip) throw new Error('trip not found')
    const [days, stops] = await Promise.all([this.listDays(tripId), this.listStops(tripId)])
    return buildExport(trip, days, stops)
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
    await this.d.transaction('rw', this.d.trips, this.d.days, this.d.stops, async () => {
      await this.d.trips.add(trip)
      await this.d.days.bulkAdd(r.days)
      await this.d.stops.bulkAdd(r.stops)
    })
    return trip
  }

  private touch(tripId: string) {
    return this.d.trips.update(tripId, { updatedAt: now() })
  }
}

export const repo: TripRepository = new DexieTripRepository()
