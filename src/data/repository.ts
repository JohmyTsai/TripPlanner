import type { NoteInput, NotePatch } from '@/domain/tripDoc'
import type { Day, Note, Stop, Trip, TripExport } from '@/domain/types'

/**
 * 資料存取介面。
 * 階段 1:Dexie(IndexedDB);階段 2:Supabase。UI 只碰這層。
 */
export interface TripRepository {
  // Trip
  listTrips(): Promise<Trip[]>
  getTrip(id: string): Promise<Trip | undefined>
  createTrip(
    input: Pick<Trip, 'name' | 'startDate' | 'endDate' | 'destination' | 'timezone'>,
  ): Promise<Trip>
  updateTrip(id: string, patch: Partial<Omit<Trip, 'id'>>): Promise<void>
  /** 軟刪 */
  deleteTrip(id: string): Promise<void>

  // Day
  listDays(tripId: string): Promise<Day[]>
  updateDay(id: string, patch: Partial<Pick<Day, 'title' | 'note'>>): Promise<void>
  /**
   * 依 Trip 起訖日同步 Day:補缺、刪空。
   * 回傳被擋住(有 Stop)的 Day;有擋住時不會刪任何 Day,也不會改 Trip 日期。
   */
  syncDays(tripId: string, startDate: string, endDate: string): Promise<Day[]>

  // Stop
  listStops(tripId: string): Promise<Stop[]>
  listStopsOfDay(dayId: string): Promise<Stop[]>
  createStop(input: Omit<Stop, 'id' | 'order'>): Promise<Stop>
  updateStop(id: string, patch: Partial<Omit<Stop, 'id'>>): Promise<void>
  /** 硬刪 */
  deleteStop(id: string): Promise<void>
  /** 整批覆寫同日 Stop 的 order */
  reorderStops(stops: Stop[]): Promise<void>
  /** 搬到另一天,放最後 */
  moveStopToDay(stopId: string, dayId: string): Promise<void>

  // Note(記事:待買 / 注意事項)
  listNotes(tripId: string): Promise<Note[]>
  createNote(input: NoteInput): Promise<Note>
  updateNote(id: string, patch: NotePatch): Promise<void>
  /** 硬刪 */
  deleteNote(id: string): Promise<void>

  // 匯出/匯入
  exportTrip(tripId: string): Promise<TripExport>
  importTrip(data: TripExport): Promise<Trip>
}
