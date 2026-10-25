import type { CabinConfiguration, WallId } from '@/domain/cabin/types'
import { resolveHoles, type ResolvedHole } from './openings'
import { columnPolygon, wallSpan, wallThicknessM, wallTopProfile, type Polygon, type WallFrameInfo } from './walls'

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
  return { wall, thicknessM: wallThicknessM(cfg), span, pieces, holes }
}
