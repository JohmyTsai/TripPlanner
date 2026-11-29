import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import type { Day, Stop } from './types'

export const DATE_FMT = 'yyyy-MM-dd'

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

/** 分頁用短標籤:D1 12-11(五) */
export function dayLabel(date: string, index: number): string {
  return `D${index + 1} ${date.slice(5)}(${WEEKDAYS[parseISO(date).getDay()]})`
}

/** 起訖日(含)展開成日期字串陣列 */
export function enumerateDates(startDate: string, endDate: string): string[] {
  const start = parseISO(startDate)
  const end = parseISO(endDate)
  const n = differenceInCalendarDays(end, start)
  if (n < 0) return []
  return Array.from({ length: n + 1 }, (_, i) => format(addDays(start, i), DATE_FMT))
}

export interface DayDiff {
  /** 需新增的日期 */
  toAdd: string[]
  /** 需刪除的 Day */
  toRemove: Day[]
  /** 被擋住的 Day(有 Stop 不可刪) */
  blocked: Day[]
}

/**
 * 計算起訖日變更後 Day 的增刪。
 * 縮短日期時,若該日仍有 Stop,列入 blocked 而非 toRemove。
 */
export function diffDays(
  existing: Day[],
  startDate: string,
  endDate: string,
  stops: Stop[],
): DayDiff {
  const target = new Set(enumerateDates(startDate, endDate))
  const have = new Set(existing.map((d) => d.date))
  const stopCount = new Map<string, number>()
  for (const s of stops) stopCount.set(s.dayId, (stopCount.get(s.dayId) ?? 0) + 1)

  const toAdd = [...target].filter((d) => !have.has(d))
  const toRemove: Day[] = []
  const blocked: Day[] = []
  for (const d of existing) {
    if (target.has(d.date)) continue
    if ((stopCount.get(d.id) ?? 0) > 0) blocked.push(d)
    else toRemove.push(d)
  }
  return { toAdd, toRemove, blocked }
}
