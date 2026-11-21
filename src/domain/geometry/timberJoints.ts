import type { CabinConfiguration, WallId } from '@/domain/cabin/types'
import { roofHeightAt, wallFrame, framePlan, wallLength, wallThicknessM, type Polygon } from './walls'

export const TIMBER_COURSE_HEIGHT_M = 0.1
// Slightly broader exposed ends, while keeping the projection proportional to wall thickness.
export const CORNER_PROJECTION_PER_THICKNESS = 1.1
const EAVE_STEP_FACTORS = [0.75, 0.5, 0.25] as const

/** Visual joinery defaults in metres; not manufacturer construction specifications. */
export function timberJointParameters(cfg: CabinConfiguration) {
  const plankThickness = wallThicknessM(cfg)
  return {
    plankHeight: TIMBER_COURSE_HEIGHT_M,
    plankThickness,
    cornerProjection: plankThickness * CORNER_PROJECTION_PER_THICKNESS,
    eaveSteps: EAVE_STEP_FACTORS.map((factor) => plankThickness * factor),
    endShoulder: Math.min(TIMBER_COURSE_HEIGHT_M * 0.12, plankThickness * CORNER_PROJECTION_PER_THICKNESS * 0.4),
    jointInset: plankThickness,
    notchDepth: TIMBER_COURSE_HEIGHT_M / 2,
    edgeBevelRadius: Math.min(plankThickness * 0.04, 0.002),
    jointClearance: 0,
  }
}

/** Top three courses get longer tips, measured from the local roofline at each corner. */
export function timberTailProjection(cfg: CabinConfiguration, course: number, cornerHeight: number): number {
  const { plankHeight, cornerProjection, eaveSteps } = timberJointParameters(cfg)
  const topCourse = Math.ceil((cornerHeight - 1e-6) / plankHeight) - 1
  const rowsFromTop = topCourse - course
  return rowsFromTop < 0 ? 0 : cornerProjection + (eaveSteps[rowsFromTop] ?? 0)
}

/** Both wall directions run through; each end follows its own corner roof height. */
export function timberCourseSpan(cfg: CabinConfiguration, wall: WallId, course: number): [number, number] {
  const { widthM, depthM } = cfg.dimensions
  const frame = wallFrame(wall, widthM, depthM)
  const length = wallLength(cfg, wall)
  const startHeight = roofHeightAt(cfg, ...framePlan(frame, 0))
  const endHeight = roofHeightAt(cfg, ...framePlan(frame, length))
  return [-timberTailProjection(cfg, course, startHeight), length + timberTailProjection(cfg, course, endHeight)]
}

/** Which vertical half of the corner square belongs to this wall course. */
export function timberLapRange(wall: WallId, course: number, height: number): [number, number] {
  const lower = (wall === 'front' || wall === 'back') === (course % 2 === 0)
  return lower ? [0, height / 2] : [height / 2, height]
}

/** Clip a convex polygon to a half-plane a*u + b*y >= c. Keeps opening and roof cuts intact. */
export function clipTimberPolygon(poly: Polygon, a: number, b: number, c: number): Polygon {
  const out: Polygon = []
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!
    const q = poly[(i + 1) % poly.length]!
    const dp = a * p[0] + b * p[1] - c
    const dq = a * q[0] + b * q[1] - c
    if (dp >= -1e-10) out.push(p)
    if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) {
      const k = dp / (dp - dq)
      out.push([p[0] + k * (q[0] - p[0]), p[1] + k * (q[1] - p[1])])
    }
  }
  return out
}
