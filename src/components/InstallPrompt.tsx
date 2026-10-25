import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const KEY = 'tp.installPromptShown'

/** 「加到主畫面」提示,只跳一次 */
export function InstallPrompt() {
  const [ev, setEv] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    let shown = false
    try {
      shown = localStorage.getItem(KEY) === '1'
    } catch {
      /* ignore */
    }
    if (shown) return
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setEv(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      /* ignore */
    }
    setEv(null)
  }

  if (!ev) return null
  return (
    <div className="fixed inset-x-4 bottom-4 z-50 flex items-center gap-3 rounded-lg border bg-card p-3 shadow-lg">
      <span className="flex-1 text-sm">把 TripPlanner 加到主畫面,離線也能看行程。</span>
      <Button size="sm" variant="ghost" onClick={dismiss}>
        略過
      </Button>
      <Button
        size="sm"
        onClick={async () => {
          await ev.prompt()
          dismiss()
        }}
      >
        加入
      </Button>
    </div>
  )
}
