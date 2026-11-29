import { Route, Routes } from 'react-router-dom'
import { DataStatusBanner } from '@/components/DataStatusBanner'
import { InstallPrompt } from '@/components/InstallPrompt'
import { TripPage } from '@/pages/TripPage'
import { TripsPage } from '@/pages/TripsPage'

export default function App() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <DataStatusBanner />
      <Routes>
        <Route path="/" element={<TripsPage />} />
        <Route path="/trip/:tripId" element={<TripPage />} />
      </Routes>
      {import.meta.env.MODE !== 'artifact' && <InstallPrompt />}
    </div>
  )
}
