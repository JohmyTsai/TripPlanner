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
import type { Place, Trip } from '@/domain/types'

export type TripFormValue = Pick<
  Trip,
  'name' | 'startDate' | 'endDate' | 'destination' | 'timezone'
>

interface Props {
  open: boolean
  onOpenChange: (o: boolean) => void
  initial?: Trip
  onSubmit: (v: TripFormValue) => Promise<void> | void
}

const today = () => new Date().toISOString().slice(0, 10)

export function TripForm({ open, onOpenChange, initial, onSubmit }: Props) {
  const [name, setName] = useState('')
  const [startDate, setStart] = useState(today())
  const [endDate, setEnd] = useState(today())
  const [destination, setDest] = useState<Place | undefined>()
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(initial?.name ?? '')
    setStart(initial?.startDate ?? today())
    setEnd(initial?.endDate ?? today())
    setDest(initial?.destination)
  }, [open, initial])

  const valid = name.trim() && startDate && endDate && startDate <= endDate

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-x-hidden">
        <DialogHeader>
          <DialogTitle>{initial ? '編輯旅程' : '新旅程'}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1">
            <Label htmlFor="trip-name">名稱</Label>
            <Input id="trip-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1">
              <Label htmlFor="trip-start">開始</Label>
              <Input
                id="trip-start"
                type="date"
                value={startDate}
                onChange={(e) => setStart(e.target.value)}
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="trip-end">結束</Label>
              <Input
                id="trip-end"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEnd(e.target.value)}
              />
            </div>
          </div>
          <div className="grid min-w-0 gap-1">
            <Label>目的地(搜尋偏向中心)</Label>
            <PlaceSearch value={destination} onSelect={setDest} placeholder="如:東京、Kyoto" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            disabled={!valid || busy}
            onClick={async () => {
              setBusy(true)
              try {
                await onSubmit({ name: name.trim(), startDate, endDate, destination })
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
