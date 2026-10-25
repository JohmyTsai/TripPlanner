import type { Stop } from './types'

/** 依 order 排序(穩定) */
export function sortStops(stops: Stop[]): Stop[] {
  return [...stops].sort((a, b) => a.order - b.order)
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
