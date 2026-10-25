import type { CabinConfiguration, Staircase } from '@/domain/cabin/types'
import { floorPlacements } from './levels'

export interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface StairBox extends Rect { y0: number; y1: number; landing?: boolean }
export interface StairGeometry {
  riseM: number
  riserM: number
  boxes: StairBox[]
  opening: Rect
  fromElevationM: number
  errors: ('connection' | 'bounds' | 'collision')[]
  warnings: ('proportions' | 'engineering')[]
}

export const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-6 && b.x0 < a.x1 - 1e-6 && a.z0 < b.z1 - 1e-6 && b.z0 < a.z1 - 1e-6

function rotateRect(r: Rect, s: Staircase): Rect {
  const angle = s.rotation * Math.PI / 180
  const cos = Math.round(Math.cos(angle)), sin = Math.round(Math.sin(angle))
  const points = [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]].map(([x, z]) => [s.xM + x! * cos - z! * sin, s.zM + x! * sin + z! * cos])
  return { x0: Math.min(...points.map((p) => p[0]!)), x1: Math.max(...points.map((p) => p[0]!)), z0: Math.min(...points.map((p) => p[1]!)), z1: Math.max(...points.map((p) => p[1]!)) }
}

/** Pure parametric geometry shared by slab cutting, 2D, 3D and validation. */
export function stairGeometry(config: CabinConfiguration, stair: Staircase): StairGeometry {
  const placements = floorPlacements(config)
  const fromIndex = placements.findIndex((p) => p.floor.id === stair.fromFloorId)
  const from = placements[fromIndex]
  const to = placements[fromIndex + 1]
  const connected = !!from && !!to && to.floor.id === stair.toFloorId
  const riseM = connected ? to.elevationM - from.elevationM : 0
  const riserM = riseM / stair.steps
  const boxes: StairBox[] = []
  const w = stair.widthM, t = stair.treadM
  const n = stair.type === 'straight' ? stair.steps : Math.floor(stair.steps / 2)
  const landing = Math.max(stair.landingM, w)
  for (let i = 0; i < n; i++) boxes.push({ x0: 0, x1: w, z0: i * t, z1: (i + 1) * t, y0: 0, y1: (i + 1) * riserM })
  if (stair.type === 'l') {
    boxes.push({ x0: 0, x1: landing, z0: n * t, z1: n * t + landing, y0: 0, y1: n * riserM, landing: true })
    for (let i = 0; i < stair.steps - n; i++) boxes.push({ x0: landing + i * t, x1: landing + (i + 1) * t, z0: n * t + landing - w, z1: n * t + landing, y0: 0, y1: (n + i + 1) * riserM })
  } else if (stair.type === 'u') {
    boxes.push({ x0: 0, x1: 2 * w + 0.1, z0: n * t, z1: n * t + landing, y0: 0, y1: n * riserM, landing: true })
    for (let i = 0; i < stair.steps - n; i++) boxes.push({ x0: w + 0.1, x1: 2 * w + 0.1, z0: (n - i - 1) * t, z1: (n - i) * t, y0: 0, y1: (n + i + 1) * riserM })
  }
  const world = boxes.map((b) => ({ ...b, ...rotateRect(b, stair) }))
  // Conservative rectangular stairwell includes both flights/landing and a small clearance.
  const opening = { x0: Math.min(...world.map((b) => b.x0)) - 0.05, x1: Math.max(...world.map((b) => b.x1)) + 0.05,
    z0: Math.min(...world.map((b) => b.z0)) - 0.05, z1: Math.max(...world.map((b) => b.z1)) + 0.05 }
  const errors: StairGeometry['errors'] = connected ? [] : ['connection']
  if (connected) for (const level of [from, to]) {
    const { widthM, depthM } = level.floor.dimensions
    const margin = level.floor.wallThicknessMm / 1000 + 0.05
    if (opening.x0 < -widthM / 2 + margin || opening.x1 > widthM / 2 - margin || opening.z0 < -depthM / 2 + margin || opening.z1 > depthM / 2 - margin) errors.push('bounds')
    for (const p of level.floor.partitions ?? []) {
      const wall: Rect = p.axis === 'x'
        ? { x0: p.positionM - p.thicknessM / 2, x1: p.positionM + p.thicknessM / 2, z0: -depthM / 2, z1: depthM / 2 }
        : { z0: p.positionM - p.thicknessM / 2, z1: p.positionM + p.thicknessM / 2, x0: -widthM / 2, x1: widthM / 2 }
      if (overlaps(opening, wall)) errors.push('collision')
    }
  }
  if (config.building?.stairs?.length) {
    const withoutStairs = { ...config, building: { ...config.building, stairs: [] } }
    for (const other of config.building.stairs) {
      if (other.id === stair.id) continue
      if (other.toFloorId === stair.fromFloorId || other.fromFloorId === stair.toFloorId || other.fromFloorId === stair.fromFloorId) {
        if (overlaps(opening, stairGeometry(withoutStairs, other).opening)) errors.push('collision')
      }
    }
  }
  return { riseM, riserM, boxes: world, opening, fromElevationM: from?.elevationM ?? 0, errors: [...new Set(errors)],
    warnings: riserM < 0.14 || riserM > 0.22 || 2 * riserM + t < 0.55 || 2 * riserM + t > 0.7 ? ['proportions', 'engineering'] : ['engineering'] }
}

/** Exact rectangle subtraction; slabs contain no triangles across an accepted stair opening. */
export function cutSlab(rect: Rect, holes: Rect[]): Rect[] {
  let pieces = [rect]
  for (const hole of holes) pieces = pieces.flatMap((p) => {
    if (!overlaps(p, hole)) return [p]
    const x0 = Math.max(p.x0, hole.x0), x1 = Math.min(p.x1, hole.x1)
    const z0 = Math.max(p.z0, hole.z0), z1 = Math.min(p.z1, hole.z1)
    return [
      { x0: p.x0, x1: x0, z0: p.z0, z1: p.z1 }, { x0: x1, x1: p.x1, z0: p.z0, z1: p.z1 },
      { x0, x1, z0: p.z0, z1: z0 }, { x0, x1, z0: z1, z1: p.z1 },
    ].filter((r) => r.x1 - r.x0 > 1e-6 && r.z1 - r.z0 > 1e-6)
  })
  return pieces
}

export const rectArea = (r: Rect) => (r.x1 - r.x0) * (r.z1 - r.z0)

/** Usable room decking excludes accepted incoming stairwells, including overlapping cutouts only once. */
export function roomDeckArea(config: CabinConfiguration, floorId: string, room: Rect): number {
  const holes = (config.building?.stairs ?? []).filter((s) => s.toFloorId === floorId).map((s) => stairGeometry(config, s)).filter((g) => !g.errors.length).map((g) => g.opening)
  return cutSlab(room, holes).reduce((sum, r) => sum + rectArea(r), 0)
}

export function roomLabelPoint(config: CabinConfiguration, floorId: string, room: Rect): [number, number] {
  const holes = (config.building?.stairs ?? []).filter((s) => s.toFloorId === floorId).map((s) => stairGeometry(config, s)).filter((g) => !g.errors.length).map((g) => g.opening)
  const pieces = cutSlab(room, holes)
  const largest = pieces.reduce<Rect | null>((best, p) => !best || rectArea(p) > rectArea(best) ? p : best, null) ?? room
  return [(largest.x0 + largest.x1) / 2, (largest.z0 + largest.z1) / 2]
}
