import { carportFrame } from '@/domain/geometry/shelter'
import { useId, useRef, useState, type ReactNode } from 'react'
import { WALL_IDS, type CabinConfiguration, type WallId } from '@/domain/cabin/types'
import { COURSE_HEIGHT_M, cornerProjectionM } from '@/domain/geometry/corners'
import { openingRect } from '@/domain/geometry/openings'
import { buildRoofSlabs } from '@/domain/geometry/roofs'
import { wallFrame, wallLength, wallTopProfile } from '@/domain/geometry/walls'
import { useElementSize } from '@/hooks/useElementSize'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { PlanView } from './PlanView'

const SHEETS = ['plan', 'elevation', 'foundation'] as const
type Sheet = (typeof SHEETS)[number]
type Pt = [number, number]

const metres = (m: number) => m.toFixed(3)

/** The 2D mode: the editable floor plan plus read-only drawing sheets derived from the same design. */
export function DrawingSheets() {
  const config = useProjectStore((s) => s.config)
  const [sheet, setSheet] = useState<Sheet>('plan')
  const [wall, setWall] = useState<WallId>('front')
  const pill = 'h-8 rounded-full px-3 text-[12px] font-bold text-muted aria-pressed:bg-deep aria-pressed:text-paper'
  return (
    <div className="relative h-full w-full">
      {sheet === 'plan' ? <PlanView /> : (
        <div className="h-full w-full bg-white">
          {config.footprint
            ? <p role="status" className="flex h-full items-center justify-center px-6 text-center text-sm text-muted">{t('sheet.rectangleOnly')}</p>
            : sheet === 'elevation' ? <Elevation config={config} wall={wall} /> : <Foundation config={config} />}
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-2 top-[6.1rem] z-10 flex flex-col items-center gap-1 lg:top-2">
        <div role="group" aria-label={t('sheet.label')} className="glass pointer-events-auto flex gap-0.5 rounded-full p-1">
          {SHEETS.map((id) => <button key={id} type="button" aria-pressed={sheet === id} onClick={() => setSheet(id)} className={pill}>{t(`sheet.${id}`)}</button>)}
        </div>
        {sheet === 'elevation' && !config.footprint && (
          <div role="group" aria-label={t('sheet.wall')} className="glass pointer-events-auto flex gap-0.5 rounded-full p-1">
            {WALL_IDS.map((id) => <button key={id} type="button" aria-pressed={wall === id} onClick={() => setWall(id)} className={pill}>{t(`plan.wall.${id}`)}</button>)}
          </div>
        )}
      </div>
    </div>
  )
}

interface Bounds { minX: number; maxX: number; minY: number; maxY: number }

/** Fits a drawing (centimetres, y down) in the canvas; text and dots keep a constant screen size. */
function Paper({ label, title, note, bounds, children }: { label: string; title: string; note?: string; bounds: Bounds; children: (px: (n: number) => number) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const size = useElementSize(ref)
  const width = bounds.maxX - bounds.minX
  const height = bounds.maxY - bounds.minY
  const padX = Math.min(110, size.w * 0.18)
  const compact = size.w < 640 || size.h < 460
  const top = compact ? Math.min(198, size.h * 0.6) : 190
  const bottom = compact ? Math.min(66, size.h * 0.2) : 130
  const s = Math.max(0.05, Math.min((size.w - 2 * padX) / width, (size.h - top - bottom) / height))
  const px = (n: number) => n / s
  const x = (size.w - width * s) / 2 - bounds.minX * s
  const y = top + (size.h - top - bottom - height * s) / 2 - bounds.minY * s
  const cx = (bounds.minX + bounds.maxX) / 2
  return (
    <div ref={ref} className="h-full w-full overflow-hidden">
      <svg role="img" aria-label={label} width={size.w} height={size.h} style={{ fontFamily: 'Helvetica, Arial, sans-serif' }}>
        <g transform={`translate(${x} ${y}) scale(${s})`}>
          {!compact && <text x={cx} y={bounds.minY - px(34)} textAnchor="middle" fontSize={px(21)}>{title}</text>}
          {children(px)}
          {!compact && <g fontSize={px(12)} textAnchor="middle">
            <text x={cx} y={bounds.maxY + px(34)} fontSize={px(15)}>{label}</text>
            <text x={cx} y={bounds.maxY + px(54)}>Vittoria Srl - Casacasette.it · Via Magnano, 3</text>
            {note && <text x={cx} y={bounds.maxY + px(74)} fontSize={px(11)} fill="#666">{note}</text>}
          </g>}
        </g>
      </svg>
    </div>
  )
}

/** Dimension from a to b with end dots; the text sits on the upper / left side of the line. */
function Dim({ a, b, px, text }: { a: Pt; b: Pt; px: (n: number) => number; text?: string }) {
  let angle = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
  if (angle >= 90) angle -= 180
  if (angle < -90) angle += 180
  return (
    <g>
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#000" strokeWidth={px(1)} />
      <circle cx={a[0]} cy={a[1]} r={px(1.8)} />
      <circle cx={b[0]} cy={b[1]} r={px(1.8)} />
      <text transform={`translate(${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}) rotate(${angle})`} y={-px(6)} textAnchor="middle" fontSize={px(16)}>
        {text ?? metres(Math.hypot(b[0] - a[0], b[1] - a[1]) / 100)}
      </text>
    </g>
  )
}

/** Convex hull (monotone chain): the outline of a roof slab seen from one side. */
function hull(points: Pt[]): Pt[] {
  const sorted = [...points].sort((p, q) => p[0] - q[0] || p[1] - q[1])
  const half = (list: Pt[]) => {
    const out: Pt[] = []
    for (const p of list) {
      while (out.length > 1) {
        const [o, a] = [out[out.length - 2]!, out[out.length - 1]!]
        if ((a[0] - o[0]) * (p[1] - o[1]) - (a[1] - o[1]) * (p[0] - o[0]) > 0) break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(sorted), ...half([...sorted].reverse())]
}

function Elevation({ config, wall }: { config: CabinConfiguration; wall: WallId }) {
  const clip = useId()
  const L = wallLength(config, wall) * 100
  const { origin, rotationY } = wallFrame(wall, config.dimensions.widthM, config.dimensions.depthM, config.footprint)
  const profile = wallTopProfile(config, wall, false).map((p): Pt => [p.u * 100, -p.y * 100])
  const body = [[0, 0], ...profile, [L, 0]].map((p) => p.join(',')).join(' ')
  const tail = cornerProjectionM(config) * 100
  const eave = config.dimensions.wallHeightM * 100

  // Roof slabs projected onto this wall's plane (u along the wall, height up).
  const gableEnd = config.roof.type === 'gable'
    ? wall === 'front' || wall === 'back'
    : (wall === 'front' || wall === 'back') === (config.roof.highSide === 'left' || config.roof.highSide === 'right')
  const rise = (config.roof.pitchDeg * Math.PI) / 180
  const slabs = buildRoofSlabs(config).map((slab) => {
    const thick = slab.thicknessM / Math.cos(rise)
    return hull(slab.corners.flatMap(([x, y, z]) => {
      const u = ((x - origin[0]) * Math.cos(rotationY) - (z - origin[2]) * Math.sin(rotationY)) * 100
      return [[u, -y * 100], [u, -(y + thick) * 100]] as Pt[]
    }))
  })
  const all = slabs.flat()
  const minU = Math.min(-tail, ...all.map((p) => p[0]))
  const maxU = Math.max(L + tail, ...all.map((p) => p[0]))
  const peak = Math.min(...all.map((p) => p[1]))
  const courses = Array.from({ length: Math.ceil(-peak / (COURSE_HEIGHT_M * 100)) }, (_, i) => -(i + 1) * COURSE_HEIGHT_M * 100)
  const line = { stroke: '#000', strokeWidth: 1, vectorEffect: 'non-scaling-stroke' as const }
  const openings = config.openings.filter((o) => o.wall === wall)
  const open = Boolean(config.openFront) && wall === 'front'
  const posts = config.carport ? carportFrame(config).posts : undefined

  return (
    <Paper
      label={`${config.name} · ${t(`plan.wall.${wall}`)}`}
      title={t('sheet.elevation')}
      note={t('sheet.demoNote')}
      bounds={{ minX: minU - 50, maxX: maxU + 20, minY: peak - 40, maxY: 20 }}
    >
      {(px) => (
        <>
          <clipPath id={clip}><polygon points={body} /></clipPath>
          {posts ? posts.map((post, i) => {
            const u = ((post.x - origin[0]) * Math.cos(rotationY) - (post.z - origin[2]) * Math.sin(rotationY)) * 100
            return <rect key={i} x={u - post.size * 50} y={-post.height * 100} width={post.size * 100} height={post.height * 100} fill="#efcd93" {...line} />
          }) : <polygon points={body} fill={open ? '#fff' : '#efcd93'} {...line} />}
          {!open && !posts && <g clipPath={`url(#${clip})`}>{courses.map((y) => <line key={y} x1={0} x2={L} y1={y} y2={y} {...line} />)}</g>}
          {/* log ends of the crossing walls */}
          {!posts && tail > 0 && [-tail, L].map((x) => (
            <g key={x}>
              <rect x={x} y={-eave} width={tail} height={eave} fill="#efcd93" {...line} />
              {courses.filter((y) => y > -eave).map((y) => <line key={y} x1={x} x2={x + tail} y1={y} y2={y} {...line} />)}
            </g>
          ))}

          {openings.map((op) => {
            const r = openingRect(op)
            const x = r.u0 * 100
            const w = (r.u1 - r.u0) * 100
            const y = -r.v1 * 100
            const h = (r.v1 - r.v0) * 100
            const glassTop = y + 8
            const glassH = op.kind === 'door' ? h * 0.55 : h - 16
            return (
              <g key={op.id}>
                <rect x={x} y={y} width={w} height={h} fill="#dc9f63" {...line} />
                <rect x={x + 8} y={glassTop} width={w - 16} height={glassH} fill="#eaf4f7" {...line} />
                <line x1={x + w / 2} x2={x + w / 2} y1={glassTop} y2={glassTop + glassH} {...line} />
                <line x1={x + 8} x2={x + w - 8} y1={glassTop + glassH / 2} y2={glassTop + glassH / 2} {...line} />
                {op.kind === 'door' && <rect x={x + 3} y={-h * 0.5} width={10} height={2.5} fill="#fff" {...line} />}
              </g>
            )
          })}

          {slabs.map((points, i) => <polygon key={i} points={points.map((p) => p.join(',')).join(' ')} fill={gableEnd ? '#dc9f63' : ROOF_FILL[config.roof.covering]} {...line} />)}
          {config.accessories.gutters && !gableEnd && <rect x={minU} y={-eave - 4} width={maxU - minU} height={7} fill="#333" />}

          <Dim px={px} a={[minU - 20, 0]} b={[minU - 20, -eave]} />
          <Dim px={px} a={[minU - 50, 0]} b={[minU - 50, peak]} />
          <Dim px={px} a={[0, 18]} b={[L, 18]} />
          {gableEnd && config.roof.type === 'gable' && (() => {
            // Length of one roof slope, along the top of the right-hand panel.
            const apex = all.reduce((best, p) => (p[1] < best[1] ? p : best))
            const end = all.filter((p) => p[0] >= maxU - 0.5).reduce((best, p) => (p[1] < best[1] ? p : best))
            return <Dim px={px} a={[L / 2, apex[1] - 22]} b={[end[0], end[1] - 22]} />
          })()}
        </>
      )}
    </Paper>
  )
}

const ROOF_FILL: Record<CabinConfiguration['roof']['covering'], string> = {
  timber: '#c9955c',
  'shingles-red': '#8c3b32',
  'shingles-green': '#24513c',
  'steel-moro': '#4a352c',
}

/** Outer wall footprint with its diagonal (for squaring the base) and the opening positions along each wall. */
function Foundation({ config }: { config: CabinConfiguration }) {
  const W = config.dimensions.widthM * 100
  const D = config.dimensions.depthM * 100
  return (
    <Paper label={config.name} title={t('sheet.foundationTitle')} note={t('sheet.demoNote')} bounds={{ minX: -45, maxX: W + 45, minY: -45, maxY: D + 45 }}>
      {(px) => (
        <>
          {config.carport ? carportFrame(config).posts.map((post) =>
            <rect key={`${post.x}:${post.z}`} x={W / 2 + (post.x - post.size / 2) * 100} y={D / 2 + (post.z - post.size / 2) * 100}
              width={post.size * 100} height={post.size * 100} fill="none" stroke="#000" strokeWidth={px(1)} />
          ) : <rect x={0} y={0} width={W} height={D} fill="none" stroke="#000" strokeWidth={px(1)} />}
          <Dim px={px} a={[0, D]} b={[W, 0]} />
          <Dim px={px} a={[0, -24]} b={[W, -24]} />
          <Dim px={px} a={[W + 24, D]} b={[W + 24, 0]} />
          {config.openings.map((op) => {
            const L = wallLength(config, op.wall) * 100
            const { origin, rotationY } = wallFrame(op.wall, config.dimensions.widthM, config.dimensions.depthM)
            // Wall-local u (and distance outside the wall) to drawing coordinates.
            const at = (u: number, out: number): Pt => [
              (origin[0] * 100 + u * Math.cos(rotationY) + out * Math.sin(rotationY)) + W / 2,
              (origin[2] * 100 - u * Math.sin(rotationY) + out * Math.cos(rotationY)) + D / 2,
            ]
            const start = op.offsetM * 100
            const end = start + op.widthM * 100
            // The back and right walls already carry the overall dimensions: measure those inside.
            const out = op.wall === 'back' || op.wall === 'right' ? -18 : 18
            return (
              <g key={op.id}>
                <Dim px={px} a={at(0, out)} b={at(start, out)} />
                <Dim px={px} a={at(end, out)} b={at(L, out)} />
              </g>
            )
          })}
        </>
      )}
    </Paper>
  )
}
