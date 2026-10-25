import { useCallback, useState } from 'react'

const COLLAPSE_KEY = 'tp.collapsed'

export interface Collapsed {
  isCollapsed: (id: string) => boolean
  toggle: (id: string) => void
}

/** 父景點「子景點收合」狀態;清單與地圖共用,存 localStorage(每台裝置各自記) */
export function useCollapsed(): Collapsed {
  const [set, setSet] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(COLLAPSE_KEY) ?? '[]') as string[])
    } catch {
      return new Set()
    }
  })
  const toggle = useCallback((id: string) => {
    setSet((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      try {
        localStorage.setItem(COLLAPSE_KEY, JSON.stringify([...next]))
      } catch {
        /* ignore */
      }
      return next
    })
  }, [])
  const isCollapsed = useCallback((id: string) => set.has(id), [set])
  return { isCollapsed, toggle }
}
