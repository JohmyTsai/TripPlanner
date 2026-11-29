import { useLiveQuery } from 'dexie-react-hooks'
import { useSyncExternalStore } from 'react'
import type { Day, Note, Stop, Trip } from '@/domain/types'
import { CloudTripRepository, cloudStore, type CloudStatus } from './cloudRepository'
import { DexieTripRepository } from './dexieRepository'
import type { TripRepository } from './repository'

/**
 * 資料來源依 build 模式切換:
 * - 一般(本機 / PWA):IndexedDB(Dexie)
 * - artifact:claude.ai 共享資料庫,各裝置同步
 * UI 只從這裡拿 repo 與 hooks。
 */
export const isCloud = import.meta.env.MODE === 'artifact'

export const repo: TripRepository = isCloud ? new CloudTripRepository() : new DexieTripRepository()

const useCloud = () => useSyncExternalStore(cloudStore.subscribe, cloudStore.getState)

export interface TripData {
  trip: Trip | undefined
  days: Day[]
  stops: Stop[]
  notes: Note[]
}

// ---- Dexie ----
function useDexieTrips() {
  return useLiveQuery(() => repo.listTrips(), [])
}

function useDexieTripData(tripId: string): TripData | undefined {
  const trip = useLiveQuery(() => repo.getTrip(tripId).then((t) => t ?? null), [tripId])
  const days = useLiveQuery(() => repo.listDays(tripId), [tripId])
  const stops = useLiveQuery(() => repo.listStops(tripId), [tripId])
  const notes = useLiveQuery(() => repo.listNotes(tripId), [tripId])
  if (trip === undefined || days === undefined || stops === undefined || notes === undefined)
    return undefined
  return { trip: trip ?? undefined, days, stops, notes }
}

// ---- 雲端 ----
// useSyncExternalStore 需要穩定參照:docs Map 不變就回同一個陣列/物件
let tripsMemo: { docs: unknown; trips: Trip[] } | undefined
function useCloudTrips() {
  const { docs } = useCloud()
  if (!docs) return undefined
  if (tripsMemo?.docs !== docs) {
    const trips = [...docs.values()]
      .map((d) => d.trip)
      .filter((t) => !t.deletedAt)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    tripsMemo = { docs, trips }
  }
  return tripsMemo.trips
}

function useCloudTripData(tripId: string): TripData | undefined {
  const { docs } = useCloud()
  if (!docs) return undefined
  const d = docs.get(tripId)
  return d ?? EMPTY
}
const EMPTY: TripData = { trip: undefined, days: [], stops: [], notes: [] }

// ---- 依模式挑定(build 時決定,不會在執行中切換) ----
const READY: CloudStatus = { kind: 'ready' }

/** 旅程列表;載入中為 undefined */
export const useTrips: () => Trip[] | undefined = isCloud ? useCloudTrips : useDexieTrips

/** 一趟旅程的完整資料;載入中為 undefined,找不到時 trip 為 undefined */
export const useTripData: (tripId: string) => TripData | undefined = isCloud
  ? useCloudTripData
  : useDexieTripData

/** 雲端連線狀態;本機版固定 ready */
export const useDataStatus: () => CloudStatus = isCloud ? () => useCloud().status : () => READY
