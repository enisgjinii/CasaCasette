import type { CabinConfiguration, WallId } from '@/domain/cabin/types'

export type Vec3 = [number, number, number]
/** Point in wall-local 2D space: u along the wall (m), v up (m). */
export type Point2 = [number, number]
export type Polygon = Point2[]

const DEG = Math.PI / 180

export function wallLength(cfg: CabinConfiguration, wall: WallId): number {
  if (wall === 'corner') return cfg.footprint?.shape === 'corner' ? Math.hypot(cfg.footprint.notchXM, cfg.footprint.notchZM) : 0
  return wall === 'front' || wall === 'back' ? cfg.dimensions.widthM : cfg.dimensions.depthM
}

export const wallThicknessM = (cfg: CabinConfiguration): number => cfg.wallThicknessMm / 1000

/**
 * Local frame of a wall. Local +x runs along the wall (to the right when looking at it from
 * outside), local +z is the outward normal, local y is up. The origin is the bottom-left outer corner.
 */
export function wallFrame(wall: WallId, widthM: number, depthM: number, cut?: { notchXM: number; notchZM: number }): { origin: Vec3; rotationY: number } {
  switch (wall) {
    case 'corner': {
      const { notchXM: x = 0, notchZM: z = 0 } = cut ?? {}
      return { origin: [widthM / 2 - x, 0, depthM / 2], rotationY: Math.atan2(z, x) }
    }
    case 'front':
      return { origin: [-widthM / 2, 0, depthM / 2], rotationY: 0 }
    case 'back':
      return { origin: [widthM / 2, 0, -depthM / 2], rotationY: Math.PI }
    case 'left':
      return { origin: [-widthM / 2, 0, -depthM / 2], rotationY: -Math.PI / 2 }
    case 'right':
      return { origin: [widthM / 2, 0, depthM / 2], rotationY: Math.PI / 2 }
  }
}

/** Frame, length and built range of one wall run: a bounding-box wall, or an edge of a non-rectangular footprint. */
export interface WallFrameInfo {
  origin: Vec3
  rotationY: number
  length: number
  span: [number, number]
}

/** Maps a wall-local point (u along, dOut along the outward normal) of any wall run to plan coordinates [x, z]. */
export function framePlan(f: Pick<WallFrameInfo, 'origin' | 'rotationY'>, u: number, dOut = 0): [number, number] {
  const th = f.rotationY
  return [f.origin[0] + u * Math.cos(th) + dOut * Math.sin(th), f.origin[2] - u * Math.sin(th) + dOut * Math.cos(th)]
}

/** Maps a wall-local point (u along, dOut along the outward normal) to plan coordinates [x, z]. */
export function wallToPlan(cfg: CabinConfiguration, wall: WallId, u: number, dOut = 0): [number, number] {
  return framePlan(wallFrame(wall, cfg.dimensions.widthM, cfg.dimensions.depthM, cfg.footprint), u, dOut)
}

/** Range of u actually built for a wall: side walls fit between the front and back walls. */
export function wallSpan(cfg: CabinConfiguration, wall: WallId): [number, number] {
  const L = wallLength(cfg, wall)
  const t = wallThicknessM(cfg)
  return wall === 'left' || wall === 'right' ? [t, L - t] : [0, L]
}

/** Underside height of the roof plane(s) above the floor at plan position (x, z). */
export function roofHeightAt(cfg: CabinConfiguration, x: number, z: number): number {
  const { widthM: W, depthM: D, wallHeightM: H } = cfg.dimensions
  // A corner cabin carries a pyramid roof on level walls.
  if (cfg.flatCeiling || cfg.footprint?.shape === 'corner') return H
  const tan = Math.tan(cfg.roof.pitchDeg * DEG)
  if (cfg.roof.type === 'gable') return H + (W / 2 - Math.abs(x)) * tan
  switch (cfg.roof.highSide) {
    case 'right':
      return H + (x + W / 2) * tan
    case 'left':
      return H + (W / 2 - x) * tan
    case 'front':
      return H + (z + D / 2) * tan
    case 'back':
      return H + (D / 2 - z) * tan
  }
}

export interface ProfilePoint {
  u: number
  y: number
}

/**
 * Top edge of a wall as a piecewise-linear function of u (sorted by u).
 * `embed = true` raises the top so it reaches into the roof slab across the full wall thickness.
 */
export function wallTopProfile(cfg: CabinConfiguration, wall: WallId, embed: boolean, run?: WallFrameInfo): ProfilePoint[] {
  const frame = run ?? { ...wallFrame(wall, cfg.dimensions.widthM, cfg.dimensions.depthM, cfg.footprint), length: wallLength(cfg, wall), span: wallSpan(cfg, wall) }
  const [u0, u1] = embed ? frame.span : [0, frame.length]
  const t = wallThicknessM(cfg)
  const us = [u0, u1]
  if (!run && cfg.roof.type === 'gable' && (wall === 'front' || wall === 'back')) us.push(frame.length / 2)
  us.sort((a, b) => a - b)
  return us.map((u) => {
    const [xo, zo] = framePlan(frame, u, 0)
    let y = roofHeightAt(cfg, xo, zo)
    if (embed) {
      const [xi, zi] = framePlan(frame, u, -t)
      y = Math.max(y, roofHeightAt(cfg, xi, zi))
    }
    return { u, y }
  })
}

export function profileAt(profile: ProfilePoint[], u: number): number {
  const first = profile[0]
  const last = profile[profile.length - 1]
  if (!first || !last) return 0
  if (u <= first.u) return first.y
  if (u >= last.u) return last.y
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1]!
    const b = profile[i]!
    if (u <= b.u) {
      const k = b.u === a.u ? 0 : (u - a.u) / (b.u - a.u)
      return a.y + (b.y - a.y) * k
    }
  }
  return last.y
}

/** Lowest top-edge height over [a, b] (linear pieces → minimum is at the ends of the interval). */
export function minTopOver(profile: ProfilePoint[], a: number, b: number): number {
  return Math.min(profileAt(profile, a), profileAt(profile, b))
}

/** Convex polygon of a wall column between a and b, from height v0 up to the top profile. */
export function columnPolygon(profile: ProfilePoint[], a: number, b: number, v0: number): Polygon {
  const pts: Polygon = [
    [a, v0],
    [b, v0],
    [b, profileAt(profile, b)],
  ]
  for (let i = profile.length - 1; i >= 0; i--) {
    const p = profile[i]!
    if (p.u > a + 1e-9 && p.u < b - 1e-9) pts.push([p.u, p.y])
  }
  pts.push([a, profileAt(profile, a)])
  return pts
}

export function polygonArea(poly: Polygon): number {
  let s = 0
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i]!
    const [x2, y2] = poly[(i + 1) % poly.length]!
    s += x1 * y2 - x2 * y1
  }
  return Math.abs(s) / 2
}

/** Area under a profile between a and b. */
export function profileArea(profile: ProfilePoint[], a: number, b: number): number {
  return polygonArea(columnPolygon(profile, a, b, 0))
}
