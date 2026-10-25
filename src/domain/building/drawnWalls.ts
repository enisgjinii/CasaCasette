import { offsetPolygon, polygonContainsRect, resolveFootprint, type FootprintSpec } from '@/domain/footprint/footprint'
import { newId } from '@/lib/id'
import type { BuildingFloor, DrawnWall, WallOpening } from '@/domain/cabin/types'
import { footprintHalf } from '@/domain/furniture/furniture'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { levelsOf } from './levels'
import { overlaps, stairGeometry, type Rect } from './stairs'

export const WALL_GRID_M = 0.1
export const WALL_SNAP_M = 0.25
export const WALL_MIN_LENGTH_M = 0.4
export const WALL_MAX_COUNT = 40
export const DEFAULT_WALL_THICKNESS_M = 0.1

type FloorShape = Pick<BuildingFloor, 'dimensions' | 'wallThicknessMm' | 'partitions' | 'furniture'> & { walls?: DrawnWall[]; footprint?: FootprintSpec }

export interface Point { x: number; z: number }
export type WallError = 'length' | 'diagonal' | 'bounds' | 'overlap' | 'stair' | 'thickness' | 'opening'
export type SnapKind = 'endpoint' | 'alignment' | 'boundary' | 'grid'
export interface Snap extends Point {
  kind: SnapKind
  /** Guide lines to draw: coordinates the point is aligned with. */
  guideX?: number
  guideZ?: number
}

const round = (v: number) => Math.round(v * 1000) / 1000
const interiorHalf = (f: FloorShape): [number, number] => {
  const t = f.wallThicknessMm / 1000
  return [f.dimensions.widthM / 2 - t, f.dimensions.depthM / 2 - t]
}

export const wallLength = (w: Pick<DrawnWall, 'x0' | 'z0' | 'x1' | 'z1'>) => Math.hypot(w.x1 - w.x0, w.z1 - w.z0)

/** Solid footprint of a wall; ends are extended by half a thickness so joined corners close cleanly. */
export function wallRect(w: Pick<DrawnWall, 'x0' | 'z0' | 'x1' | 'z1' | 'thicknessM'>): Rect {
  const h = w.thicknessM / 2
  return {
    x0: Math.min(w.x0, w.x1) - h, x1: Math.max(w.x0, w.x1) + h,
    z0: Math.min(w.z0, w.z1) - h, z1: Math.max(w.z0, w.z1) + h,
  }
}

export const WALL_OPENING_LIMITS = { minWidthM: 0.5, maxWidthM: 2.4, minHeightM: 0.4, maxMargin: 0.1, maxPerWall: 6 } as const
export const WALL_OPENING_DEFAULTS = {
  door: { widthM: 0.85, heightM: 2.05, sillM: 0 },
  window: { widthM: 1.0, heightM: 1.1, sillM: 0.9 },
} as const

export const wallHorizontal = (w: Pick<DrawnWall, 'z0' | 'z1'>) => Math.abs(w.z1 - w.z0) < 1e-6
/** Along-wall origin: the left (horizontal) or top (vertical) end of the centre line. */
export const wallOrigin = (w: Pick<DrawnWall, 'x0' | 'z0' | 'x1' | 'z1'>): Point => ({ x: Math.min(w.x0, w.x1), z: Math.min(w.z0, w.z1) })

/** Valid openings: inside the wall with a margin, sensible sizes, below the ceiling, not overlapping each other. */
export function openingsValid(w: DrawnWall, wallHeightM: number): boolean {
  const list = w.openings ?? []
  if (list.length > WALL_OPENING_LIMITS.maxPerWall) return false
  const len = wallLength(w)
  const sorted = [...list].sort((a, b) => a.offsetM - b.offsetM)
  return sorted.every((o, i) => {
    const finite = [o.offsetM, o.widthM, o.heightM, o.sillM].every(Number.isFinite)
    const a = o.offsetM - o.widthM / 2, b = o.offsetM + o.widthM / 2
    const next = sorted[i + 1]
    return finite && o.widthM >= WALL_OPENING_LIMITS.minWidthM && o.widthM <= WALL_OPENING_LIMITS.maxWidthM
      && o.heightM >= WALL_OPENING_LIMITS.minHeightM && o.sillM >= 0 && (o.kind === 'window' || o.sillM === 0)
      && o.sillM + o.heightM <= wallHeightM - 0.1 + 1e-6
      && a >= WALL_OPENING_LIMITS.maxMargin - 1e-6 && b <= len - WALL_OPENING_LIMITS.maxMargin + 1e-6
      && (!next || next.offsetM - next.widthM / 2 >= b + 0.1 - 1e-6)
  })
}

export interface WallSection { a: number; b: number; bottom: number; top: number; glass?: boolean }

/** Solid wall pieces in along-wall coordinates (0 = origin of the centre line); ends extend half a thickness. */
export function wallSections(w: DrawnWall, wallHeightM: number): WallSection[] {
  const len = wallLength(w)
  const h = w.thicknessM / 2
  const out: WallSection[] = []
  let cursor = -h
  for (const o of [...(w.openings ?? [])].sort((p, q) => p.offsetM - q.offsetM)) {
    const a = o.offsetM - o.widthM / 2, b = o.offsetM + o.widthM / 2
    if (a > cursor) out.push({ a: cursor, b: a, bottom: 0, top: wallHeightM })
    if (o.sillM > 0) out.push({ a, b, bottom: 0, top: o.sillM })
    if (o.sillM + o.heightM < wallHeightM) out.push({ a, b, bottom: o.sillM + o.heightM, top: wallHeightM })
    if (o.kind === 'window') out.push({ a, b, bottom: o.sillM, top: o.sillM + o.heightM, glass: true })
    cursor = b
  }
  if (len + h > cursor) out.push({ a: cursor, b: len + h, bottom: 0, top: wallHeightM })
  return out
}

/** Plan rectangles that block walking: everything except doorways (windows stay solid). */
export function wallBlockers(w: DrawnWall): Rect[] {
  const len = wallLength(w)
  const h = w.thicknessM / 2
  const gaps = (w.openings ?? []).filter((o) => o.kind === 'door').map((o) => [o.offsetM - o.widthM / 2, o.offsetM + o.widthM / 2] as const).sort((p, q) => p[0] - q[0])
  const spans: [number, number][] = []
  let cursor = -h
  for (const [a, b] of gaps) { if (a > cursor) spans.push([cursor, a]); cursor = b }
  if (len + h > cursor) spans.push([cursor, len + h])
  const o = wallOrigin(w)
  return spans.map(([a, b]) => wallHorizontal(w)
    ? { x0: o.x + a, x1: o.x + b, z0: w.z0 - h, z1: w.z0 + h }
    : { x0: w.x0 - h, x1: w.x0 + h, z0: o.z + a, z1: o.z + b })
}

/** Nearest free offset for a new opening, scanning outwards from the preferred centre. Null if the wall is full. */
export function findOpeningOffset(w: DrawnWall, kind: WallOpening['kind'], wallHeightM: number, preferred?: number, widthM: number = WALL_OPENING_DEFAULTS[kind].widthM): number | null {
  const len = wallLength(w)
  const start = preferred ?? len / 2
  const base = { id: 'probe', kind, widthM, heightM: WALL_OPENING_DEFAULTS[kind].heightM, sillM: WALL_OPENING_DEFAULTS[kind].sillM }
  for (let step = 0; step <= Math.ceil(len / 0.05); step++) for (const sign of step === 0 ? [1] : [1, -1]) {
    const offset = Math.round((start + sign * step * 0.05) * 100) / 100
    if (offset < 0 || offset > len) continue
    if (openingsValid({ ...w, openings: [...(w.openings ?? []), { ...base, offsetM: offset }] }, wallHeightM)) return offset
  }
  return null
}

/** Points worth snapping to: interior corners and every drawn-wall endpoint. */
function anchors(floor: FloorShape, ignoreId?: string): Point[] {
  const [hx, hz] = interiorHalf(floor)
  const fp = resolveFootprint(floor.footprint, floor.dimensions.widthM, floor.dimensions.depthM)
  const corners = fp ? offsetPolygon(fp.polygon, -floor.wallThicknessMm / 1000) : [{ x: -hx, z: -hz }, { x: hx, z: -hz }, { x: hx, z: hz }, { x: -hx, z: hz }]
  return [
    ...corners,
    ...(floor.walls ?? []).filter((w) => w.id !== ignoreId).flatMap((w) => [{ x: w.x0, z: w.z0 }, { x: w.x1, z: w.z1 }]),
  ]
}

/**
 * Resolves a raw plan point (metres from the floor centre) to the point a wall endpoint should use.
 * Priority: orthogonal lock to the start point → endpoints → alignment guides / boundary → grid.
 */
export function snapPoint(floor: FloorShape, raw: Point, opts: { from?: Point; tolerance?: number; ignoreId?: string } = {}): Snap {
  const tol = opts.tolerance ?? WALL_SNAP_M
  const [hx, hz] = interiorHalf(floor)
  let x = Math.max(-hx, Math.min(hx, raw.x))
  let z = Math.max(-hz, Math.min(hz, raw.z))
  const from = opts.from
  const horizontal = from ? Math.abs(x - from.x) >= Math.abs(z - from.z) : undefined
  if (from) { if (horizontal) z = from.z; else x = from.x }

  const list = anchors(floor, opts.ignoreId)
  const near = list
    // With a start point, only anchors on the locked line qualify, and the result stays on that line (exactly orthogonal).
    .filter((a) => !from || (horizontal ? Math.abs(a.z - from.z) < tol : Math.abs(a.x - from.x) < tol))
    .map((a) => ({ a, d: horizontal === undefined ? Math.hypot(a.x - x, a.z - z) : horizontal ? Math.abs(a.x - x) : Math.abs(a.z - z) }))
    .filter((c) => c.d <= tol)
    .sort((p, q) => p.d - q.d)[0]
  if (near) return { x: round(horizontal === false ? x : near.a.x), z: round(horizontal === true ? z : near.a.z), kind: 'endpoint' }

  const snapAxis = (value: number, values: number[], min: number, max: number): { v: number; kind: SnapKind; guide?: number } => {
    const hit = values.map((v) => ({ v, d: Math.abs(v - value) })).filter((c) => c.d <= tol).sort((p, q) => p.d - q.d)[0]
    if (hit) return { v: hit.v, kind: Math.abs(hit.v) >= Math.min(max, Math.abs(min)) - 1e-6 && (hit.v === min || hit.v === max) ? 'boundary' : 'alignment', guide: hit.v }
    return { v: Math.max(min, Math.min(max, Math.round(value / WALL_GRID_M) * WALL_GRID_M)), kind: 'grid' }
  }
  const xs = [-hx, hx, ...list.map((p) => p.x), ...(floor.partitions ?? []).filter((p) => p.axis === 'x').map((p) => p.positionM)]
  const zs = [-hz, hz, ...list.map((p) => p.z), ...(floor.partitions ?? []).filter((p) => p.axis === 'z').map((p) => p.positionM)]
  const sx = from && !horizontal ? { v: x, kind: 'alignment' as SnapKind, guide: undefined } : snapAxis(x, xs, -hx, hx)
  const sz = from && horizontal ? { v: z, kind: 'alignment' as SnapKind, guide: undefined } : snapAxis(z, zs, -hz, hz)
  const aligned = sx.guide !== undefined || sz.guide !== undefined
  return {
    x: round(sx.v), z: round(sz.v),
    kind: aligned ? (sx.kind === 'boundary' || sz.kind === 'boundary' ? 'boundary' : 'alignment') : 'grid',
    ...(sx.guide !== undefined ? { guideX: sx.guide } : {}), ...(sz.guide !== undefined ? { guideZ: sz.guide } : {}),
  }
}

/** Geometry errors for a candidate wall. Crossing perpendicular walls is a valid junction; collinear overlap is not. */
export function wallErrors(config: CabinConfiguration | undefined, floor: FloorShape, w: DrawnWall): WallError[] {
  const errors: WallError[] = []
  const [hx, hz] = interiorHalf(floor)
  const horizontal = Math.abs(w.z1 - w.z0) < 1e-6
  const vertical = Math.abs(w.x1 - w.x0) < 1e-6
  if (!horizontal && !vertical) errors.push('diagonal')
  if (!Number.isFinite(w.thicknessM) || w.thicknessM < 0.04 || w.thicknessM > 0.3) errors.push('thickness')
  if (wallLength(w) < WALL_MIN_LENGTH_M - 1e-6) errors.push('length')
  const eps = 1e-6
  if ([w.x0, w.x1].some((x) => Math.abs(x) > hx + eps) || [w.z0, w.z1].some((z) => Math.abs(z) > hz + eps)) errors.push('bounds')
  const mine = wallRect(w)
  for (const other of floor.walls ?? []) {
    if (other.id === w.id) continue
    const oh = Math.abs(other.z1 - other.z0) < 1e-6
    const ov = Math.abs(other.x1 - other.x0) < 1e-6
    // Same orientation and sharing (nearly) the same line, and the runs overlap by more than a junction.
    if (horizontal && oh && Math.abs(other.z0 - w.z0) < (other.thicknessM + w.thicknessM) / 2) {
      const overlap = Math.min(Math.max(w.x0, w.x1), Math.max(other.x0, other.x1)) - Math.max(Math.min(w.x0, w.x1), Math.min(other.x0, other.x1))
      if (overlap > eps) errors.push('overlap')
    } else if (vertical && ov && Math.abs(other.x0 - w.x0) < (other.thicknessM + w.thicknessM) / 2) {
      const overlap = Math.min(Math.max(w.z0, w.z1), Math.max(other.z0, other.z1)) - Math.max(Math.min(w.z0, w.z1), Math.min(other.z0, other.z1))
      if (overlap > eps) errors.push('overlap')
    }
  }
  // Full-span partitions of the same orientation also must not coincide with the wall.
  for (const p of floor.partitions ?? []) {
    if (horizontal && p.axis === 'z' && Math.abs(p.positionM - w.z0) < (p.thicknessM + w.thicknessM) / 2) errors.push('overlap')
    if (vertical && p.axis === 'x' && Math.abs(p.positionM - w.x0) < (p.thicknessM + w.thicknessM) / 2) errors.push('overlap')
  }
  const fp = resolveFootprint(floor.footprint, floor.dimensions.widthM, floor.dimensions.depthM)
  if (fp && !polygonContainsRect(offsetPolygon(fp.polygon, -floor.wallThicknessMm / 1000), { x0: mine.x0 + w.thicknessM / 2, x1: mine.x1 - w.thicknessM / 2, z0: mine.z0 + w.thicknessM / 2, z1: mine.z1 - w.thicknessM / 2 })) errors.push('bounds')
  if (!openingsValid(w, floor.dimensions.wallHeightM)) errors.push('opening')
  if (config) {
    for (const stair of levelsOf(config).stairs ?? []) {
      const g = stairGeometry(config, stair)
      if (g.errors.length) continue
      const floorId = (floor as { id?: string }).id
      if ((stair.fromFloorId === floorId || stair.toFloorId === floorId) && overlaps(mine, g.opening)) errors.push('stair')
    }
  }
  return [...new Set(errors)]
}

/** Flat editor projection viewed as a floor (so the stair check uses the active floor's id, not the project's). */
export const asFloor = (c: CabinConfiguration) => ({ ...c, id: levelsOf(c).activeFloorId })

export function createWall(floor: FloorShape & Partial<Pick<BuildingFloor, 'id'>>, config: CabinConfiguration | undefined, from: Point, to: Point, thicknessM = DEFAULT_WALL_THICKNESS_M): { wall: DrawnWall } | { errors: WallError[] } {
  const wall: DrawnWall = { id: newId('wall'), x0: round(from.x), z0: round(from.z), x1: round(to.x), z1: round(to.z), thicknessM }
  if ((floor.walls?.length ?? 0) >= WALL_MAX_COUNT) return { errors: ['overlap'] }
  const errors = wallErrors(config, floor, wall)
  return errors.length ? { errors } : { wall }
}

/** Keeps the start point and the direction; changes the length (m). Returns null when the result would be invalid. */
export function resizeWall(floor: FloorShape, config: CabinConfiguration | undefined, wall: DrawnWall, lengthM: number): DrawnWall | null {
  const len = wallLength(wall)
  if (!Number.isFinite(lengthM) || len === 0) return null
  const k = lengthM / len
  const next = { ...wall, x1: round(wall.x0 + (wall.x1 - wall.x0) * k), z1: round(wall.z0 + (wall.z1 - wall.z0) * k) }
  return wallErrors(config, floor, next).length ? null : next
}

/** Moves a whole wall perpendicular to itself (or along it); returns null if the result is invalid. */
export function translateWall(floor: FloorShape, config: CabinConfiguration | undefined, wall: DrawnWall, dx: number, dz: number): DrawnWall | null {
  const snap = (v: number) => Math.round(v / WALL_GRID_M) * WALL_GRID_M
  const next = { ...wall, x0: round(wall.x0 + snap(dx)), x1: round(wall.x1 + snap(dx)), z0: round(wall.z0 + snap(dz)), z1: round(wall.z1 + snap(dz)) }
  return wallErrors(config, floor, next).length ? null : next
}

/** Furniture sitting inside a wall footprint is reported (never silently moved). */
export function furnitureBlockedBy(floor: FloorShape, wall: DrawnWall): string[] {
  const r = wallRect(wall)
  return (floor.furniture ?? []).filter((f) => {
    const [hx, hz] = footprintHalf(f)
    return overlaps(r, { x0: f.xM - hx, x1: f.xM + hx, z0: f.zM - hz, z1: f.zM + hz })
  }).map((f) => f.id)
}

export const cloneWalls = (walls: readonly DrawnWall[] | undefined): DrawnWall[] =>
  (walls ?? []).map((w) => ({ ...w, id: newId('wall'), openings: w.openings?.map((o) => ({ ...o, id: newId('wall-opening') })) }))
