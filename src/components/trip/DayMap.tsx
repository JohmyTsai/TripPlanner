import L from 'leaflet'
import { Bookmark, BookmarkCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import { KIND_SVG_PATH } from '@/components/trip/kindIcon'
import type { Collapsed } from '@/components/trip/useCollapsed'
import { childrenOf, displayNumbers, topLevel } from '@/domain/order'
import { STOP_KIND_LABEL, STOP_KIND_STYLE, type LatLng, type Stop } from '@/domain/types'

interface Props {
  stops: Stop[]
  /** 無 Stop 時的中心(Trip 目的地) */
  fallbackCenter?: LatLng
  /** 子景點收合狀態(與清單共用) */
  collapsed: Collapsed
  className?: string
}

const svgIcon = (kind: Stop['kind'], size: number) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${KIND_SVG_PATH[kind]}</svg>`

const GRAY = '#9ca3af'

/**
 * 頂層 pin(28px):正式 = 分類色底 + 序號;備案 = 灰底虛線框 + 分類圖示。
 * hiddenKids > 0 時右上角加角標(子景點被收合)。
 */
const parentIcon = (stop: Stop, number: number | null, hiddenKids: number) => {
  const backup = !!stop.isBackup
  const size = 28
  const bg = backup ? GRAY : STOP_KIND_STYLE[stop.kind].hex
  const border = backup ? '2px dashed #fff' : '2px solid #fff'
  const inner = backup ? svgIcon(stop.kind, 14) : String(number)
  const badge =
    hiddenKids > 0
      ? `<div style="position:absolute;top:-6px;right:-8px;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:#1f2937;color:#fff;font-size:10px;line-height:16px;text-align:center;border:1.5px solid #fff">${hiddenKids}</div>`
      : ''
  return L.divIcon({
    className: '',
    html: `<div style="position:relative;width:${size}px;height:${size}px;border-radius:50%;background:${bg};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px;border:${border};box-shadow:0 1px 4px rgba(0,0,0,.4);opacity:${backup ? 0.85 : 1}">${inner}${badge}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  })
}

/** 子景點 pin(22px):白底、分類色框與文字、編號 1-1;備案 = 灰色虛線框 */
const childIcon = (stop: Stop, label: string) => {
  const backup = !!stop.isBackup
  const size = 22
  const color = backup ? GRAY : STOP_KIND_STYLE[stop.kind].hex
  const border = backup ? `2px dashed ${color}` : `2px solid ${color}`
  return L.divIcon({
    className: '',
    html: `<div style="min-width:${size}px;height:${size}px;padding:0 4px;border-radius:11px;background:#fff;color:${color};display:flex;align-items:center;justify-content:center;font-weight:600;font-size:10px;white-space:nowrap;border:${border};box-shadow:0 1px 3px rgba(0,0,0,.35)">${label}</div>`,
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

const SHOW_BACKUP_KEY = 'tp.showBackup'

/** 地圖是否顯示備案 pin;預設顯示,存 localStorage */
function useShowBackup() {
  const [show, setShow] = useState(() => {
    try {
      return localStorage.getItem(SHOW_BACKUP_KEY) !== '0'
    } catch {
      return true
    }
  })
  const toggle = () =>
    setShow((v) => {
      try {
        localStorage.setItem(SHOW_BACKUP_KEY, v ? '0' : '1')
      } catch {
        /* ignore */
      }
      return !v
    })
  return { show, toggle }
}

/** 地圖右上角「備案顯示/隱藏」切換鍵 */
function BackupToggle({
  show,
  count,
  onToggle,
}: {
  show: boolean
  count: number
  onToggle: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (ref.current) L.DomEvent.disableClickPropagation(ref.current)
  }, [])
  return (
    <div ref={ref} className="leaflet-top leaflet-right">
      <div className="leaflet-control leaflet-bar !border-0 shadow">
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={show}
          title={show ? '隱藏備案' : '顯示備案'}
          className={[
            'flex h-8 items-center gap-1 rounded-sm bg-white px-2 text-xs font-medium',
            show ? 'text-teal-700' : 'text-gray-400 line-through',
          ].join(' ')}
        >
          {show ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" />}
          備案 {count}
        </button>
      </div>
    </div>
  )
}

const hasPos = (s: Stop) => s.lat != null && s.lng != null
const toLL = (s: Stop) => [s.lat!, s.lng!] as [number, number]

interface ParentGroup {
  s: Stop
  n: number | null
  label: string
  kids: { s: Stop; label: string }[]
  hidden: boolean
}

/** 父 pin:點擊時縮放到剛好涵蓋父+所有子(重疊時可分開);彈出框列子景點並可收合 */
function ParentMarker({ g, onToggle }: { g: ParentGroup; onToggle: () => void }) {
  const map = useMap()
  const kidsWithPos = g.kids.filter((k) => hasPos(k.s))
  const zoomToGroup = () => {
    if (!kidsWithPos.length || g.hidden) return
    const pts = [toLL(g.s), ...kidsWithPos.map((k) => toLL(k.s))]
    map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 18 })
  }
  return (
    <Marker
      position={toLL(g.s)}
      icon={parentIcon(g.s, g.n, g.hidden ? g.kids.length : 0)}
      eventHandlers={{ click: zoomToGroup }}
    >
      <Popup>
        <strong>
          {g.label} {g.s.name}
        </strong>
        <div>
          {STOP_KIND_LABEL[g.s.kind]}
          {g.s.isBackup ? ' · 備案' : ''}
        </div>
        {g.s.startTime && <div>{g.s.startTime}</div>}
        {g.kids.length > 0 && (
          <div style={{ marginTop: 6 }}>
            <ul style={{ margin: 0, paddingLeft: 16 }}>
              {g.kids.map((k) => (
                <li key={k.s.id}>
                  {k.label} {k.s.name}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={onToggle}
              style={{
                marginTop: 6,
                fontSize: 12,
                padding: '2px 8px',
                border: '1px solid #d1d5db',
                borderRadius: 6,
                background: '#fff',
                cursor: 'pointer',
              }}
            >
              {g.hidden ? '顯示子景點' : '隱藏子景點'}
            </button>
          </div>
        )}
      </Popup>
    </Marker>
  )
}

/**
 * 每日一張地圖:頂層依序連線(teal 虛線);備案只標 pin;
 * 子景點與父同時顯示,父→子畫淺灰輻條;父可收合子景點(角標顯示數量)。
 */
export function DayMap({ stops, fallbackCenter, collapsed, className }: Props) {
  const { show: showBackup, toggle: toggleBackup } = useShowBackup()
  const backupCount = stops.filter((s) => s.isBackup && hasPos(s)).length
  const top = topLevel(stops)
  const numbers = displayNumbers(top)
  const groups: ParentGroup[] = []
  top.forEach((s, i) => {
    if (!hasPos(s)) return
    if (s.isBackup && !showBackup) return
    const label = numbers[i] === null ? '備' : String(numbers[i])
    groups.push({
      s,
      n: numbers[i],
      label,
      kids: childrenOf(stops, s.id).map((c, j) => ({ s: c, label: `${label}-${j + 1}` })),
      hidden: collapsed.isCollapsed(s.id),
    })
  })
  const visibleKids = groups.flatMap((g) =>
    g.hidden
      ? []
      : g.kids
          .filter((k) => hasPos(k.s) && (showBackup || !k.s.isBackup))
          .map((k) => ({ ...k, parent: g.s })),
  )
  const allPoints = [...groups.map((g) => g.s), ...visibleKids.map((k) => k.s)].map((s) => ({
    lat: s.lat!,
    lng: s.lng!,
  }))
  const routePoints = groups.filter((g) => !g.s.isBackup).map((g) => toLL(g.s))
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
      {routePoints.length > 1 && (
        <Polyline positions={routePoints} pathOptions={{ color: '#0d9488', dashArray: '6 6' }} />
      )}
      {visibleKids.map((k) => (
        <Polyline
          key={`spoke-${k.s.id}`}
          positions={[toLL(k.parent), toLL(k.s)]}
          pathOptions={{ color: GRAY, weight: 1.5, dashArray: '3 4', opacity: 0.8 }}
        />
      ))}
      {visibleKids.map((k) => (
        <Marker
          key={k.s.id}
          position={toLL(k.s)}
          icon={childIcon(k.s, k.label)}
          zIndexOffset={-100}
        >
          <Popup>
            <strong>
              {k.label} {k.s.name}
            </strong>
            <div>
              {STOP_KIND_LABEL[k.s.kind]}
              {k.s.isBackup ? ' · 備案' : ''}
            </div>
            <div style={{ color: '#6b7280', fontSize: 12 }}>屬於 {k.parent.name}</div>
          </Popup>
        </Marker>
      ))}
      {groups.map((g) => (
        <ParentMarker key={g.s.id} g={g} onToggle={() => collapsed.toggle(g.s.id)} />
      ))}
      <FitBounds points={allPoints} />
      {backupCount > 0 && (
        <BackupToggle show={showBackup} count={backupCount} onToggle={toggleBackup} />
      )}
    </MapContainer>
  )
}
