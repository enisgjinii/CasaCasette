import type { CabinConfiguration } from '@/domain/cabin/types'

/** Lightweight plan silhouette used in project and template cards. No scene render is required. */
export function ProjectThumb({ config, className }: { config: CabinConfiguration; className?: string }) {
  const { widthM: W, depthM: D } = config.dimensions
  const ext = config.extension
  const pad = 8
  const maxW = 100 - pad * 2
  const maxH = 74 - pad * 2
  const s = Math.min(maxW / W, maxH / D)
  const w = W * s
  const d = D * s
  const x = (100 - w) / 2
  const y = (74 - d) / 2
  return (
    <svg viewBox="0 0 100 74" role="img" aria-label={config.name} className={className}>
      <rect x="0" y="0" width="100" height="74" rx="10" fill="#f5f5f2" />
      <rect x={x} y={y} width={w} height={d} fill="#e4e3dc" stroke="#9a9a92" strokeWidth="1" />
      {ext && (() => {
        const ex = ext.widthM * s
        const ey = ext.depthM * s
        let rx: number
        let ry: number
        let rw = ex
        let rh = ey
        if (ext.wall === 'front') { rx = x + ext.offsetM * s; ry = y + d }
        else if (ext.wall === 'back') { rx = x + (W - ext.offsetM - ext.widthM) * s; ry = y - ey }
        else if (ext.wall === 'left') { rx = x - ey; ry = y + (D - ext.offsetM - ext.widthM) * s; rw = ey; rh = ex }
        else { rx = x + w; ry = y + ext.offsetM * s; rw = ey; rh = ex }
        return <rect x={rx} y={ry} width={rw} height={rh} fill="#dce8b3" stroke="#7f970a" strokeWidth="1" strokeDasharray="3 2" />
      })()}
      <rect x={x} y={y} width={w} height={d} fill="none" stroke="#5d5d57" strokeWidth="1" />
    </svg>
  )
}
