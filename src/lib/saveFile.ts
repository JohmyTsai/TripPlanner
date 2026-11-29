/**
 * 讓使用者存檔。
 * - 在 claude.ai artifact 內:沙箱擋掉 <a download>,改走 downloads capability(使用者會看到確認框)
 * - 一般瀏覽器:用 <a download>
 */
interface DownloadsNs {
  save: (req: { filename: string; data: string | Blob }) => Promise<{ status: string }>
}
interface ClaudeRuntime {
  use: (name: 'downloads') => Promise<DownloadsNs | null>
}

export type SaveResult = 'saved' | 'declined' | 'unavailable'

export async function saveFile(filename: string, data: string, mime: string): Promise<SaveResult> {
  const claude = (window as unknown as { claude?: ClaudeRuntime }).claude
  if (claude?.use) {
    const downloads = await claude.use('downloads').catch(() => null)
    if (!downloads) return 'unavailable'
    try {
      await downloads.save({ filename, data })
      return 'saved'
    } catch (e) {
      const code = (e as { code?: string }).code
      return code === 'declined' || code === 'rate_limited' ? 'declined' : 'unavailable'
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: mime }))
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
  return 'saved'
}
