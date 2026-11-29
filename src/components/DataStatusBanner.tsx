import { useDataStatus } from '@/data'

/** 雲端資料連線狀態;正常時不顯示 */
export function DataStatusBanner() {
  const s = useDataStatus()
  const text =
    s.kind === 'slow'
      ? '正在連線雲端資料,稍候…'
      : s.kind === 'unavailable'
        ? '這個畫面無法使用雲端資料。請登入 claude.ai 後,直接開啟這個 artifact 的網址。'
        : s.kind === 'error'
          ? s.message
          : null
  if (!text) return null
  return (
    <div
      role="status"
      className={
        s.kind === 'slow'
          ? 'bg-muted px-4 py-2 text-center text-sm text-muted-foreground'
          : 'bg-destructive/10 px-4 py-2 text-center text-sm text-destructive'
      }
    >
      {text}
    </div>
  )
}
