import type { BuildingFloor, CabinConfiguration } from '@/domain/cabin/types'
import { offsetPolygon, polygonContains } from '@/domain/footprint/footprint'
import { cabinFootprint } from '@/domain/footprint/segments'
import { footprintHalf } from '@/domain/furniture/furniture'
import { wallBlockers } from './drawnWalls'
import { floorPlacements, levelsOf } from './levels'
import { stairGeometry, type Rect } from './stairs'

export const WALK_RADIUS_M = 0.25
export const EYE_HEIGHT_M = 1.65
/** How close (m) to a stair opening the walker must be to use it. */
export const STAIR_REACH_M = 0.8

export interface Walker { floorId: string; x: number; z: number }

const inside = (r: Rect, x: number, z: number, pad: number) => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad

/** Solid obstacles on a floor: interior walls (minus doorways), furniture, stair runs, and slab openings above. */
export function obstacles(config: CabinConfiguration, floor: BuildingFloor): Rect[] {
  const rects: Rect[] = []
  const t = floor.wallThicknessMm / 1000
  const { widthM: w, depthM: d } = floor.dimensions
  for (const p of floor.partitions ?? []) {
    const alongZ = p.axis === 'x'
    const lo = -(alongZ ? d : w) / 2 + t
    const hi = (alongZ ? d : w) / 2 - t
    const spans: [number, number][] = p.door
      ? [[lo, p.door.positionM - p.door.widthM / 2], [p.door.positionM + p.door.widthM / 2, hi]]
      : [[lo, hi]]
    for (const [a, b] of spans) {
      if (b <= a) continue
      rects.push(alongZ
        ? { x0: p.positionM - p.thicknessM / 2, x1: p.positionM + p.thicknessM / 2, z0: a, z1: b }
        : { x0: a, x1: b, z0: p.positionM - p.thicknessM / 2, z1: p.positionM + p.thicknessM / 2 })
    }
  }
  rects.push(...(floor.walls ?? []).flatMap(wallBlockers))
  for (const f of floor.furniture ?? []) {
    const [hx, hz] = footprintHalf(f)
    rects.push({ x0: f.xM - hx, x1: f.xM + hx, z0: f.zM - hz, z1: f.zM + hz })
  }
  for (const stair of levelsOf(config).stairs ?? []) {
    const g = stairGeometry(config, stair)
    if (g.errors.length) continue
    if (stair.fromFloorId === floor.id) rects.push(...g.boxes)
    // The slab hole above the stair: never walk off the edge.
    if (stair.toFloorId === floor.id) rects.push(g.opening)
  }
  return rects
}

export function isWalkable(config: CabinConfiguration, floorId: string, x: number, z: number, radius = WALK_RADIUS_M): boolean {
  const floor = levelsOf(config).floors.find((f) => f.id === floorId)
  if (!floor) return false
  const t = floor.wallThicknessMm / 1000
  if (Math.abs(x) > floor.dimensions.widthM / 2 - t - radius || Math.abs(z) > floor.dimensions.depthM / 2 - t - radius) return false
  const fp = cabinFootprint(floor)
  if (fp && !polygonContains(offsetPolygon(fp.polygon, -(t + radius)), x, z)) return false
  return !obstacles(config, floor).some((r) => inside(r, x, z, radius))
}

/** Moves with axis-separated sliding so walkers glide along walls instead of sticking. */
export function moveWalker(config: CabinConfiguration, walker: Walker, dx: number, dz: number): Walker {
  let { x, z } = walker
  if (isWalkable(config, walker.floorId, x + dx, z)) x += dx
  if (isWalkable(config, walker.floorId, x, z + dz)) z += dz
  return x === walker.x && z === walker.z ? walker : { ...walker, x, z }
}

/** A free spot on the floor, preferring the centre of the largest room. Null if the floor is fully blocked. */
export function spawnPoint(config: CabinConfiguration, floorId: string): Walker | null {
  const floor = levelsOf(config).floors.find((f) => f.id === floorId)
  if (!floor) return null
  const rooms = [...(floor.rooms ?? [])].sort((a, b) => (b.x1 - b.x0) * (b.z1 - b.z0) - (a.x1 - a.x0) * (a.z1 - a.z0))
  const seeds = [...rooms.map((r) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2] as const), [0, 0] as const]
  for (const [sx, sz] of seeds) {
    for (let ring = 0; ring <= 20; ring++) for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue
      const x = sx + i * 0.2, z = sz + j * 0.2
      if (isWalkable(config, floorId, x, z)) return { floorId, x, z }
    }
  }
  return null
}

export type StairDirection = 'up' | 'down'

/** The stair the walker can use from here, if they stand within reach of its opening. */
export function stairAvailable(config: CabinConfiguration, walker: Walker): { stairId: string; direction: StairDirection; toFloorId: string } | null {
  for (const stair of levelsOf(config).stairs ?? []) {
    const g = stairGeometry(config, stair)
    if (g.errors.length) continue
    if (stair.fromFloorId === walker.floorId && inside(g.opening, walker.x, walker.z, STAIR_REACH_M)) return { stairId: stair.id, direction: 'up', toFloorId: stair.toFloorId }
    if (stair.toFloorId === walker.floorId && inside(g.opening, walker.x, walker.z, STAIR_REACH_M)) return { stairId: stair.id, direction: 'down', toFloorId: stair.fromFloorId }
  }
  return null
}

/** Explicit floor transition: arrive on the target floor at the nearest free spot beside the stair opening. */
export function climbStair(config: CabinConfiguration, walker: Walker): Walker | null {
  const available = stairAvailable(config, walker)
  if (!available) return null
  const stair = levelsOf(config).stairs!.find((s) => s.id === available.stairId)!
  const o = stairGeometry(config, stair).opening
  const cx = (o.x0 + o.x1) / 2, cz = (o.z0 + o.z1) / 2
  const pad = WALK_RADIUS_M + 0.15
  const candidates = [
    [cx, o.z1 + pad], [cx, o.z0 - pad], [o.x1 + pad, cz], [o.x0 - pad, cz],
    [cx, o.z1 + pad * 3], [cx, o.z0 - pad * 3], [o.x1 + pad * 3, cz], [o.x0 - pad * 3, cz],
  ] as const
  // Prefer the side the walker came from, so the move feels continuous.
  const sorted = [...candidates].sort((a, b) => Math.hypot(a[0] - walker.x, a[1] - walker.z) - Math.hypot(b[0] - walker.x, b[1] - walker.z))
  for (const [x, z] of sorted) if (isWalkable(config, available.toFloorId, x, z)) return { floorId: available.toFloorId, x, z }
  return spawnPoint(config, available.toFloorId)
}

/** World-space eye height for the walker's floor. */
export function eyeY(config: CabinConfiguration, floorId: string): number {
  const placement = floorPlacements(config).find((p) => p.floor.id === floorId)
  return (placement?.elevationM ?? 0) + EYE_HEIGHT_M
}
