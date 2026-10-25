import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Download, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { DayMap } from '@/components/trip/DayMap'
import { StopForm, type StopFormValue } from '@/components/trip/StopForm'
import { StopList } from '@/components/trip/StopList'
import { useCollapsed } from '@/components/trip/useCollapsed'
import { TripForm } from '@/components/trip/TripForm'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { repo } from '@/data/dexieRepository'
import { childrenOf, topLevel } from '@/domain/order'
import type { Stop } from '@/domain/types'

export function TripPage() {
  const { tripId = '' } = useParams()
  const nav = useNavigate()
  const trip = useLiveQuery(() => repo.getTrip(tripId), [tripId])
  const days = useLiveQuery(() => repo.listDays(tripId), [tripId])
  const stops = useLiveQuery(() => repo.listStops(tripId), [tripId])

  const [dayId, setDayId] = useState<string>('')
  const [stopOpen, setStopOpen] = useState(false)
  const [editing, setEditing] = useState<Stop | undefined>()
  const [parentForNew, setParentForNew] = useState<string | undefined>()
  const [tripOpen, setTripOpen] = useState(false)
  const collapsed = useCollapsed()

  useEffect(() => {
    if (days?.length && !days.some((d) => d.id === dayId)) setDayId(days[0].id)
  }, [days, dayId])

  if (trip === undefined || days === undefined || stops === undefined) return null
  if (!trip || trip.deletedAt) return <p className="p-4">找不到這趟旅程。</p>

  const day = days.find((d) => d.id === dayId)
  const dayStops = stops.filter((s) => s.dayId === dayId)
  const parentOptions = topLevel(dayStops).filter((s) => s.id !== editing?.id)
  const editingHasChildren = editing ? childrenOf(dayStops, editing.id).length > 0 : false

  const exportJson = async () => {
    const data = await repo.exportTrip(tripId)
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${trip.name}_${trip.startDate}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const submitStop = async (v: StopFormValue) => {
    if (editing) await repo.updateStop(editing.id, v)
    else await repo.createStop({ ...v, dayId, tripId })
    setStopOpen(false)
    setEditing(undefined)
    setParentForNew(undefined)
  }

  return (
    <main className="mx-auto max-w-5xl p-4">
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          nativeButton={false}
          render={<Link to="/" aria-label="回列表" />}
        >
          <ArrowLeft className="size-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">{trip.name}</h1>
          <div className="text-sm text-muted-foreground">
            {trip.startDate} ~ {trip.endDate}
            {trip.destination ? ` · ${trip.destination.name}` : ''}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => setTripOpen(true)}>
          <Pencil className="size-4" /> 編輯
        </Button>
        <Button variant="outline" size="sm" onClick={exportJson}>
          <Download className="size-4" /> 匯出
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            if (!confirm(`刪除「${trip.name}」?`)) return
            await repo.deleteTrip(tripId)
            nav('/')
          }}
        >
          <Trash2 className="size-4 text-destructive" />
        </Button>
      </header>

      <nav className="mb-3 flex gap-1 overflow-x-auto pb-1">
        {days.map((d, i) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setDayId(d.id)}
            className={`shrink-0 rounded-full px-3 py-1 text-sm ${
              d.id === dayId ? 'bg-teal-600 text-white' : 'bg-muted hover:bg-accent'
            }`}
          >
            D{i + 1} {d.date.slice(5)}
          </button>
        ))}
      </nav>

      {day && (
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <section className="grid content-start gap-3">
            <div className="grid gap-2">
              <Input
                placeholder="當日標題,如:京都一日"
                defaultValue={day.title ?? ''}
                key={`t-${day.id}`}
                onBlur={(e) => repo.updateDay(day.id, { title: e.target.value || undefined })}
              />
              <Input
                placeholder="當日備註"
                defaultValue={day.note ?? ''}
                key={`n-${day.id}`}
                onBlur={(e) => repo.updateDay(day.id, { note: e.target.value || undefined })}
              />
            </div>
            <StopList
              stops={dayStops}
              collapsed={collapsed}
              onReorder={(s) => repo.reorderStops(s)}
              onEdit={(s) => {
                setEditing(s)
                setStopOpen(true)
              }}
              onDelete={async (s, childCount) => {
                const extra = childCount > 0 ? `(含 ${childCount} 個子景點)` : ''
                if (confirm(`刪除「${s.name}」${extra}?`)) await repo.deleteStop(s.id)
              }}
              onToggleBackup={(s) => repo.updateStop(s.id, { isBackup: !s.isBackup })}
              onAddChild={(p) => {
                setEditing(undefined)
                setParentForNew(p.id)
                setStopOpen(true)
              }}
            />
            <Button
              onClick={() => {
                setEditing(undefined)
                setParentForNew(undefined)
                setStopOpen(true)
              }}
            >
              <Plus className="size-4" /> 新增行程點
            </Button>
          </section>
          <section className="lg:sticky lg:top-4 lg:self-start">
            <DayMap
              stops={dayStops}
              collapsed={collapsed}
              fallbackCenter={trip.destination}
              className="h-64 w-full rounded-lg lg:h-[70dvh]"
            />
          </section>
        </div>
      )}

      <StopForm
        open={stopOpen}
        onOpenChange={(o) => {
          setStopOpen(o)
          if (!o) {
            setEditing(undefined)
            setParentForNew(undefined)
          }
        }}
        initial={editing}
        defaultParentId={parentForNew}
        parentOptions={parentOptions}
        hasChildren={editingHasChildren}
        near={trip.destination}
        onSubmit={submitStop}
      />
      <TripForm
        open={tripOpen}
        onOpenChange={setTripOpen}
        initial={trip}
        onSubmit={async (v) => {
          const blocked = await repo.syncDays(tripId, v.startDate, v.endDate)
          if (blocked.length) {
            alert(`以下日期仍有行程點,請先搬走或刪除:\n${blocked.map((d) => d.date).join('\n')}`)
            return
          }
          await repo.updateTrip(tripId, v)
          setTripOpen(false)
        }}
      />
    </main>
  )
}
