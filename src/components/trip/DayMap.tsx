import L from 'leaflet'
import { useEffect } from 'react'
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import { KIND_SVG_PATH } from '@/components/trip/kindIcon'
import { childrenOf, displayNumbers, topLevel } from '@/domain/order'
import { STOP_KIND_LABEL, STOP_KIND_STYLE, type LatLng, type Stop } from '@/domain/types'

interface Props {
  stops: Stop[]
  /** 無 Stop 時的中心(Trip 目的地) */
  fallbackCenter?: LatLng
  className?: string
}

const svgIcon = (kind: Stop['kind'], size: number) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${KIND_SVG_PATH[kind]}</svg>`

/**
 * pin:
 * - 頂層正式:分類色底 + 序號(28px)
 * - 頂層備案:灰底虛線框 + 分類圖示(28px)
 * - 子景點:分類色底 + 分類圖示(20px),備案則灰
 */
const pinIcon = (stop: Stop, number: number | null, child: boolean) => {
  const backup = !!stop.isBackup
  const size = child ? 20 : 28
  const bg = backup ? '#9ca3af' : STOP_KIND_STYLE[stop.kind].hex
  const border = backup ? '2px dashed #fff' : '2px solid #fff'
  const inner = child || backup ? svgIcon(stop.kind, child ? 11 : 14) : String(number)
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${bg};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px;border:${border};box-shadow:0 1px 4px rgba(0,0,0,.4);opacity:${backup ? 0.85 : 1}">${inner}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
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

interface Placed {
  s: Stop
  n: number | null
  child: boolean
  label: string
}

/** 每日一張地圖:頂層依序連線;備案與子景點只標 pin */
export function DayMap({ stops, fallbackCenter, className }: Props) {
  const top = topLevel(stops)
  const numbers = displayNumbers(top)
  const placed: Placed[] = []
  top.forEach((s, i) => {
    const label = numbers[i] === null ? '備' : String(numbers[i])
    if (s.lat != null && s.lng != null) placed.push({ s, n: numbers[i], child: false, label })
    childrenOf(stops, s.id).forEach((c, j) => {
      if (c.lat != null && c.lng != null)
        placed.push({ s: c, n: null, child: true, label: `${label}-${j + 1}` })
    })
  })
  const allPoints = placed.map(({ s }) => ({ lat: s.lat!, lng: s.lng! }))
  const routePoints = placed
    .filter(({ s, child }) => !child && !s.isBackup)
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
      {placed.map(({ s, n, child, label }) => (
        <Marker
          key={s.id}
          position={[s.lat!, s.lng!]}
          icon={pinIcon(s, n, child)}
          zIndexOffset={child ? -100 : 0}
        >
          <Popup>
            <strong>
              {label} {s.name}
            </strong>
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
