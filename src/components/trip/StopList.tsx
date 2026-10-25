import {
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  GripVertical,
  Navigation,
  Pencil,
  Trash2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { googleMapsDirectionsUrl } from '@/domain/nav'
import { moveDown, moveUp, renumber, sortStops } from '@/domain/order'
import { STOP_KIND_LABEL, type Stop } from '@/domain/types'

interface Props {
  stops: Stop[]
  onReorder: (stops: Stop[]) => void
  onEdit: (s: Stop) => void
  onDelete: (s: Stop) => void
}

export function StopList({ stops, onReorder, onEdit, onDelete }: Props) {
  const sorted = sortStops(stops)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e
    if (!over || active.id === over.id) return
    const from = sorted.findIndex((s) => s.id === active.id)
    const to = sorted.findIndex((s) => s.id === over.id)
    onReorder(renumber(arrayMove(sorted, from, to)))
  }

  if (!sorted.length)
    return <p className="py-8 text-center text-sm text-muted-foreground">這天還沒有行程點。</p>

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={sorted.map((s) => s.id)} strategy={verticalListSortingStrategy}>
        <ol className="grid content-start gap-2">
          {sorted.map((s, i) => (
            <Row
              key={s.id}
              stop={s}
              index={i}
              isFirst={i === 0}
              isLast={i === sorted.length - 1}
              onUp={() => onReorder(moveUp(sorted, s.id))}
              onDown={() => onReorder(moveDown(sorted, s.id))}
              onEdit={() => onEdit(s)}
              onDelete={() => onDelete(s)}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  )
}

interface RowProps {
  stop: Stop
  index: number
  isFirst: boolean
  isLast: boolean
  onUp: () => void
  onDown: () => void
  onEdit: () => void
  onDelete: () => void
}

function Row({ stop, index, isFirst, isLast, onUp, onDown, onEdit, onDelete }: RowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: stop.id,
  })
  const style = { transform: CSS.Transform.toString(transform), transition }
  const hasPos = stop.lat != null && stop.lng != null

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`flex gap-2 rounded-lg border bg-card p-3 ${isDragging ? 'opacity-60 shadow-lg' : ''}`}
    >
      <button
        type="button"
        className="hidden cursor-grab touch-none self-start pt-1 text-muted-foreground sm:block"
        aria-label="拖拉排序"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-5" />
      </button>
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal-600 text-sm font-semibold text-white">
        {index + 1}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{stop.name}</span>
          <Badge variant="secondary">{STOP_KIND_LABEL[stop.kind]}</Badge>
          {stop.startTime && (
            <span className="text-sm text-muted-foreground">
              {stop.startTime}
              {stop.durationMin ? ` · ${stop.durationMin} 分` : ''}
            </span>
          )}
        </div>
        {stop.address && (
          <div className="truncate text-xs text-muted-foreground">{stop.address}</div>
        )}
        {stop.note && <div className="mt-1 whitespace-pre-wrap text-sm">{stop.note}</div>}
        <div className="mt-2 flex flex-wrap gap-1">
          {hasPos && (
            <Button
              size="sm"
              variant="outline"
              nativeButton={false}
              render={
                <a
                  href={googleMapsDirectionsUrl({ lat: stop.lat!, lng: stop.lng! })}
                  target="_blank"
                  rel="noreferrer"
                />
              }
            >
              <Navigation className="size-4" /> 導航
            </Button>
          )}
          {stop.url && (
            <Button
              size="sm"
              variant="ghost"
              nativeButton={false}
              render={<a href={stop.url} target="_blank" rel="noreferrer" />}
            >
              <ExternalLink className="size-4" /> 連結
            </Button>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex gap-1 sm:hidden">
          <Button
            size="icon-sm"
            variant="ghost"
            disabled={isFirst}
            onClick={onUp}
            aria-label="上移"
          >
            <ArrowUp className="size-4" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            disabled={isLast}
            onClick={onDown}
            aria-label="下移"
          >
            <ArrowDown className="size-4" />
          </Button>
        </div>
        <div className="flex gap-1">
          <Button size="icon-sm" variant="ghost" onClick={onEdit} aria-label="編輯">
            <Pencil className="size-4" />
          </Button>
          <Button size="icon-sm" variant="ghost" onClick={onDelete} aria-label="刪除">
            <Trash2 className="size-4 text-destructive" />
          </Button>
        </div>
      </div>
    </li>
  )
}
