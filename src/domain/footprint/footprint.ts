import type { Rect } from '@/domain/building/stairs'

/**
 * Rectilinear (axis-aligned) polygon footprints.
 * Plan coordinates: metres from the floor centre, x → right, z → down (screen), like the rest of the plan code.
 * Polygons are normalised counter-clockwise *on screen* (interior on the left of travel), so for an edge with
 * direction d the outward normal is (-d.z, d.x) and the wall frame (along = d) matches `wallFrame`.
 */
export interface Pt { x: number; z: number }

export type FootprintShape = 'l' | 't' | 'u' | 'corner'
export type FootprintAt = 'ne' | 'nw' | 'se' | 'sw' | 'n' | 'e' | 's' | 'w'

/** Parametric non-rectangular footprint, always expressed inside the floor's bounding rectangle. */
export interface FootprintSpec {
  shape: FootprintShape
  /** L: the corner that is removed. T: the side whose two corners are removed. U: the side the courtyard opens to. */
  at: FootprintAt
  /** Extent of the removed part along the x axis (m). */
  notchXM: number
  /** Extent of the removed part along the z axis (m). */
  notchZM: number
}

export const FOOTPRINT_MIN_ARM_M = 1.2
export const FOOTPRINT_MIN_NOTCH_M = 0.8
const EPS = 1e-6
const round = (v: number) => Math.round(v * 1e6) / 1e6

const CORNERS: readonly FootprintAt[] = ['ne', 'nw', 'se', 'sw']
const SIDES: readonly FootprintAt[] = ['n', 'e', 's', 'w']
export const footprintOrientations = (shape: FootprintShape): readonly FootprintAt[] => (shape === 'corner' ? ['se'] : shape === 'l' ? CORNERS : SIDES)

/** Allowed notch range along each axis for a spec in a W × D box; null when the box is too small for the shape. */
export function notchLimits(shape: FootprintShape, at: FootprintAt, W: number, D: number): { x: [number, number]; z: [number, number] } | null {
  const lo = FOOTPRINT_MIN_NOTCH_M
  const arm = FOOTPRINT_MIN_ARM_M
  const alongX = at === 'n' || at === 's'
  let x: [number, number], z: [number, number]
  if (shape === 'l' || shape === 'corner') { x = [lo, W - arm]; z = [lo, D - arm] }
  else if (shape === 't') { x = alongX ? [lo, (W - arm) / 2] : [lo, W - arm]; z = alongX ? [lo, D - arm] : [lo, (D - arm) / 2] }
  else { x = alongX ? [arm, W - 2 * arm] : [lo, W - arm]; z = alongX ? [lo, D - arm] : [arm, D - 2 * arm] }
  return x[1] >= x[0] - EPS && z[1] >= z[0] - EPS ? { x, z } : null
}

export type FootprintError = 'size' | 'orientation'

export function footprintErrors(spec: FootprintSpec, W: number, D: number): FootprintError[] {
  if (!footprintOrientations(spec.shape).includes(spec.at)) return ['orientation']
  const limits = notchLimits(spec.shape, spec.at, W, D)
  if (!limits || ![spec.notchXM, spec.notchZM].every(Number.isFinite)) return ['size']
  const ok = spec.notchXM >= limits.x[0] - EPS && spec.notchXM <= limits.x[1] + EPS && spec.notchZM >= limits.z[0] - EPS && spec.notchZM <= limits.z[1] + EPS
  return ok ? [] : ['size']
}

/** Clamps the notch into the allowed range for the box; null if the box cannot hold the shape at all. */
export function fitFootprint(spec: FootprintSpec, W: number, D: number): FootprintSpec | null {
  const limits = notchLimits(spec.shape, spec.at, W, D)
  if (!limits) return null
  const clamp = (v: number, [a, b]: [number, number]) => round(Math.min(b, Math.max(a, Number.isFinite(v) ? v : a)))
  return { ...spec, notchXM: clamp(spec.notchXM, limits.x), notchZM: clamp(spec.notchZM, limits.z) }
}

/** The rectangles removed from the bounding box. Assumes a valid spec. */
export function footprintCutouts(spec: FootprintSpec, W: number, D: number): Rect[] {
  const hx = W / 2, hz = D / 2
  const { notchXM: nx, notchZM: nz } = spec
  const corner = (c: 'ne' | 'nw' | 'se' | 'sw'): Rect => ({
    x0: c.includes('e') ? hx - nx : -hx, x1: c.includes('e') ? hx : -hx + nx,
    z0: c.includes('n') ? -hz : hz - nz, z1: c.includes('n') ? -hz + nz : hz,
  })
  if (spec.shape === 'corner') return [] // a diagonal cut, not a rectangle: see cornerPolygon
  if (spec.shape === 'l') return [corner(spec.at as 'ne' | 'nw' | 'se' | 'sw')]
  if (spec.shape === 't') {
    const pair = { n: ['nw', 'ne'], s: ['sw', 'se'], e: ['ne', 'se'], w: ['nw', 'sw'] } as const
    return pair[spec.at as 'n' | 'e' | 's' | 'w'].map(corner)
  }
  switch (spec.at) {
    case 'n': return [{ x0: -nx / 2, x1: nx / 2, z0: -hz, z1: -hz + nz }]
    case 's': return [{ x0: -nx / 2, x1: nx / 2, z0: hz - nz, z1: hz }]
    case 'e': return [{ x0: hx - nx, x1: hx, z0: -nz / 2, z1: nz / 2 }]
    default: return [{ x0: -hx, x1: -hx + nx, z0: -nz / 2, z1: nz / 2 }]
  }
}

/** Signed area in plan coordinates (z down): negative for counter-clockwise on screen. */
const shoelace = (p: Pt[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]!; return s + (a.x * b.z - b.x * a.z) }, 0) / 2

export const polygonArea = (p: Pt[]) => Math.abs(shoelace(p))
export const polygonPerimeter = (p: Pt[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]!; return s + Math.hypot(b.x - a.x, b.z - a.z) }, 0)

/**
 * Boundary of the union of grid cells (the box minus the cutouts). Returns null if the result is not a single
 * simple polygon (disconnected pieces or holes).
 */
export function polygonFromCutouts(W: number, D: number, cutouts: Rect[]): Pt[] | null {
  const xs = [...new Set([-W / 2, W / 2, ...cutouts.flatMap((c) => [c.x0, c.x1])].map(round))].filter((v) => v >= -W / 2 - EPS && v <= W / 2 + EPS).sort((a, b) => a - b)
  const zs = [...new Set([-D / 2, D / 2, ...cutouts.flatMap((c) => [c.z0, c.z1])].map(round))].filter((v) => v >= -D / 2 - EPS && v <= D / 2 + EPS).sort((a, b) => a - b)
  const filled = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false
    const cx = (xs[i]! + xs[i + 1]!) / 2, cz = (zs[j]! + zs[j + 1]!) / 2
    return !cutouts.some((c) => cx > c.x0 && cx < c.x1 && cz > c.z0 && cz < c.z1)
  }
  // Directed boundary edges keeping the filled cell on the left of travel (counter-clockwise on screen).
  const next = new Map<string, Pt>()
  const key = (p: Pt) => `${p.x},${p.z}`
  let edges = 0
  const add = (a: Pt, b: Pt) => { if (next.has(key(a))) { next.set(`dup:${key(a)}`, b) } else next.set(key(a), b); edges++ }
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    if (!filled(i, j)) continue
    const x0 = xs[i]!, x1 = xs[i + 1]!, z0 = zs[j]!, z1 = zs[j + 1]!
    if (!filled(i, j + 1)) add({ x: x0, z: z1 }, { x: x1, z: z1 }) // south face: west → east
    if (!filled(i + 1, j)) add({ x: x1, z: z1 }, { x: x1, z: z0 }) // east face: south → north
    if (!filled(i, j - 1)) add({ x: x1, z: z0 }, { x: x0, z: z0 }) // north face: east → west
    if (!filled(i - 1, j)) add({ x: x0, z: z0 }, { x: x0, z: z1 }) // west face: north → south
  }
  if (edges === 0 || [...next.keys()].some((k) => k.startsWith('dup:'))) return null
  const start = [...next.keys()][0]!
  const loop: Pt[] = []
  let cur = start
  do {
    const [x, z] = cur.split(',').map(Number) as [number, number]
    loop.push({ x, z })
    const n = next.get(cur)
    if (!n) return null
    cur = key(n)
  } while (cur !== start && loop.length <= edges)
  if (loop.length !== edges) return null // more than one boundary loop (hole or disconnected)
  // Drop collinear vertices.
  const out = loop.filter((p, i) => {
    const a = loop[(i + loop.length - 1) % loop.length]!, b = loop[(i + 1) % loop.length]!
    return Math.abs((p.x - a.x) * (b.z - p.z) - (p.z - a.z) * (b.x - p.x)) > EPS
  })
  return out.length >= 4 ? out : null
}

export interface FootprintEdge {
  index: number
  start: Pt
  end: Pt
  lengthM: number
  /** Unit direction of travel (= the wall's local +x). */
  dir: Pt
  /** Unit outward normal (= the wall's local +z). */
  normal: Pt
  /** Whether the vertices at the start / end of this edge are convex (outside corners). */
  startConvex: boolean
  endConvex: boolean
}

export function polygonEdges(poly: Pt[]): FootprintEdge[] {
  const n = poly.length
  const dirs = poly.map((a, i) => { const b = poly[(i + 1) % n]!; const l = Math.hypot(b.x - a.x, b.z - a.z); return { x: (b.x - a.x) / l, z: (b.z - a.z) / l, l } })
  // Convex when the path turns left on screen (counter-clockwise, z down).
  const convexAt = (i: number) => { const a = dirs[(i + n - 1) % n]!, b = dirs[i]!; return a.x * b.z - a.z * b.x < 0 }
  return poly.map((start, i) => ({
    index: i, start, end: poly[(i + 1) % n]!, lengthM: dirs[i]!.l,
    dir: { x: dirs[i]!.x, z: dirs[i]!.z }, normal: { x: -dirs[i]!.z, z: dirs[i]!.x },
    startConvex: convexAt(i), endConvex: convexAt((i + 1) % n),
  }))
}

/** Square box with the front-right corner cut off diagonally (five sides). */
export function cornerPolygon(W: number, D: number, cutX: number, cutZ: number): Pt[] {
  const hx = W / 2, hz = D / 2
  return [{ x: -hx, z: hz }, { x: round(hx - cutX), z: hz }, { x: hx, z: round(hz - cutZ) }, { x: hx, z: -hz }, { x: -hx, z: -hz }]
}

/** Even-odd containment; points on the boundary count as inside. */
export function polygonContains(poly: Pt[], x: number, z: number): boolean {
  const n = poly.length
  let inside = false
  for (let i = 0; i < n; i++) {
    const a = poly[i]!, b = poly[(i + 1) % n]!
    const cross = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x)
    if (Math.abs(cross) < EPS && x >= Math.min(a.x, b.x) - EPS && x <= Math.max(a.x, b.x) + EPS && z >= Math.min(a.z, b.z) - EPS && z <= Math.max(a.z, b.z) + EPS) return true
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}

/** Whether an axis-aligned rectangle lies completely inside the polygon (boundary contact allowed). */
export function polygonContainsRect(poly: Pt[], r: Rect): boolean {
  const xs = [...new Set([r.x0, r.x1, ...poly.map((p) => p.x).filter((x) => x > r.x0 && x < r.x1)])].sort((a, b) => a - b)
  const zs = [...new Set([r.z0, r.z1, ...poly.map((p) => p.z).filter((z) => z > r.z0 && z < r.z1)])].sort((a, b) => a - b)
  for (let i = 0; i < xs.length; i++) for (let j = 0; j < zs.length; j++) {
    if (!polygonContains(poly, xs[i]!, zs[j]!)) return false
    if (i < xs.length - 1 && j < zs.length - 1 && !polygonContains(poly, (xs[i]! + xs[i + 1]!) / 2, (zs[j]! + zs[j + 1]!) / 2)) return false
  }
  return true
}

/** Decomposes the polygon into non-overlapping rectangles (horizontal strips merged vertically where they align). */
export function polygonRects(poly: Pt[]): Rect[] {
  const xs = [...new Set(poly.map((p) => round(p.x)))].sort((a, b) => a - b)
  const zs = [...new Set(poly.map((p) => round(p.z)))].sort((a, b) => a - b)
  const rects: Rect[] = []
  for (let j = 0; j < zs.length - 1; j++) {
    const cz = (zs[j]! + zs[j + 1]!) / 2
    let run: { x0: number } | null = null
    for (let i = 0; i < xs.length - 1; i++) {
      const inside = polygonContains(poly, (xs[i]! + xs[i + 1]!) / 2, cz)
      if (inside && !run) run = { x0: xs[i]! }
      if ((!inside || i === xs.length - 2) && run) {
        const x1 = inside ? xs[i + 1]! : xs[i]!
        rects.push({ x0: run.x0, x1, z0: zs[j]!, z1: zs[j + 1]! })
        run = null
      }
    }
  }
  // Merge vertically adjacent strips with identical x extents.
  const merged: Rect[] = []
  for (const r of rects) {
    const above = merged.find((m) => Math.abs(m.x0 - r.x0) < EPS && Math.abs(m.x1 - r.x1) < EPS && Math.abs(m.z1 - r.z0) < EPS)
    if (above) above.z1 = r.z1
    else merged.push({ ...r })
  }
  return merged
}

/** Area of the polygon grown outward by `o`, used for overhanging roofs. */
export const offsetArea = (poly: Pt[], o: number) => polygonArea(offsetPolygon(poly, o))

export interface Footprint {
  spec: FootprintSpec
  polygon: Pt[]
  edges: FootprintEdge[]
  rects: Rect[]
  areaM2: number
  perimeterM: number
}

/** Resolved geometry of a spec, or null when the spec is invalid for the box. */
export function resolveFootprint(spec: FootprintSpec | undefined, W: number, D: number): Footprint | null {
  if (!spec || footprintErrors(spec, W, D).length) return null
  const polygon = spec.shape === 'corner'
    ? cornerPolygon(W, D, spec.notchXM, spec.notchZM)
    : polygonFromCutouts(W, D, footprintCutouts(spec, W, D))
  if (!polygon) return null
  return { spec, polygon, edges: polygonEdges(polygon), rects: polygonRects(polygon), areaM2: polygonArea(polygon), perimeterM: polygonPerimeter(polygon) }
}

export const rectPolygon = (W: number, D: number): Pt[] => [
  { x: -W / 2, z: D / 2 }, { x: W / 2, z: D / 2 }, { x: W / 2, z: -D / 2 }, { x: -W / 2, z: -D / 2 },
]

/**
 * Mitred offset of a rectilinear polygon: positive grows it (roof overhang), negative shrinks it (inner wall face).
 * Valid while |d| is smaller than half the shortest edge.
 */
export function offsetPolygon(poly: Pt[], d: number): Pt[] {
  const edges = polygonEdges(poly)
  return poly.map((p, i) => {
    const prev = edges[(i + edges.length - 1) % edges.length]!, next = edges[i]!
    // Mitre length; equals 1 on right angles.
    const k = d / (1 + prev.normal.x * next.normal.x + prev.normal.z * next.normal.z)
    return { x: round(p.x + k * (prev.normal.x + next.normal.x)), z: round(p.z + k * (prev.normal.z + next.normal.z)) }
  })
}
