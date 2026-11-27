import { presetOf } from '@/data/openingCatalog'
import type { Opening } from '@/domain/cabin/types'

/** How far a hinged door leaf reaches outside the wall (m); 0 for everything that does not swing. */
export function doorSwing(opening: Opening): number {
  if (opening.kind !== 'door') return 0
  const plan = presetOf(opening.variant).plan
  if (plan === 'window' || plan === 'sliding' || plan === 'garage') return 0
  return plan === 'double' ? opening.widthM / 2 : opening.widthM
}

const TIMBER = '#d9a066'

interface SymbolProps {
  opening: Opening
  /** Visual wall band thickness, cm. */
  vt: number
  stroke: string
}

/**
 * Architectural plan symbol of an opening, drawn in the wall's local frame
 * (x along the wall, negative y pointing into the cabin; the wall band is y ∈ [-vt, 0]).
 * Hinged doors open outwards.
 */
export function OpeningSymbol({ opening, vt, stroke }: SymbolProps) {
  const u0 = opening.offsetM * 100
  const w = opening.widthM * 100
  const u1 = u0 + w
  const common = { stroke, fill: 'none', vectorEffect: 'non-scaling-stroke' as const }

  const plan = presetOf(opening.variant).plan
  const frame = (x: number, y: number, width: number, height: number, fill = TIMBER) => (
    <rect x={x} y={y} width={width} height={height} {...common} fill={fill} strokeWidth={1} />
  )
  if (plan === 'window') {
    // Timber casing on both faces, deeper than the wall, with the handle on the inside.
    return (
      <g>
        {frame(u0, -vt - 3, w, vt + 7)}
        {frame(u0 + 3, -vt - 3, w - 6, vt + 7, '#c98d55')}
        <line x1={u0 + 3} x2={u1 - 3} y1={-vt - 1.5} y2={-vt - 1.5} {...common} strokeWidth={0.8} />
        {frame(u1 - 9, -vt - 8, 2.5, 5, '#fff')}
      </g>
    )
  }
  if (plan === 'sliding') {
    const half = w / 2
    return (
      <g>
        <line x1={u0} x2={u0} y1={-vt} y2={0} {...common} strokeWidth={1} />
        <line x1={u1} x2={u1} y1={-vt} y2={0} {...common} strokeWidth={1} />
        <line x1={u0} x2={u0 + half + 4} y1={-vt * 0.7} y2={-vt * 0.7} {...common} strokeWidth={1.6} />
        <line x1={u0 + half - 4} x2={u1} y1={-vt * 0.3} y2={-vt * 0.3} {...common} strokeWidth={1.6} />
      </g>
    )
  }
  if (plan === 'garage') {
    return (
      <g>
        <line x1={u0} x2={u0} y1={-vt} y2={0} {...common} strokeWidth={1} />
        <line x1={u1} x2={u1} y1={-vt} y2={0} {...common} strokeWidth={1} />
        <line x1={u0} x2={u1} y1={-vt / 2} y2={-vt / 2} {...common} strokeWidth={1.4} strokeDasharray="6 3" />
      </g>
    )
  }
  const casing = (
    <g>
      {frame(u0, -vt - 2, w, 2)}
      {frame(u0, 0, w, 2.5)}
      <line x1={u0 + w / 3} x2={u0 + w / 3} y1={-vt} y2={0} {...common} strokeWidth={0.8} />
      <line x1={u1 - w / 3} x2={u1 - w / 3} y1={-vt} y2={0} {...common} strokeWidth={0.8} />
    </g>
  )
  if (plan === 'double') {
    const h = w / 2
    return (
      <g>
        {casing}
        <line x1={u0} x2={u0} y1={2.5} y2={h} {...common} strokeWidth={1} />
        <path d={`M ${u0 + h} 2.5 Q ${u0 + h} ${h} ${u0} ${h}`} {...common} strokeWidth={1} />
        <line x1={u1} x2={u1} y1={2.5} y2={h} {...common} strokeWidth={1} />
        <path d={`M ${u1 - h} 2.5 Q ${u1 - h} ${h} ${u1} ${h}`} {...common} strokeWidth={1} />
      </g>
    )
  }
  // Single leaf hinged on the right: open leaf, swing arc and handle.
  return (
    <g>
      {casing}
      {frame(u0 + 3, 4.5, Math.min(14, w / 4), 2.5, '#fff')}
      <line x1={u1} x2={u1} y1={2.5} y2={w} {...common} strokeWidth={1} />
      <path d={`M ${u0} 2.5 A ${w} ${w - 2.5} 0 0 0 ${u1} ${w}`} {...common} strokeWidth={1} />
    </g>
  )
}
