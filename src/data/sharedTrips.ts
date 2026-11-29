import { parseImport } from '@/domain/transfer'
import type { TripRepository } from './repository'

/**
 * 公開行程:放在網站 `shared/` 下的匯出檔,任何裝置開啟網站時自動帶入本機。
 * - `shared/index.json`:檔名陣列,例如 ["hokkaido-2026.json"]
 * - 每個檔是一份 TripExport(與「匯出」相同格式)
 * 以檔內的 exportedAt 判斷版本:沒帶入過就匯入;網站上的較新就以新版取代本機那份。
 * 離線或抓不到時什麼都不做,沿用本機既有資料。
 */

const KEY = 'tripplanner.shared'

/** 檔名 → 已帶入的版本與本機旅程 id */
type Seen = Record<string, { exportedAt: string; tripId: string }>

function readSeen(): Seen {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Seen
  } catch {
    return {}
  }
}

function writeSeen(seen: Seen) {
  try {
    localStorage.setItem(KEY, JSON.stringify(seen))
  } catch {
    // 存不了就算了:下次開啟會再匯入一次
  }
}

async function getText(url: string): Promise<string | undefined> {
  try {
    const res = await fetch(url, { cache: 'no-cache' })
    return res.ok ? await res.text() : undefined
  } catch {
    return undefined
  }
}

let running: Promise<void> | undefined

/** 同一次開啟只跑一輪(StrictMode 會重複呼叫) */
export function syncSharedTrips(repo: TripRepository, base: string): Promise<void> {
  running ??= run(repo, base)
  return running
}

async function run(repo: TripRepository, base: string) {
  const indexText = await getText(`${base}shared/index.json`)
  if (!indexText) return
  let files: unknown
  try {
    files = JSON.parse(indexText)
  } catch {
    return
  }
  if (!Array.isArray(files)) return

  const seen = readSeen()
  for (const file of files) {
    if (typeof file !== 'string' || !/^[\w.-]+\.json$/.test(file)) continue
    const text = await getText(`${base}shared/${file}`)
    if (!text) continue
    try {
      const data = parseImport(text)
      const prev = seen[file]
      if (prev && prev.exportedAt >= data.exportedAt) continue
      const trip = await repo.importTrip(data)
      // 新版帶入成功後才移除舊版
      if (prev) await repo.deleteTrip(prev.tripId).catch(() => undefined)
      seen[file] = { exportedAt: data.exportedAt, tripId: trip.id }
      writeSeen(seen)
    } catch {
      // 單一檔案壞掉不影響其他檔
    }
  }
}
