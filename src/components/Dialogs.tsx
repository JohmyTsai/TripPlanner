import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog'

/**
 * 頁內確認/提示對話框,取代 window.confirm / alert。
 * artifact 沙箱會讓 confirm() 直接回 false、alert() 不顯示,所以一律走這裡。
 */
interface Dialogs {
  confirm: (message: string, opts?: { okLabel?: string; danger?: boolean }) => Promise<boolean>
  notify: (message: string) => Promise<void>
}

interface Pending {
  kind: 'confirm' | 'notify'
  message: string
  okLabel: string
  danger: boolean
}

const Ctx = createContext<Dialogs | null>(null)

export function DialogsProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null)
  const resolver = useRef<((ok: boolean) => void) | null>(null)

  const open = useCallback((p: Pending) => {
    resolver.current?.(false)
    setPending(p)
    return new Promise<boolean>((res) => {
      resolver.current = res
    })
  }, [])

  const close = (ok: boolean) => {
    resolver.current?.(ok)
    resolver.current = null
    setPending(null)
  }

  const value: Dialogs = {
    confirm: (message, opts) =>
      open({
        kind: 'confirm',
        message,
        okLabel: opts?.okLabel ?? '確定',
        danger: opts?.danger ?? false,
      }),
    notify: async (message) => {
      await open({ kind: 'notify', message, okLabel: '知道了', danger: false })
    },
  }

  return (
    <Ctx.Provider value={value}>
      {children}
      <Dialog open={pending !== null} onOpenChange={(o) => !o && close(false)}>
        <DialogContent showCloseButton={false}>
          <DialogTitle className="sr-only">
            {pending?.kind === 'confirm' ? '確認' : '提示'}
          </DialogTitle>
          <DialogDescription className="text-base whitespace-pre-line text-foreground">
            {pending?.message}
          </DialogDescription>
          <DialogFooter>
            {pending?.kind === 'confirm' && (
              <Button variant="outline" onClick={() => close(false)}>
                取消
              </Button>
            )}
            <Button
              variant={pending?.danger ? 'destructive' : 'default'}
              onClick={() => close(true)}
              autoFocus
            >
              {pending?.okLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  )
}

export function useDialogs(): Dialogs {
  const v = useContext(Ctx)
  if (!v) throw new Error('useDialogs 必須在 DialogsProvider 內使用')
  return v
}
