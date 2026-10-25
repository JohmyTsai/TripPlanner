import { Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { LatLng, Place } from '@/domain/types'
import { placeSearch } from '@/map/nominatim'

interface Props {
  value?: Place
  onSelect: (p: Place | undefined) => void
  near?: LatLng
  placeholder?: string
}

/** 地點搜尋框。Nominatim 限 1 req/s,debounce 1000ms */
export function PlaceSearch({ value, onSelect, near, placeholder }: Props) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const abort = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!q.trim()) {
      setResults([])
      return
    }
    const t = setTimeout(async () => {
      abort.current?.abort()
      const ac = new AbortController()
      abort.current = ac
      setLoading(true)
      setErr(null)
      try {
        setResults(await placeSearch.search(q, near, ac.signal))
      } catch (e) {
        if (!(e instanceof DOMException && e.name === 'AbortError')) setErr('搜尋失敗')
      } finally {
        if (abort.current === ac) setLoading(false)
      }
    }, 1000)
    return () => clearTimeout(t)
  }, [q, near])

  if (value) {
    return (
      <div className="flex min-w-0 items-center gap-2 rounded-md border px-3 py-2 text-sm">
        <span className="min-w-0 flex-1 truncate">
          <span className="font-medium">{value.name}</span>
          {value.address && <span className="ml-1 text-muted-foreground">{value.address}</span>}
        </span>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => onSelect(undefined)}
          aria-label="清除"
        >
          <X className="size-4" />
        </Button>
      </div>
    )
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <Search className="size-4 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} />
      </div>
      {(loading || err || results.length > 0) && (
        <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-popover shadow-md">
          {loading && <li className="px-3 py-2 text-sm text-muted-foreground">搜尋中…</li>}
          {err && <li className="px-3 py-2 text-sm text-destructive">{err}</li>}
          {results.map((r, i) => (
            <li key={i}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm hover:bg-accent"
                onClick={() => {
                  onSelect(r)
                  setQ('')
                  setResults([])
                }}
              >
                <div className="font-medium">{r.name}</div>
                <div className="truncate text-xs text-muted-foreground">{r.address}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
