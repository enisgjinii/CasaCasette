import type { CabinConfiguration, WallId } from '@/domain/cabin/types'
import { wallsOf } from '@/domain/footprint/segments'
import { wallFrame, wallLength, wallToPlan } from './walls'

/**
 * Plan-view helpers. The plan uses metres with the origin at the cabin's outer top-left (back-left) corner,
 * x → right (width), y → down (depth); the front wall is at the bottom.
 */
export function planPoint(cfg: CabinConfiguration, wall: WallId, u: number, dOut = 0): [number, number] {
  const [x, z] = wallToPlan(cfg, wall, u, dOut)
  return [x + cfg.dimensions.widthM / 2, z + cfg.dimensions.depthM / 2]
}

/** Distance along a wall (u) of the plan point (x, y), and the distance from that point to the wall line. */
export function projectOnWall(cfg: CabinConfiguration, wall: WallId, x: number, y: number): { u: number; distance: number } {
  const { widthM: W, depthM: D } = cfg.dimensions
  const L = wallLength(cfg, wall)
  let u: number
  let across: number
  switch (wall) {
    case 'corner': {
      const local = planToWallLocal(cfg, wall, x, y)
      u = local.u
      across = local.dOut
      break
    }
    case 'front':
      u = x
      across = y - D
      break
    case 'back':
      u = W - x
      across = y
      break
    case 'left':
      u = y
      across = x
      break
    case 'right':
      u = D - y
      across = x - W
      break
  }
  const overshoot = u < 0 ? -u : u > L ? u - L : 0
  return { u, distance: Math.hypot(across, overshoot) }
}

/** The wall closest to a plan point, with the position along it. */
export function nearestWall(cfg: CabinConfiguration, x: number, y: number): { wall: WallId; u: number; distance: number } {
  let best: { wall: WallId; u: number; distance: number } = { wall: 'front', u: 0, distance: Infinity }
  for (const wall of wallsOf(cfg)) {
    const p = projectOnWall(cfg, wall, x, y)
    if (p.distance < best.distance) best = { wall, ...p }
  }
  return best
}

/**
 * Inverse of wallToPlan for a plan point (top-left origin, metres): position along the wall and
 * signed distance along its outward normal. `dOut` is 0 on the wall's outer face.
 */
export function planToWallLocal(cfg: CabinConfiguration, wall: WallId, x: number, y: number): { u: number; dOut: number } {
  const { widthM: W, depthM: D } = cfg.dimensions
  const { origin, rotationY: th } = wallFrame(wall, W, D, cfg.footprint)
  const wx = x - W / 2
  const wz = y - D / 2
  const dx = wx - origin[0]
  const dz = wz - origin[2]
  const cos = Math.cos(th)
  const sin = Math.sin(th)
  return { u: dx * cos - dz * sin, dOut: dx * sin + dz * cos }
}
