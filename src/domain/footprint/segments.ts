import type { CabinConfiguration, WallId } from '@/domain/cabin/types'
import { WALL_IDS } from '@/domain/cabin/types'
import type { WallSegment } from '@/domain/geometry/wallModel'
import { wallFrame, wallLength, wallSpan, wallThicknessM } from '@/domain/geometry/walls'
import { cutSlab, type Rect } from '@/domain/building/stairs'
import { polygonContains, rectPolygon, resolveFootprint, type Footprint, type Pt } from './footprint'

/** Resolved non-rectangular footprint of a (floor) configuration, or null for a rectangle or an invalid spec. */
export const cabinFootprint = (cfg: Pick<CabinConfiguration, 'footprint' | 'dimensions'>): Footprint | null =>
  resolveFootprint(cfg.footprint, cfg.dimensions.widthM, cfg.dimensions.depthM)

/** The floor outline as a polygon (a rectangle when there is no footprint). */
export const floorPolygon = (cfg: Pick<CabinConfiguration, 'footprint' | 'dimensions'>): Pt[] =>
  cabinFootprint(cfg)?.polygon ?? rectPolygon(cfg.dimensions.widthM, cfg.dimensions.depthM)

const BOX_WALL_OF_NORMAL: Record<string, WallId> = { '0,1': 'front', '0,-1': 'back', '1,0': 'right', '-1,0': 'left' }

/**
 * Wall runs of a floor. Rectangles keep the four classic walls; footprints get one run per polygon edge, with
 * corner overlaps resolved so wall bodies neither overlap at outside corners nor leave a gap at inside corners.
 */
export function wallSegments(cfg: CabinConfiguration): WallSegment[] {
  const { widthM: W, depthM: D } = cfg.dimensions
  const footprint = cabinFootprint(cfg)
  if (!footprint) {
    return WALL_IDS.map((wall) => ({ ...wallFrame(wall, W, D), wall, length: wallLength(cfg, wall), span: wallSpan(cfg, wall), uOffset: 0, key: wall }))
  }
  const t = wallThicknessM(cfg)
  return footprint.edges.map((e) => {
    const rotationY = Math.atan2(e.normal.x, e.normal.z)
    const origin: [number, number, number] = [e.start.x, 0, e.start.z]
    const boxWall = BOX_WALL_OF_NORMAL[`${Math.round(e.normal.x)},${Math.round(e.normal.z)}`]
    const onBox = boxWall && (
      (boxWall === 'front' && Math.abs(e.start.z - D / 2) < 1e-6) || (boxWall === 'back' && Math.abs(e.start.z + D / 2) < 1e-6) ||
      (boxWall === 'right' && Math.abs(e.start.x - W / 2) < 1e-6) || (boxWall === 'left' && Math.abs(e.start.x + W / 2) < 1e-6))
    const wall = onBox ? boxWall : null
    // u of this edge's start along its bounding-box wall (same direction by construction).
    const box = wall ? wallFrame(wall, W, D) : null
    const uOffset = box ? (e.start.x - box.origin[0]) * Math.cos(box.rotationY) - (e.start.z - box.origin[2]) * Math.sin(box.rotationY) : 0
    return {
      origin, rotationY, wall, uOffset, key: `edge:${e.index}`,
      length: e.lengthM,
      span: [e.startConvex ? t : 0, e.endConvex ? e.lengthM : e.lengthM + t] as [number, number],
    }
  })
}

/** Whether a plan point lies inside the floor outline. */
export const insideFloor = (cfg: Pick<CabinConfiguration, 'footprint' | 'dimensions'>, x: number, z: number) => polygonContains(floorPolygon(cfg), x, z)

/** Rectangles of the floor slab: the footprint's rectangles (or the bounding box) with stair openings cut out. */
export function slabRects(cfg: Pick<CabinConfiguration, 'footprint' | 'dimensions'>, holes: Rect[]): Rect[] {
  const { widthM: W, depthM: D } = cfg.dimensions
  const rects = cabinFootprint(cfg)?.rects ?? [{ x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2 }]
  return rects.flatMap((r) => cutSlab(r, holes))
}
