import { Plus, ShoppingBag, TriangleAlert, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { repo } from '@/data'
import { dayLabel } from '@/domain/days'
import type { Day, Note, NoteKind } from '@/domain/types'

const KIND_META: Record<NoteKind, { title: string; placeholder: string; icon: ReactNode }> = {
  buy: {
    title: '待買清單',
    placeholder: '要買的東西,Enter 新增',
    icon: <ShoppingBag className="size-4 text-teal-600" />,
  },
  memo: {
    title: '注意事項',
    placeholder: '注意事項,Enter 新增',
    icon: <TriangleAlert className="size-4 text-orange-600" />,
  },
}

/** 同類型記事:未完成在前,其餘依 order */
function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => Number(!!a.done) - Number(!!b.done) || a.order - b.order)
}

function DaySelect({
  days,
  value,
  onChange,
}: {
  days: Day[]
  value: string
  onChange: (dayId: string) => void
}) {
  return (
    <select
      aria-label="第幾天"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-8 shrink-0 rounded-lg border border-input bg-transparent px-1.5 text-sm text-muted-foreground outline-none focus-visible:border-ring"
    >
      <option value="">不限</option>
      {days.map((d, i) => (
        <option key={d.id} value={d.id}>
          {dayLabel(d.date, i)}
        </option>
      ))}
    </select>
  )
}

function NoteRow({ note, days }: { note: Note; days: Day[] }) {
  // 指到已不存在的日子時當作不限
  const dayId = days.some((d) => d.id === note.dayId) ? (note.dayId ?? '') : ''
  return (
    <li className="flex items-center gap-2">
      {note.kind === 'buy' && (
        <input
          type="checkbox"
          aria-label="已買"
          className="size-4 shrink-0 accent-teal-600"
          checked={!!note.done}
          onChange={(e) => repo.updateNote(note.id, { done: e.target.checked || undefined })}
        />
      )}
      <Input
        key={note.text}
        defaultValue={note.text}
        aria-label="內容"
        className={`min-w-0 flex-1 border-transparent px-1.5 shadow-none hover:border-input ${
          note.done ? 'text-muted-foreground line-through' : ''
        }`}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        onBlur={(e) => {
          const text = e.target.value.trim()
          if (!text) e.target.value = note.text
          else if (text !== note.text) void repo.updateNote(note.id, { text })
        }}
      />
      <DaySelect
        days={days}
        value={dayId}
        onChange={(v) => repo.updateNote(note.id, { dayId: v || undefined })}
      />
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="刪除"
        onClick={() => repo.deleteNote(note.id)}
      >
        <X className="size-4 text-muted-foreground" />
      </Button>
    </li>
  )
}

function NoteSection({
  kind,
  tripId,
  days,
  notes,
}: {
  kind: NoteKind
  tripId: string
  days: Day[]
  notes: Note[]
}) {
  const meta = KIND_META[kind]
  const [text, setText] = useState('')
  const [dayId, setDayId] = useState('')
  const list = sortNotes(notes.filter((n) => n.kind === kind))
  const left = list.filter((n) => !n.done).length

  const add = async () => {
    const t = text.trim()
    if (!t) return
    setText('')
    await repo.createNote({ tripId, kind, text: t, dayId: dayId || undefined })
  }

  return (
    <section className="grid content-start gap-2 rounded-lg border p-3">
      <h2 className="flex items-center gap-1.5 font-semibold">
        {meta.icon}
        {meta.title}
        {list.length > 0 && (
          <span className="text-sm font-normal text-muted-foreground">
            {kind === 'buy' ? `未買 ${left} / 共 ${list.length}` : `${list.length} 則`}
          </span>
        )}
      </h2>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void add()
        }}
      >
        <Input
          className="min-w-0 flex-1"
          placeholder={meta.placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <DaySelect days={days} value={dayId} onChange={setDayId} />
        <Button type="submit" size="icon-sm" aria-label="新增" disabled={!text.trim()}>
          <Plus className="size-4" />
        </Button>
      </form>
      {list.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">還沒有內容。</p>
      ) : (
        <ul className="grid gap-1">
          {list.map((n) => (
            <NoteRow key={n.id} note={n} days={days} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** 記事整頁:待買清單 + 注意事項 */
export function NotesPanel({
  tripId,
  days,
  notes,
}: {
  tripId: string
  days: Day[]
  notes: Note[]
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <NoteSection kind="buy" tripId={tripId} days={days} notes={notes} />
      <NoteSection kind="memo" tripId={tripId} days={days} notes={notes} />
    </div>
  )
}

/** 當日頁上方的精簡提示:只列掛在這一天的記事;沒有就不顯示 */
export function DayNotes({ notes, dayId }: { notes: Note[]; dayId: string }) {
  const mine = notes.filter((n) => n.dayId === dayId)
  if (!mine.length) return null
  const buy = sortNotes(mine.filter((n) => n.kind === 'buy'))
  const memo = sortNotes(mine.filter((n) => n.kind === 'memo'))
  return (
    <div className="grid gap-1 rounded-lg bg-muted/60 px-3 py-2 text-sm">
      {memo.map((n) => (
        <div key={n.id} className="flex items-start gap-1.5">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-orange-600" />
          <span className="min-w-0 break-words">{n.text}</span>
        </div>
      ))}
      {buy.map((n) => (
        <label key={n.id} className="flex items-start gap-1.5">
          <input
            type="checkbox"
            className="mt-0.5 size-4 shrink-0 accent-teal-600"
            checked={!!n.done}
            onChange={(e) => repo.updateNote(n.id, { done: e.target.checked || undefined })}
          />
          <span
            className={`min-w-0 break-words ${n.done ? 'text-muted-foreground line-through' : ''}`}
          >
            {n.text}
          </span>
        </label>
      ))}
    </div>
  )
}
