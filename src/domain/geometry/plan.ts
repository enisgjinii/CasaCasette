import type { CabinConfiguration, WallId } from '@/domain/cabin/types'
import { WALL_IDS } from '@/domain/cabin/types'
import { wallLength, wallToPlan } from './walls'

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
  for (const wall of WALL_IDS) {
    const p = projectOnWall(cfg, wall, x, y)
    if (p.distance < best.distance) best = { wall, ...p }
  }
  return best
}
