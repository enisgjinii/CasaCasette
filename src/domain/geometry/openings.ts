import { OPENING_RULES } from '@/data/limits'
import type { CabinConfiguration, Opening, WallId } from '@/domain/cabin/types'
import { wallSegments } from '@/domain/footprint/segments'
import { minTopOver, wallLength, wallSpan, wallTopProfile, type ProfilePoint } from './walls'

export interface OpeningRect {
  id: string
  u0: number
  u1: number
  v0: number
  v1: number
}

const MIN_HOLE = 0.05

/** Raw rectangle of an opening in wall-local coordinates (doors always start at the floor). */
export function openingRect(o: Opening): OpeningRect {
  const v0 = o.kind === 'door' ? 0 : o.sillHeightM
  return { id: o.id, u0: o.offsetM, u1: o.offsetM + o.widthM, v0, v1: v0 + o.heightM }
}

export interface ResolvedHole extends OpeningRect {
  /** True when the geometry had to be clamped to stay buildable. */
  clamped: boolean
}

/**
 * Turns the openings of a wall into non-overlapping holes that always fit inside the wall,
 * so the wall geometry stays valid even while the configuration is invalid.
 */
export function resolveHoles(cfg: CabinConfiguration, wall: WallId | null, profile: ProfilePoint[], run?: { span: [number, number]; uOffset: number }): ResolvedHole[] {
  const [uA, uB] = run?.span ?? wallSpan(cfg, wall!)
  const shift = run?.uOffset ?? 0
  const rects = cfg.openings
    .filter((o) => o.wall === wall)
    .map(openingRect)
    .map((r) => ({ ...r, u0: r.u0 - shift, u1: r.u1 - shift }))
    .sort((a, b) => a.u0 - b.u0)

  const holes: ResolvedHole[] = []
  let cursor = uA
  for (const r of rects) {
    const a = Math.max(r.u0, cursor)
    const b = Math.min(r.u1, uB)
    if (!(b - a >= MIN_HOLE)) continue
    const v0 = Math.max(0, r.v0)
    const v1 = Math.min(r.v1, minTopOver(profile, a, b) - 0.02)
    if (!(v1 - v0 >= MIN_HOLE)) continue
    holes.push({ id: r.id, u0: a, u1: b, v0, v1, clamped: a !== r.u0 || b !== r.u1 || v0 !== r.v0 || v1 !== r.v1 })
    cursor = b
  }
  return holes
}

/** Solid wall + hole layout for a wall, in wall-local 2D coordinates. */
export function wallHoles(cfg: CabinConfiguration, wall: WallId, embed: boolean): ResolvedHole[] {
  return resolveHoles(cfg, wall, wallTopProfile(cfg, wall, embed))
}

/** Usable horizontal range for an opening's left edge, given its width. Returns null if the wall is too short. */
export function offsetRange(cfg: CabinConfiguration, wall: WallId, widthM: number): { min: number; max: number } | null {
  const L = wallLength(cfg, wall)
  // On a corner cabin the front and right walls stop where the angled face begins.
  const run = cfg.footprint?.shape === 'corner' ? wallSegments(cfg).find((r) => r.wall === wall) : undefined
  const min = (run?.uOffset ?? 0) + OPENING_RULES.cornerMarginM
  const max = (run ? run.uOffset + run.length : L) - OPENING_RULES.cornerMarginM - widthM
  return max >= min ? { min, max } : null
}

/** Finds the free offset closest to `preferred` where an opening of the given width fits, or null. */
export function findFreeOffset(
  cfg: CabinConfiguration,
  wall: WallId,
  widthM: number,
  preferred: number,
  ignoreId?: string,
): number | null {
  const range = offsetRange(cfg, wall, widthM)
  if (!range) return null
  const gap = OPENING_RULES.minGapM
  const others = cfg.openings
    .filter((o) => o.wall === wall && o.id !== ignoreId)
    .map((o) => [o.offsetM - gap, o.offsetM + o.widthM + gap] as const)
    .sort((a, b) => a[0] - b[0])

  const candidates = new Set<number>([range.min, range.max, Math.min(Math.max(preferred, range.min), range.max)])
  for (const [s, e] of others) {
    candidates.add(e)
    candidates.add(s - widthM)
  }
  const fits = (x: number) =>
    x >= range.min - 1e-9 && x <= range.max + 1e-9 && others.every(([s, e]) => x + widthM <= s + 1e-9 || x >= e - 1e-9)
  let best: number | null = null
  for (const c of candidates) {
    const x = Math.round(c * 100) / 100
    if (!fits(x)) continue
    if (best === null || Math.abs(x - preferred) < Math.abs(best - preferred)) best = x
  }
  return best
}
