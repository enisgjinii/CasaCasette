import { presetOf } from '@/data/openingCatalog'
import type { Opening } from '@/domain/cabin/types'

interface SymbolProps {
  opening: Opening
  /** Visual wall band thickness, cm. */
  vt: number
  stroke: string
}

/**
 * Architectural plan symbol of an opening, drawn in the wall's local frame
 * (x along the wall, negative y pointing into the cabin; the wall band is y ∈ [-vt, 0]).
 */
export function OpeningSymbol({ opening, vt, stroke }: SymbolProps) {
  const u0 = opening.offsetM * 100
  const w = opening.widthM * 100
  const u1 = u0 + w
  const common = { stroke, fill: 'none', vectorEffect: 'non-scaling-stroke' as const }

  const plan = presetOf(opening.variant).plan
  if (plan === 'window') {
    return (
      <g>
        {[0.2, 0.5, 0.8].map((k) => (
          <line key={k} x1={u0} x2={u1} y1={-vt * k} y2={-vt * k} {...common} strokeWidth={k === 0.5 ? 1.6 : 0.8} />
        ))}
        <line x1={u0} x2={u0} y1={-vt} y2={0} {...common} strokeWidth={1} />
        <line x1={u1} x2={u1} y1={-vt} y2={0} {...common} strokeWidth={1} />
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
  if (plan === 'double') {
    const h = w / 2
    return (
      <g>
        <line x1={u0} x2={u0} y1={-vt} y2={-vt - h} {...common} strokeWidth={1.4} />
        <path d={`M ${u0 + h} ${-vt} A ${h} ${h} 0 0 0 ${u0} ${-vt - h}`} {...common} strokeWidth={0.8} />
        <line x1={u1} x2={u1} y1={-vt} y2={-vt - h} {...common} strokeWidth={1.4} />
        <path d={`M ${u1 - h} ${-vt} A ${h} ${h} 0 0 1 ${u1} ${-vt - h}`} {...common} strokeWidth={0.8} />
      </g>
    )
  }
  return (
    <g>
      <line x1={u0} x2={u0} y1={-vt} y2={-vt - w} {...common} strokeWidth={1.4} />
      <path d={`M ${u1} ${-vt} A ${w} ${w} 0 0 0 ${u0} ${-vt - w}`} {...common} strokeWidth={0.8} />
    </g>
  )
}
