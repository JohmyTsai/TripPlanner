import L from 'leaflet'
import { useEffect } from 'react'
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import { KIND_SVG_PATH } from '@/components/trip/kindIcon'
import { displayNumbers, sortStops } from '@/domain/order'
import { STOP_KIND_LABEL, STOP_KIND_STYLE, type LatLng, type Stop } from '@/domain/types'

interface Props {
  stops: Stop[]
  /** 無 Stop 時的中心(Trip 目的地) */
  fallbackCenter?: LatLng
  className?: string
}

/** pin:分類色底、序號;備案灰底、虛線框、顯示分類圖示 */
const pinIcon = (stop: Stop, number: number | null) => {
  const backup = !!stop.isBackup
  const bg = backup ? '#9ca3af' : STOP_KIND_STYLE[stop.kind].hex
  const border = backup ? '2px dashed #fff' : '2px solid #fff'
  const inner = backup
    ? `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${KIND_SVG_PATH[stop.kind]}</svg>`
    : String(number)
  return L.divIcon({
    className: '',
    html: `<div style="width:28px;height:28px;border-radius:50%;background:${bg};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px;border:${border};box-shadow:0 1px 4px rgba(0,0,0,.4);opacity:${backup ? 0.85 : 1}">${inner}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })
}

function FitBounds({ points }: { points: LatLng[] }) {
  const map = useMap()
  useEffect(() => {
    if (points.length === 0) return
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 14)
      return
    }
    map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [32, 32] })
  }, [map, points])
  return null
}

/** 每日一張地圖:當日 Stop 標 pin(分類色)、正式點依序連線;備案不連線 */
export function DayMap({ stops, fallbackCenter, className }: Props) {
  const sorted = sortStops(stops)
  const numbers = displayNumbers(sorted)
  const placed = sorted
    .map((s, i) => ({ s, n: numbers[i] }))
    .filter(({ s }) => s.lat != null && s.lng != null)
  const allPoints = placed.map(({ s }) => ({ lat: s.lat!, lng: s.lng! }))
  const routePoints = placed
    .filter(({ s }) => !s.isBackup)
    .map(({ s }) => [s.lat!, s.lng!] as [number, number])
  const center = allPoints[0] ?? fallbackCenter ?? { lat: 25.034, lng: 121.5645 }

  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={12}
      scrollWheelZoom
      className={className ?? 'h-64 w-full rounded-lg sm:h-80'}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {placed.map(({ s, n }) => (
        <Marker key={s.id} position={[s.lat!, s.lng!]} icon={pinIcon(s, n)}>
          <Popup>
            <strong>{s.name}</strong>
            <div>
              {STOP_KIND_LABEL[s.kind]}
              {s.isBackup ? ' · 備案' : ''}
            </div>
            {s.startTime && <div>{s.startTime}</div>}
          </Popup>
        </Marker>
      ))}
      {routePoints.length > 1 && (
        <Polyline positions={routePoints} pathOptions={{ color: '#0d9488', dashArray: '6 6' }} />
      )}
      <FitBounds points={allPoints} />
    </MapContainer>
  )
}
