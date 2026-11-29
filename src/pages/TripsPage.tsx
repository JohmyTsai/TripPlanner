import { ClipboardPaste, Plus, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TripForm } from '@/components/trip/TripForm'
import { useDialogs } from '@/components/Dialogs'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { repo, useTrips } from '@/data'
import { ImportError, parseImport } from '@/domain/transfer'

export function TripsPage() {
  const trips = useTrips()
  const [open, setOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const nav = useNavigate()
  const dialogs = useDialogs()

  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')

  /** 匯入一段 JSON;成功回傳 true */
  const importJson = async (json: string) => {
    try {
      const t = await repo.importTrip(parseImport(json))
      nav(`/trip/${t.id}`)
      return true
    } catch (e) {
      await dialogs.notify(e instanceof ImportError ? `匯入失敗:${e.message}` : '匯入失敗')
      return false
    }
  }

  const onImport = async (f: File | undefined) => {
    if (!f) return
    await importJson(await f.text())
    if (fileRef.current) fileRef.current.value = ''
  }

  const onPasteImport = async () => {
    if (await importJson(pasteText)) {
      setPasteOpen(false)
      setPasteText('')
    }
  }

  return (
    <main className="mx-auto max-w-3xl p-4">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-teal-700">TripPlanner</h1>
        <div className="flex gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => onImport(e.target.files?.[0])}
          />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="size-4" /> 匯入
          </Button>
          <Button variant="outline" size="sm" onClick={() => setPasteOpen(true)}>
            <ClipboardPaste className="size-4" /> 貼上匯入
          </Button>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" /> 新旅程
          </Button>
        </div>
      </header>

      {trips === undefined ? null : trips.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">還沒有旅程,先建一個。</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {trips.map((t) => (
            <li key={t.id}>
              <Link to={`/trip/${t.id}`}>
                <Card className="transition hover:border-teal-500">
                  <CardHeader>
                    <CardTitle>{t.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    {t.startDate} ~ {t.endDate}
                    {t.destination ? ` · ${t.destination.name}` : ''}
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={pasteOpen} onOpenChange={setPasteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>貼上匯入</DialogTitle>
            <DialogDescription>貼上從「匯出」得到的 JSON 內容。</DialogDescription>
          </DialogHeader>
          <Textarea
            id="paste-import"
            aria-label="匯入 JSON"
            className="h-48 font-mono text-xs"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder='{"version":1, ...}'
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setPasteOpen(false)}>
              取消
            </Button>
            <Button disabled={!pasteText.trim()} onClick={onPasteImport}>
              匯入
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TripForm
        open={open}
        onOpenChange={setOpen}
        onSubmit={async (v) => {
          const t = await repo.createTrip(v)
          setOpen(false)
          nav(`/trip/${t.id}`)
        }}
      />
    </main>
  )
}
