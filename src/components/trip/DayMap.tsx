import L from 'leaflet'
import { useEffect } from 'react'
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import { sortStops } from '@/domain/order'
import type { LatLng, Stop } from '@/domain/types'

interface Props {
  stops: Stop[]
  /** 無 Stop 時的中心(Trip 目的地) */
  fallbackCenter?: LatLng
  className?: string
}

const numberIcon = (n: number) =>
  L.divIcon({
    className: '',
    html: `<div style="width:28px;height:28px;border-radius:50%;background:#0d9488;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)">${n}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })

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

/** 每日一張地圖:當日 Stop 標 pin、依序連線 */
export function DayMap({ stops, fallbackCenter, className }: Props) {
  const placed = sortStops(stops).filter((s) => s.lat != null && s.lng != null)
  const points = placed.map((s) => ({ lat: s.lat!, lng: s.lng! }))
  const center = points[0] ?? fallbackCenter ?? { lat: 25.034, lng: 121.5645 }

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
      {placed.map((s, i) => (
        <Marker key={s.id} position={[s.lat!, s.lng!]} icon={numberIcon(i + 1)}>
          <Popup>
            <strong>{s.name}</strong>
            {s.startTime && <div>{s.startTime}</div>}
          </Popup>
        </Marker>
      ))}
      {points.length > 1 && (
        <Polyline
          positions={points.map((p) => [p.lat, p.lng])}
          pathOptions={{ color: '#0d9488', dashArray: '6 6' }}
        />
      )}
      <FitBounds points={points} />
    </MapContainer>
  )
}
