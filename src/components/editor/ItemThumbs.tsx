import { presetOf } from '@/data/openingCatalog'
import type { OpeningVariant } from '@/domain/cabin/types'

const s = '#7c858d'

/** Small schematic elevation of an opening, drawn at its real aspect ratio. */
export function OpeningThumb({ variant }: { variant: OpeningVariant }) {
  const p = presetOf(variant)
  const k = Math.min(40 / p.widthM, 34 / p.heightM)
  const w = p.widthM * k
  const h = p.heightM * k
  const x = 24 - w / 2
  const y = 20 - h / 2
  const glass = p.kind === 'window' || p.group === 'door-glazed' || p.group === 'door-sliding'
  const fill = glass ? '#dbeaf1' : '#f6e7d2'
  return (
    <svg viewBox="0 0 48 40" className="h-9 w-11" aria-hidden>
      <g fill={fill} stroke={s} strokeWidth="1.4">
        <rect x={x} y={y} width={w} height={h} />
        {p.plan === 'double' && <line x1={24} x2={24} y1={y} y2={y + h} />}
        {p.plan === 'sliding' && <path d={`M${24} ${y}v${h}`} />}
        {p.plan === 'garage' && [0.25, 0.5, 0.75].map((f) => <line key={f} x1={x} x2={x + w} y1={y + h * f} y2={y + h * f} />)}
        {p.kind === 'window' && w > 12 && <line x1={24} x2={24} y1={y} y2={y + h} />}
        {p.kind === 'window' && h > 14 && <line x1={x} x2={x + w} y1={20} y2={20} />}
      </g>
    </svg>
  )
}
