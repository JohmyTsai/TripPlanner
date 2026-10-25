import { Bed, Camera, MoreHorizontal, TrainFront, Utensils, type LucideProps } from 'lucide-react'
import type { StopKind } from '@/domain/types'

const ICONS: Record<StopKind, React.ComponentType<LucideProps>> = {
  sight: Camera,
  food: Utensils,
  lodging: Bed,
  transit: TrainFront,
  other: MoreHorizontal,
}

export function KindIcon({ kind, ...props }: { kind: StopKind } & LucideProps) {
  const Icon = ICONS[kind]
  return <Icon {...props} />
}

/** 地圖 pin 用的內嵌 SVG path(lucide 24x24 viewBox) */
export const KIND_SVG_PATH: Record<StopKind, string> = {
  sight:
    '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  food: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  lodging:
    '<path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/>',
  transit:
    '<path d="M8 3.1V7a4 4 0 0 0 8 0V3.1"/><path d="m9 15-1-1"/><path d="m15 15 1-1"/><path d="M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z"/><path d="m8 19-2 3"/><path d="m16 19 2 3"/>',
  other:
    '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
}
