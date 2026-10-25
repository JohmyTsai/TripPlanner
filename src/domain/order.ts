import type { Stop } from './types'

/** 依 order 排序(穩定) */
export function sortStops(stops: Stop[]): Stop[] {
  return [...stops].sort((a, b) => a.order - b.order)
}

/** 頂層 Stop(無父),已排序 */
export function topLevel(stops: Stop[]): Stop[] {
  return sortStops(stops.filter((s) => !s.parentId))
}

/** 某父的子景點,已排序 */
export function childrenOf(stops: Stop[], parentId: string): Stop[] {
  return sortStops(stops.filter((s) => s.parentId === parentId))
}

/** 同層兄弟:頂層 → 所有頂層;子層 → 同父 */
export function siblingsOf(stops: Stop[], stop: Stop): Stop[] {
  return stop.parentId ? childrenOf(stops, stop.parentId) : topLevel(stops)
}

/**
 * 顯示序號:正式 Stop 依序 1..n,備案為 null。
 * 回傳與輸入(已排序)等長的陣列。
 */
export function displayNumbers(sorted: Stop[]): (number | null)[] {
  let n = 0
  return sorted.map((s) => (s.isBackup ? null : ++n))
}

/** 顯示標籤:正式 1、2、3…;備案另編 備1、備2…(各自獨立計數) */
export function displayLabels(sorted: Stop[]): string[] {
  let n = 0
  let b = 0
  return sorted.map((s) => (s.isBackup ? `備${++b}` : String(++n)))
}

/** 把 stops 的 order 重新編成 0..n-1 */
export function renumber(stops: Stop[]): Stop[] {
  return stops.map((s, i) => (s.order === i ? s : { ...s, order: i }))
}

/** 陣列內移動:from → to,回傳新陣列並重編 order */
export function moveStop(stops: Stop[], fromIndex: number, toIndex: number): Stop[] {
  const sorted = sortStops(stops)
  const n = sorted.length
  if (fromIndex < 0 || fromIndex >= n || toIndex < 0 || toIndex >= n || fromIndex === toIndex)
    return sorted
  const [item] = sorted.splice(fromIndex, 1)
  sorted.splice(toIndex, 0, item)
  return renumber(sorted)
}

/** 上移一格 */
export function moveUp(stops: Stop[], id: string): Stop[] {
  const sorted = sortStops(stops)
  const i = sorted.findIndex((s) => s.id === id)
  return i <= 0 ? sorted : moveStop(sorted, i, i - 1)
}

/** 下移一格 */
export function moveDown(stops: Stop[], id: string): Stop[] {
  const sorted = sortStops(stops)
  const i = sorted.findIndex((s) => s.id === id)
  return i < 0 || i >= sorted.length - 1 ? sorted : moveStop(sorted, i, i + 1)
}
