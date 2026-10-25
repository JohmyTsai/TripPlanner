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
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  GripVertical,
  Navigation,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useCallback, useState, type ReactNode } from 'react'
import { KindIcon } from '@/components/trip/kindIcon'
import { Button } from '@/components/ui/button'
import { googleMapsDirectionsUrl } from '@/domain/nav'
import { childrenOf, displayNumbers, moveDown, moveUp, renumber, topLevel } from '@/domain/order'
import { STOP_KIND_LABEL, STOP_KIND_STYLE, type Stop } from '@/domain/types'

interface Props {
  /** 當日所有 Stop(含子景點) */
  stops: Stop[]
  onReorder: (stops: Stop[]) => void
  onEdit: (s: Stop) => void
  onDelete: (s: Stop, childCount: number) => void
  onToggleBackup: (s: Stop) => void
  onAddChild: (parent: Stop) => void
}

const COLLAPSE_KEY = 'tp.collapsed'

function useCollapsed() {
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
  return { isCollapsed: (id: string) => set.has(id), toggle }
}

export function StopList({
  stops,
  onReorder,
  onEdit,
  onDelete,
  onToggleBackup,
  onAddChild,
}: Props) {
  const top = topLevel(stops)
  const numbers = displayNumbers(top)
  const { isCollapsed, toggle } = useCollapsed()

  if (!top.length)
    return <p className="py-8 text-center text-sm text-muted-foreground">這天還沒有行程點。</p>

  return (
    <SortableList items={top} onReorder={onReorder}>
      {(s, i) => {
        const kids = childrenOf(stops, s.id)
        const collapsed = isCollapsed(s.id)
        const label = numbers[i] === null ? '備' : String(numbers[i])
        return (
          <Row
            key={s.id}
            stop={s}
            label={label}
            isFirst={i === 0}
            isLast={i === top.length - 1}
            onUp={() => onReorder(moveUp(top, s.id))}
            onDown={() => onReorder(moveDown(top, s.id))}
            onEdit={() => onEdit(s)}
            onDelete={() => onDelete(s, kids.length)}
            onToggleBackup={() => onToggleBackup(s)}
            extraActions={
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={() => onAddChild(s)}
                aria-label="新增子景點"
                title="新增子景點"
              >
                <Plus className="size-4" />
              </Button>
            }
            header={
              kids.length > 0 && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => toggle(s.id)}
                  aria-expanded={!collapsed}
                >
                  {collapsed ? (
                    <ChevronRight className="size-3.5" />
                  ) : (
                    <ChevronDown className="size-3.5" />
                  )}
                  {kids.length} 個子景點
                </button>
              )
            }
          >
            {kids.length > 0 && !collapsed && (
              <div className="mt-2 border-l-2 border-muted pl-2">
                <SortableList items={kids} onReorder={onReorder}>
                  {(c, j) => (
                    <Row
                      key={c.id}
                      stop={c}
                      label={`${label}-${j + 1}`}
                      small
                      isFirst={j === 0}
                      isLast={j === kids.length - 1}
                      onUp={() => onReorder(moveUp(kids, c.id))}
                      onDown={() => onReorder(moveDown(kids, c.id))}
                      onEdit={() => onEdit(c)}
                      onDelete={() => onDelete(c, 0)}
                      onToggleBackup={() => onToggleBackup(c)}
                    />
                  )}
                </SortableList>
              </div>
            )}
          </Row>
        )
      }}
    </SortableList>
  )
}

/** 可拖拉排序的清單;每層自己一個 DndContext */
function SortableList({
  items,
  onReorder,
  children,
}: {
  items: Stop[]
  onReorder: (stops: Stop[]) => void
  children: (s: Stop, i: number) => ReactNode
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e
    if (!over || active.id === over.id) return
    const from = items.findIndex((s) => s.id === active.id)
    const to = items.findIndex((s) => s.id === over.id)
    if (from < 0 || to < 0) return
    onReorder(renumber(arrayMove(items, from, to)))
  }
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items.map((s) => s.id)} strategy={verticalListSortingStrategy}>
        <ol className="grid content-start gap-2">{items.map((s, i) => children(s, i))}</ol>
      </SortableContext>
    </DndContext>
  )
}

interface RowProps {
  stop: Stop
  label: string
  small?: boolean
  isFirst: boolean
  isLast: boolean
  onUp: () => void
  onDown: () => void
  onEdit: () => void
  onDelete: () => void
  onToggleBackup: () => void
  extraActions?: ReactNode
  header?: ReactNode
  children?: ReactNode
}

function Row({
  stop,
  label,
  small,
  isFirst,
  isLast,
  onUp,
  onDown,
  onEdit,
  onDelete,
  onToggleBackup,
  extraActions,
  header,
  children,
}: RowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: stop.id,
  })
  const style = { transform: CSS.Transform.toString(transform), transition }
  const hasPos = stop.lat != null && stop.lng != null
  const backup = !!stop.isBackup
  const kindStyle = STOP_KIND_STYLE[stop.kind]

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={[
        'rounded-lg border bg-card',
        small ? 'p-2' : 'p-3',
        isDragging ? 'opacity-60 shadow-lg' : '',
        backup ? 'border-dashed opacity-60' : '',
      ].join(' ')}
    >
      <div className="flex gap-2">
        <button
          type="button"
          className="hidden cursor-grab touch-none self-start pt-1 text-muted-foreground sm:block"
          aria-label="拖拉排序"
          {...attributes}
          {...listeners}
        >
          <GripVertical className={small ? 'size-4' : 'size-5'} />
        </button>
        <div
          className={[
            'flex shrink-0 items-center justify-center rounded-full font-semibold text-white',
            small ? 'h-6 min-w-6 px-1 text-[11px]' : 'size-7 text-sm',
            backup ? 'bg-gray-400' : kindStyle.circle,
          ].join(' ')}
          title={backup ? '備案' : undefined}
        >
          {label}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={small ? 'text-sm font-medium' : 'font-medium'}>{stop.name}</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${kindStyle.badge}`}
            >
              <KindIcon kind={stop.kind} className="size-3" />
              {STOP_KIND_LABEL[stop.kind]}
            </span>
            {backup && (
              <span className="rounded-full border border-dashed px-2 py-0.5 text-xs text-muted-foreground">
                備案
              </span>
            )}
            {(stop.startTime || stop.durationMin) && (
              <span className="text-sm text-muted-foreground">
                {stop.startTime ?? ''}
                {stop.durationMin ? `${stop.startTime ? ' · ' : ''}${stop.durationMin} 分` : ''}
              </span>
            )}
          </div>
          {stop.address && (
            <div className="truncate text-xs text-muted-foreground">{stop.address}</div>
          )}
          {stop.note && <div className="mt-1 whitespace-pre-wrap text-sm">{stop.note}</div>}
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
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
            {header}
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
            {extraActions}
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={onToggleBackup}
              aria-label={backup ? '改為正式' : '改為備案'}
              title={backup ? '改為正式' : '改為備案'}
            >
              {backup ? (
                <BookmarkCheck className="size-4 text-teal-600" />
              ) : (
                <Bookmark className="size-4" />
              )}
            </Button>
            <Button size="icon-sm" variant="ghost" onClick={onEdit} aria-label="編輯">
              <Pencil className="size-4" />
            </Button>
            <Button size="icon-sm" variant="ghost" onClick={onDelete} aria-label="刪除">
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </div>
        </div>
      </div>
      {children}
    </li>
  )
}
