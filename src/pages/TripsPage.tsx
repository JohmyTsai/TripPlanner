import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TripForm } from '@/components/trip/TripForm'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { repo } from '@/data/dexieRepository'
import { ImportError, parseImport } from '@/domain/transfer'

export function TripsPage() {
  const trips = useLiveQuery(() => repo.listTrips(), [])
  const [open, setOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const nav = useNavigate()

  const onImport = async (f: File | undefined) => {
    if (!f) return
    try {
      const data = parseImport(await f.text())
      const t = await repo.importTrip(data)
      nav(`/trip/${t.id}`)
    } catch (e) {
      alert(e instanceof ImportError ? `匯入失敗:${e.message}` : '匯入失敗')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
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
