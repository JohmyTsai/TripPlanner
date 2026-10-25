import type { LatLng, Place } from '@/domain/types'
import type { PlaceSearchProvider } from './provider'

interface NominatimRow {
  display_name: string
  name?: string
  lat: string
  lon: string
}

/** 偏向半徑(度),約 50 km */
const BIAS_DEG = 0.45

/**
 * Nominatim 公開服務。使用政策:每秒 ≤1 請求、需 User-Agent / Referer。
 * 瀏覽器無法改 User-Agent,靠 Referer;UI 端需 debounce ≥ 1s。
 */
export class NominatimProvider implements PlaceSearchProvider {
  private readonly base: string
  constructor(base = 'https://nominatim.openstreetmap.org') {
    this.base = base
  }

  async search(query: string, near?: LatLng, signal?: AbortSignal): Promise<Place[]> {
    const q = query.trim()
    if (!q) return []
    const p = new URLSearchParams({
      q,
      format: 'jsonv2',
      limit: '8',
      'accept-language': 'zh-TW,ja,en',
    })
    if (near) {
      p.set(
        'viewbox',
        [near.lng - BIAS_DEG, near.lat + BIAS_DEG, near.lng + BIAS_DEG, near.lat - BIAS_DEG].join(
          ',',
        ),
      )
      // bounded=0:優先 viewbox 內,但不排除外面
      p.set('bounded', '0')
    }
    const res = await fetch(`${this.base}/search?${p.toString()}`, { signal })
    if (!res.ok) throw new Error(`Nominatim ${res.status}`)
    const rows = (await res.json()) as NominatimRow[]
    return rows.map((r) => ({
      name: r.name || r.display_name.split(',')[0],
      address: r.display_name,
      lat: Number(r.lat),
      lng: Number(r.lon),
    }))
  }
}

export const placeSearch: PlaceSearchProvider = new NominatimProvider()
