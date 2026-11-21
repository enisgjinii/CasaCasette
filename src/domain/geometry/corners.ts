import { TIMBER_COURSE_HEIGHT_M, timberJointParameters, timberTailProjection } from './timberJoints'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { roofHeightAt, wallThicknessM } from './walls'

/**
 * Protruding log-end corners, shared by the 3D scene and the 2D plan.
 *
 * Model (all values are DEMO defaults until the manufacturer supplies its joint drawings):
 *  - Walls keep their nominal outer faces: the cabin is still `widthM × depthM`, so quantities, pricing,
 *    opening placement and dragging are identical for both joint types.
 *  - Log tails follow one wall texture course and project in both directions.
 *  - Even courses put the front/back lap below the side-wall lap.
 *  - Odd courses reverse the lap ownership; tails remain visible in both directions.
 *  - Projection follows wall thickness, with longer stepped tails on the top three courses.
 *
 * The projections are additions around the existing walls; they never overlap wall solids, only touch them.
 */
export const COURSE_HEIGHT_M = TIMBER_COURSE_HEIGHT_M

export type CornerId = 'back-left' | 'back-right' | 'front-left' | 'front-right'
export const CORNER_IDS: CornerId[] = ['back-left', 'back-right', 'front-left', 'front-right']

/** Plan axis along which a log end sticks out: `x` = front/back log (even course), `z` = side log (odd course). */
export type ProjectionAxis = 'x' | 'z'

/** A log end as an axis-aligned box in cabin-centred plan coordinates (x right, z towards the front), metres. */
export interface LogEnd {
  corner: CornerId
  course: number
  axis: ProjectionAxis
  x0: number
  x1: number
  z0: number
  z1: number
  y0: number
  y1: number
}

/** Projection distance in metres; 0 for flush corners. */
export function cornerProjectionM(cfg: CabinConfiguration): number {
  if (cfg.cornerJoint !== 'protruding' || cfg.footprint) return 0
  const { cornerProjection, eaveSteps } = timberJointParameters(cfg)
  return cornerProjection + (eaveSteps[0] ?? 0)
}

const signs = (corner: CornerId): { sx: -1 | 1; sz: -1 | 1 } => ({
  sx: corner.endsWith('left') ? -1 : 1,
  sz: corner.startsWith('back') ? -1 : 1,
})

const span = (a: number, b: number): [number, number] => (a < b ? [a, b] : [b, a])

/** Every projecting log end of the cabin (empty for flush corners). */
export function cornerLogEnds(cfg: CabinConfiguration): LogEnd[] {
  if (cfg.cornerJoint !== 'protruding' || cfg.footprint) return []
  const { widthM: W, depthM: D } = cfg.dimensions
  const t = wallThicknessM(cfg)
  const out: LogEnd[] = []
  for (const corner of CORNER_IDS) {
    const { sx, sz } = signs(corner)
    const top = roofHeightAt(cfg, sx * (W / 2), sz * (D / 2))
    for (let course = 0; course * COURSE_HEIGHT_M < top - 1e-6; course++) {
      const y0 = course * COURSE_HEIGHT_M
      const y1 = Math.min(y0 + COURSE_HEIGHT_M, top)
      const P = timberTailProjection(cfg, course, top)
      for (const axis of ['x', 'z'] as const) {
        const [x0, x1] = axis === 'x' ? span(sx * (W / 2), sx * (W / 2 + P)) : span(sx * (W / 2 - t), sx * (W / 2))
        const [z0, z1] = axis === 'x' ? span(sz * (D / 2 - t), sz * (D / 2)) : span(sz * (D / 2), sz * (D / 2 + P))
        out.push({ corner, course, axis, x0, x1, z0, z1, y0, y1 })
      }
    }
  }
  return out
}

/** Footprint of one projection as seen from above, with the highest course that has it (drawn last). */
export interface CornerPlanRect {
  corner: CornerId
  axis: ProjectionAxis
  x0: number
  x1: number
  z0: number
  z1: number
  topCourse: number
}

/** The distinct plan rectangles of the log ends: two per corner (one per axis), forming the cross-shaped silhouette. */
export function cornerPlanRects(ends: LogEnd[]): CornerPlanRect[] {
  const map = new Map<string, CornerPlanRect>()
  for (const e of ends) {
    const key = `${e.corner}:${e.axis}`
    const prev = map.get(key)
    if (!prev) map.set(key, { corner: e.corner, axis: e.axis, x0: e.x0, x1: e.x1, z0: e.z0, z1: e.z1, topCourse: e.course })
    else {
      prev.x0 = Math.min(prev.x0, e.x0)
      prev.x1 = Math.max(prev.x1, e.x1)
      prev.z0 = Math.min(prev.z0, e.z0)
      prev.z1 = Math.max(prev.z1, e.z1)
      prev.topCourse = Math.max(prev.topCourse, e.course)
    }
  }
  return [...map.values()].sort((a, b) => a.topCourse - b.topCourse)
}

/** Outer footprint including projecting log ends, cabin-centred metres. */
export function exteriorFootprint(cfg: CabinConfiguration): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const P = cornerProjectionM(cfg)
  const { widthM: W, depthM: D } = cfg.dimensions
  return { minX: -W / 2 - P, maxX: W / 2 + P, minZ: -D / 2 - P, maxZ: D / 2 + P }
}
