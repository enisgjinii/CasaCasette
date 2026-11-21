import { clipTimberPolygon, timberCourseSpan, timberJointParameters, timberLapRange } from './timberJoints'
import type { CabinConfiguration, WallId } from '@/domain/cabin/types'
import { resolveHoles, type ResolvedHole } from './openings'
import { polygonArea, wallLength, columnPolygon, wallSpan, wallThicknessM, wallTopProfile, type Polygon, type WallFrameInfo } from './walls'

/** A wall run (see footprint/segments.ts): frame, built range, and which bounding-box wall its openings belong to. */
export interface WallSegment extends WallFrameInfo {
  wall: WallId | null
  /** Position of local u = 0 along the bounding-box wall's own u axis. */
  uOffset: number
  key: string
}

export interface WallPiece {
  polygon: Polygon
  kind: 'gap' | 'below' | 'above'
  /** Whether the vertical side faces must be emitted (false when buried against a neighbouring solid column). */
  emitLeft: boolean
  emitRight: boolean
}

export interface WallModel {
  wall: WallId
  thicknessM: number
  span: [number, number]
  pieces: WallPiece[]
  holes: ResolvedHole[]
  timber?: ReturnType<typeof timberJointParameters>
}

const MIN_COLUMN = 1e-4

/**
 * Splits a wall into convex solid pieces around its openings:
 * full-height columns between openings, plus a sill piece below and a header piece above each opening.
 */
export function buildWallModel(cfg: CabinConfiguration, wall: WallId, run?: WallSegment): WallModel {
  const profile = wallTopProfile(cfg, wall, true, run)
  const span = run?.span ?? wallSpan(cfg, wall)
  const holes = resolveHoles(cfg, run ? run.wall : wall, profile, run)

  type Column = { a: number; b: number; hole?: ResolvedHole }
  const columns: Column[] = []
  let cursor = span[0]
  for (const h of holes) {
    if (h.u0 - cursor > MIN_COLUMN) columns.push({ a: cursor, b: h.u0 })
    columns.push({ a: h.u0, b: h.u1, hole: h })
    cursor = h.u1
  }
  if (span[1] - cursor > MIN_COLUMN) columns.push({ a: cursor, b: span[1] })

  const pieces: WallPiece[] = []
  columns.forEach((col, i) => {
    const prevIsGap = i > 0 && !columns[i - 1]!.hole
    const nextIsGap = i < columns.length - 1 && !columns[i + 1]!.hole
    if (!col.hole) {
      pieces.push({ polygon: columnPolygon(profile, col.a, col.b, 0), kind: 'gap', emitLeft: true, emitRight: true })
      return
    }
    const { v0, v1 } = col.hole
    const flags = { emitLeft: !prevIsGap, emitRight: !nextIsGap }
    if (v0 > MIN_COLUMN) {
      pieces.push({ polygon: [[col.a, 0], [col.b, 0], [col.b, v0], [col.a, v0]], kind: 'below', ...flags })
    }
    pieces.push({ polygon: columnPolygon(profile, col.a, col.b, v1), kind: 'above', ...flags })
  })
  if (cfg.cornerJoint !== 'protruding' || run || cfg.footprint) {
    return { wall, thicknessM: wallThicknessM(cfg), span, pieces, holes }
  }
  const timber = timberJointParameters(cfg)
  const courses: WallPiece[] = []
  const top = Math.max(...profile.map((p) => p.y))
  for (let course = 0; course * timber.plankHeight < top - 1e-8; course++) {
    const y0 = course * timber.plankHeight
    const y1 = y0 + timber.plankHeight
    const [a, b] = timberCourseSpan(cfg, wall, course)
    const L = wallLength(cfg, wall)
    for (const piece of pieces) {
      // Extend only the outside boundary columns. Openings retain their original cuts.
      let poly: Polygon = piece.polygon.map(([u, y]) => [
        Math.abs(u - span[0]) < 1e-8 ? a : Math.abs(u - span[1]) < 1e-8 ? b : u, y,
      ])
      for (const [x, y, c] of [[0, 1, y0], [0, -1, -y1], [1, 0, a], [-1, 0, -b]]) {
        poly = clipTimberPolygon(poly, x!, y!, c!)
      }
      // Chamfer only the exposed through ends, leaving the mating corner volume filled.
      const r = timber.endShoulder
      if (a < 0) {
        poly = clipTimberPolygon(clipTimberPolygon(poly, 1, 1, a + y0 + r), 1, -1, a - y1 + r)
      }
      if (b > L) {
        poly = clipTimberPolygon(clipTimberPolygon(poly, -1, 1, -b + y0 + r), -1, -1, -b - y1 + r)
      }
      // Split the full timber only at the two intersection squares. Both tails remain
      // full height; complementary half-height rebates remove the actual overlap volume.
      const t = timber.plankThickness
      const [lap0, lap1] = timberLapRange(wall, course, timber.plankHeight)
      for (const [lo, hi, lap] of [[a, 0, false], [0, t, true], [t, L - t, false],
        [L - t, L, true], [L, b, false]] as const) {
        if (hi <= lo) continue
        let section = clipTimberPolygon(clipTimberPolygon(poly, 1, 0, lo), -1, 0, -hi)
        if (lap) section = clipTimberPolygon(clipTimberPolygon(section, 0, 1, y0 + lap0), 0, -1, -(y0 + lap1))
        if (section.length >= 3 && polygonArea(section) > 1e-10) courses.push({ ...piece, polygon: section, emitLeft: true, emitRight: true })
      }
    }
  }
  return { wall, thicknessM: wallThicknessM(cfg), span, pieces: courses, holes, timber }
}
