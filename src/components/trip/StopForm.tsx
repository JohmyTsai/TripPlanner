import { useEffect, useState } from 'react'
import { PlaceSearch } from '@/components/trip/PlaceSearch'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  STOP_KINDS,
  STOP_KIND_LABEL,
  type LatLng,
  type Place,
  type Stop,
  type StopKind,
} from '@/domain/types'

export type StopFormValue = Omit<Stop, 'id' | 'dayId' | 'tripId' | 'order'>

interface Props {
  open: boolean
  onOpenChange: (o: boolean) => void
  initial?: Stop
  near?: LatLng
  onSubmit: (v: StopFormValue) => Promise<void> | void
}

export function StopForm({ open, onOpenChange, initial, near, onSubmit }: Props) {
  const [name, setName] = useState('')
  const [kind, setKind] = useState<StopKind>('sight')
  const [place, setPlace] = useState<Place | undefined>()
  const [startTime, setStartTime] = useState('')
  const [durationMin, setDuration] = useState('')
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const [isBackup, setBackup] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(initial?.name ?? '')
    setKind(initial?.kind ?? 'sight')
    setPlace(
      initial?.lat != null && initial?.lng != null
        ? { name: initial.name, address: initial.address, lat: initial.lat, lng: initial.lng }
        : undefined,
    )
    setStartTime(initial?.startTime ?? '')
    setDuration(initial?.durationMin?.toString() ?? '')
    setUrl(initial?.url ?? '')
    setNote(initial?.note ?? '')
    setBackup(initial?.isBackup ?? false)
  }, [open, initial])

  const pick = (p: Place | undefined) => {
    setPlace(p)
    if (p && !name.trim()) setName(p.name)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial ? '編輯行程點' : '新增行程點'}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1">
            <Label>地點搜尋</Label>
            <PlaceSearch value={place} onSelect={pick} near={near} placeholder="輸入地名、店名" />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="stop-name">名稱</Label>
            <Input id="stop-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-1">
              <Label htmlFor="stop-kind">類型</Label>
              <select
                id="stop-kind"
                className="h-9 rounded-md border bg-background px-2 text-sm"
                value={kind}
                onChange={(e) => setKind(e.target.value as StopKind)}
              >
                {STOP_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {STOP_KIND_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="stop-time">開始</Label>
              <Input
                id="stop-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="stop-dur">停留(分)</Label>
              <Input
                id="stop-dur"
                type="number"
                min={0}
                step={5}
                value={durationMin}
                onChange={(e) => setDuration(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="stop-url">網址</Label>
            <Input
              id="stop-url"
              type="url"
              placeholder="https://"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="stop-note">備註</Label>
            <Textarea
              id="stop-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-teal-600"
              checked={isBackup}
              onChange={(e) => setBackup(e.target.checked)}
            />
            備案(候補,不佔正式序號)
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            disabled={!name.trim() || busy}
            onClick={async () => {
              setBusy(true)
              try {
                await onSubmit({
                  name: name.trim(),
                  kind,
                  lat: place?.lat,
                  lng: place?.lng,
                  address: place?.address,
                  placeId: place?.placeId,
                  startTime: startTime || undefined,
                  durationMin: durationMin ? Number(durationMin) : undefined,
                  url: url.trim() || undefined,
                  note: note.trim() || undefined,
                  isBackup,
                })
              } finally {
                setBusy(false)
              }
            }}
          >
            儲存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
