import { shelterPitchMin } from '@/domain/geometry/shelter'
import { DIMENSION_LIMITS, EXTENSION_LIMITS, openingLimits, OPENING_RULES, ROOF_LIMITS } from '@/data/limits'
import { presetOf } from '@/data/openingCatalog'
import { newId } from '@/lib/id'
import { findFreeOffset, offsetRange } from '@/domain/geometry/openings'
import { wallLength } from '@/domain/geometry/walls'
import { maxOpeningTop, validateOpening, type Issue } from '@/domain/validation/validate'
import type { CabinConfiguration, Dimensions, ExtensionConfig, Opening, OpeningVariant, WallId } from './types'
import { WALL_IDS } from './types'

export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))
/** Round to a sensible decimal precision (default: centimetres). */
export const roundTo = (v: number, decimals = 2): number => {
  const f = 10 ** decimals
  return Math.round(v * f) / f
}

export function clampDimension(field: keyof Dimensions, value: number): number {
  const lim = DIMENSION_LIMITS[field]
  return roundTo(clamp(Number.isFinite(value) ? value : lim.min, lim.min, lim.max), 2)
}

export const clampPitch = (v: number, min: number = ROOF_LIMITS.pitchDeg.min): number => Math.round(clamp(v, min, ROOF_LIMITS.pitchDeg.max))
export const clampFrontOverhang = (v: number): number => roundTo(clamp(v, ROOF_LIMITS.overhangM.min, ROOF_LIMITS.frontOverhang.maxM), 2)
export const clampOverhang = (v: number): number => roundTo(clamp(v, ROOF_LIMITS.overhangM.min, ROOF_LIMITS.overhangM.max), 2)

/** Pitch (degrees, clamped to the limits) that makes the highest point of the roof reach `totalHeightM`. */
export function pitchForTotalHeight(cfg: CabinConfiguration, totalHeightM: number): number {
  const { widthM: W, depthM: D, wallHeightM: H } = cfg.dimensions
  const span = cfg.roof.type === 'gable' ? W / 2 : cfg.roof.highSide === 'left' || cfg.roof.highSide === 'right' ? W : D
  return clampPitch((Math.atan2(totalHeightM - H, span) * 180) / Math.PI, shelterPitchMin(cfg, ROOF_LIMITS.pitchDeg.min))
}

/** Allowed range of the total (ridge) height in metres, given the wall height and the pitch limits. */
export function ridgeRange(cfg: CabinConfiguration): { min: number; max: number } {
  const { widthM: W, depthM: D, wallHeightM: H } = cfg.dimensions
  const span = cfg.roof.type === 'gable' ? W / 2 : cfg.roof.highSide === 'left' || cfg.roof.highSide === 'right' ? W : D
  const rad = (d: number) => (d * Math.PI) / 180
  return { min: H + span * Math.tan(rad(shelterPitchMin(cfg, ROOF_LIMITS.pitchDeg.min))), max: H + span * Math.tan(rad(ROOF_LIMITS.pitchDeg.max)) }
}

const WALL_PREFERENCE: Record<'door' | 'window', WallId[]> = {
  door: ['front', 'right', 'left', 'back'],
  window: ['right', 'front', 'left', 'back'],
}

export type AddOpeningResult = { ok: true; config: CabinConfiguration; opening: Opening } | { ok: false; reason: 'no-space' }

/** Copy the edited dimensions and sill into a validated free slot. */
export function duplicateOpening(cfg: CabinConfiguration, id: string): AddOpeningResult {
  const original = cfg.openings.find((opening) => opening.id === id)
  if (original && !cfg.carport) {
    for (const wall of new Set([original.wall, ...WALL_PREFERENCE[original.kind]])) {
      if (wall === 'front' && cfg.openFront) continue
      const preferred = wall === original.wall ? original.offsetM + original.widthM + OPENING_RULES.minGapM
        : (wallLength(cfg, wall) - original.widthM) / 2
      const offsetM = findFreeOffset(cfg, wall, original.widthM, preferred)
      if (offsetM === null) continue
      const opening = { ...original, wall, offsetM, id: newId('op') }
      if (!validateOpening(cfg, opening).length) return { ok: true, config: { ...cfg, openings: [...cfg.openings, opening] }, opening }
    }
  }
  return { ok: false, reason: 'no-space' }
}

/** Adds an opening at the first wall (preferring `preferredWall`) that has a free slot. */
export function addOpening(
  cfg: CabinConfiguration,
  variant: OpeningVariant,
  preferredWall?: WallId,
): AddOpeningResult {
  const preset = presetOf(variant)
  const order = [...(preferredWall ? [preferredWall] : []), ...WALL_PREFERENCE[preset.kind]].filter(
    (w, i, arr) => arr.indexOf(w) === i,
  )
  for (const wall of order) {
    const L = wallLength(cfg, wall)
    const offset = findFreeOffset(cfg, wall, preset.widthM, (L - preset.widthM) / 2)
    if (offset === null) continue
    const candidate: Opening = {
      id: newId('op'),
      kind: preset.kind,
      variant,
      wall,
      widthM: preset.widthM,
      heightM: preset.heightM,
      offsetM: offset,
      sillHeightM: preset.sillHeightM,
    }
    if (preset.sillHeightM + preset.heightM > maxOpeningTop({ ...cfg, openings: [] }, candidate) + 1e-6) continue
    return { ok: true, config: { ...cfg, openings: [...cfg.openings, candidate] }, opening: candidate }
  }
  return { ok: false, reason: 'no-space' }
}

/** Clamps a single opening into its limits and wall bounds, preserving as much intent as possible. */
export function clampOpening(cfg: CabinConfiguration, o: Opening): Opening {
  const lim = openingLimits(o)
  const L = wallLength(cfg, o.wall)
  const maxW = Math.max(lim.widthM.min, Math.min(lim.widthM.max, L - 2 * OPENING_RULES.cornerMarginM))
  const widthM = roundTo(clamp(o.widthM, lim.widthM.min, maxW))
  const sillHeightM = o.kind === 'door' ? 0 : roundTo(clamp(o.sillHeightM, lim.sillHeightM.min, lim.sillHeightM.max))
  const range = offsetRange(cfg, o.wall, widthM)
  const offsetM = range ? roundTo(clamp(o.offsetM, range.min, range.max)) : o.offsetM
  const draft = { ...o, widthM, sillHeightM, offsetM }
  const maxTop = maxOpeningTop(cfg, draft) - sillHeightM
  const heightM = roundTo(clamp(o.heightM, lim.heightM.min, Math.max(lim.heightM.min, Math.min(lim.heightM.max, maxTop))))
  return { ...draft, heightM }
}

/** Repairs every opening: clamps to bounds, then separates overlapping openings along each wall. */
export function autoFixOpenings(cfg: CabinConfiguration): CabinConfiguration {
  const clamped = cfg.openings.map((o) => clampOpening(cfg, o))
  const fixed = new Map<string, Opening>()
  for (const wall of WALL_IDS) {
    const L = wallLength(cfg, wall)
    const onWall = clamped.filter((o) => o.wall === wall).sort((a, b) => a.offsetM - b.offsetM)
    let cursor = OPENING_RULES.cornerMarginM
    for (const o of onWall) {
      const maxOffset = L - OPENING_RULES.cornerMarginM - o.widthM
      const offsetM = roundTo(clamp(Math.max(o.offsetM, cursor), OPENING_RULES.cornerMarginM, Math.max(maxOffset, OPENING_RULES.cornerMarginM)))
      fixed.set(o.id, { ...o, offsetM })
      cursor = offsetM + o.widthM + OPENING_RULES.minGapM
    }
  }
  return { ...cfg, openings: cfg.openings.map((o) => fixed.get(o.id) ?? o) }
}

/** Moves an opening to another wall, keeping its offset when free, otherwise using the nearest free slot. */
export function moveOpeningToWall(cfg: CabinConfiguration, id: string, wall: WallId): Opening[] {
  return cfg.openings.map((o) => {
    if (o.id !== id) return o
    const range = offsetRange(cfg, wall, o.widthM)
    const preferred = range ? clamp(o.offsetM, range.min, range.max) : o.offsetM
    const free = findFreeOffset(cfg, wall, o.widthM, preferred, id)
    return { ...o, wall, offsetM: roundTo(free ?? preferred) }
  })
}

/**
 * Replaces an opening's model. The wall and the centre of the opening are kept; size and sill come from the new
 * model. Nothing is clamped or removed here: if the result is invalid (too tall, overlapping…) the opening is
 * simply reported by validation and the user can use the automatic fix.
 */
export function replaceVariant(cfg: CabinConfiguration, id: string, variant: OpeningVariant): Opening[] {
  const preset = presetOf(variant)
  return cfg.openings.map((o) => {
    if (o.id !== id) return o
    const centre = o.offsetM + o.widthM / 2
    const L = wallLength(cfg, o.wall)
    const offsetM = roundTo(clamp(centre - preset.widthM / 2, 0, Math.max(0, L - preset.widthM)))
    return { ...o, variant, kind: preset.kind, widthM: preset.widthM, heightM: preset.heightM, sillHeightM: preset.sillHeightM, offsetM }
  })
}

/** Restores an opening to the exact size of its model, keeping the centre. */
export function resetOpeningToModel(cfg: CabinConfiguration, id: string): Opening[] {
  const o = cfg.openings.find((x) => x.id === id)
  return o ? replaceVariant(cfg, id, o.variant) : cfg.openings
}

export interface ModelFit {
  ok: boolean
  /** Why it does not fit, when it does not (validation issues of the would-be opening, or no free slot). */
  reason?: 'no-space' | 'invalid'
  issues: Issue[]
}

/** Dry run: could `variant` be added on `wall`, or replace `replaceId`, without producing an invalid opening? */
export function previewModel(cfg: CabinConfiguration, variant: OpeningVariant, opts: { wall?: WallId; replaceId?: string }): ModelFit {
  if (opts.replaceId) {
    const next = { ...cfg, openings: replaceVariant(cfg, opts.replaceId, variant) }
    const issues = validateOpening(next, next.openings.find((o) => o.id === opts.replaceId)!)
    return issues.length ? { ok: false, reason: 'invalid', issues } : { ok: true, issues: [] }
  }
  const res = addOpening(cfg, variant, opts.wall)
  if (!res.ok) return { ok: false, reason: 'no-space', issues: [] }
  if (opts.wall && res.opening.wall !== opts.wall) return { ok: false, reason: 'no-space', issues: [] }
  const issues = validateOpening(res.config, res.opening)
  return issues.length ? { ok: false, reason: 'invalid', issues } : { ok: true, issues: [] }
}

/** How far an opening has been stretched away from its model's own proportions (1 = original size). */
export function scaleOf(o: Opening): { w: number; h: number; distorted: boolean } {
  const p = presetOf(o.variant)
  const w = o.widthM / p.widthM
  const h = o.heightM / p.heightM
  return { w, h, distorted: Math.abs(w - 1) > 0.12 || Math.abs(h - 1) > 0.12 }
}

export interface Snap {
  offsetM: number
  /** What the position snapped to, for the alignment guide. */
  to: 'center' | 'neighbour' | 'corner' | 'grid' | null
}

/**
 * Snaps the left edge of a dragged opening to useful positions: the wall centre, the edges of neighbouring openings
 * (keeping the minimum gap), the corner margins, then a 5 cm grid. `threshold` is in metres.
 */
export function snapOffset(cfg: CabinConfiguration, id: string, wall: WallId, offsetM: number, widthM: number, threshold: number): Snap {
  const L = wallLength(cfg, wall)
  const gap = OPENING_RULES.minGapM
  const margin = OPENING_RULES.cornerMarginM
  const targets: { at: number; to: Snap['to'] }[] = [
    { at: (L - widthM) / 2, to: 'center' },
    { at: margin, to: 'corner' },
    { at: L - margin - widthM, to: 'corner' },
  ]
  for (const o of cfg.openings) {
    if (o.id === id || o.wall !== wall) continue
    targets.push({ at: o.offsetM + o.widthM + gap, to: 'neighbour' }, { at: o.offsetM - gap - widthM, to: 'neighbour' })
  }
  let best: Snap | null = null
  let bestDist = threshold
  for (const tg of targets) {
    const d = Math.abs(tg.at - offsetM)
    if (d <= bestDist) {
      best = { offsetM: roundTo(tg.at), to: tg.to }
      bestDist = d
    }
  }
  return best ?? { offsetM: roundTo(Math.round(offsetM / 0.05) * 0.05), to: 'grid' }
}

/** Creates a sensible default extension attached to a wall. */
export function createDefaultExtension(cfg: CabinConfiguration, type: ExtensionConfig['type'] = 'veranda', wall: WallId = 'front'): ExtensionConfig {
  const L = wallLength(cfg, wall)
  const covered = type === 'veranda' || type === 'covered-porch'
  const width = Math.min(EXTENSION_LIMITS.widthM.max, Math.max(EXTENSION_LIMITS.widthM.min, Math.round((L * 0.6) / EXTENSION_LIMITS.widthM.step) * EXTENSION_LIMITS.widthM.step))
  const railingEnabled = type === 'veranda' || type === 'covered-porch'
  return {
    id: newId('ext'),
    type,
    wall,
    offsetM: roundTo(Math.max(0, (L - width) / 2)),
    widthM: width,
    depthM: type === 'terrace' ? 2 : 1.8,
    deckElevationM: 0,
    deckThicknessM: 0.05,
    covered,
    roofStyle: covered ? 'lean-to' : 'none',
    roofPitchDeg: covered ? connectedExtensionPitch(cfg, 1.8) : 0,
    roofCovering: cfg.roof.covering,
    roofIndependent: false,
    postCount: clamp(Math.ceil(width / 1.5) + 1, EXTENSION_LIMITS.postCount.min, EXTENSION_LIMITS.postCount.max),
    railing: { enabled: railingEnabled, heightM: 1, entryGapM: railingEnabled ? Math.min(1.2, width * 0.35) : 0 },
  }
}

/** Slope of the ready-made front canopy: shallow, but visibly a single pitch. */
export const CANOPY_PITCH_DEG = 8

/** A lean-to canopy across the whole front wall: posts, no railing, adjustable afterwards like any extension. */
export function createCanopyExtension(cfg: CabinConfiguration): ExtensionConfig {
  const width = wallLength(cfg, 'front')
  return {
    ...createDefaultExtension(cfg, 'veranda', 'front'),
    offsetM: 0,
    widthM: width,
    depthM: 1.2,
    roofStyle: 'lean-to',
    roofIndependent: true,
    roofPitchDeg: CANOPY_PITCH_DEG,
    roofCovering: cfg.roof.covering,
    postCount: width > 3 ? 3 : 2,
    railing: { enabled: false, heightM: 1, entryGapM: 0 },
  }
}

/** Headroom kept under the far edge of a covered extension (m). */
export const EXTENSION_HEADROOM_M = 2.05

/**
 * Pitch of a lean-to roof that stays attached to the cabin wall (0–15°) while keeping usable
 * headroom at the outer edge. Connected roofs follow this; independent roofs use their own pitch.
 */
export function connectedExtensionPitch(
  cfg: CabinConfiguration,
  depthM: number,
  deckElevationM = 0,
  deckThicknessM = 0.05,
  roofStyle: ExtensionConfig['roofStyle'] = 'lean-to',
  widthM = 0,
): number {
  const maxRise = Math.max(0, cfg.dimensions.wallHeightM - 0.02 - deckElevationM - deckThicknessM - 0.06 - EXTENSION_HEADROOM_M)
  const run = roofStyle === 'gable' ? widthM / 2 + 0.1 : depthM + 0.14
  const byHeadroom = (Math.atan2(maxRise, Math.max(0.5, run)) * 180) / Math.PI
  return Math.round(Math.min(15, cfg.roof.pitchDeg, byHeadroom))
}

/** Clamps an extension into the cabin geometry and sensible limits. */
export function clampExtension(cfg: CabinConfiguration, ext: ExtensionConfig): ExtensionConfig {
  const L = wallLength(cfg, ext.wall)
  const lim = EXTENSION_LIMITS
  const widthM = roundTo(clamp(ext.widthM, lim.widthM.min, Math.min(lim.widthM.max, L)), 2)
  const maxOffset = Math.max(0, L - widthM)
  const offsetM = roundTo(clamp(ext.offsetM, 0, maxOffset), 2)
  const covered = ext.covered
  const roofIndependent = ext.roofIndependent
  const roofCovering = roofIndependent ? ext.roofCovering : cfg.roof.covering
  const roofPitchDeg = covered
    ? (roofIndependent ? clamp(ext.roofPitchDeg, lim.roofPitchDeg.min, lim.roofPitchDeg.max) : connectedExtensionPitch(cfg, ext.depthM, ext.deckElevationM, ext.deckThicknessM, ext.roofStyle, ext.widthM))
    : 0
  const roofStyle = covered ? (ext.roofStyle === 'none' ? 'lean-to' : ext.roofStyle) : 'none'
  return {
    ...ext,
    offsetM,
    widthM,
    depthM: roundTo(clamp(ext.depthM, lim.depthM.min, lim.depthM.max), 2),
    deckElevationM: roundTo(clamp(ext.deckElevationM, lim.deckElevationM.min, lim.deckElevationM.max), 2),
    deckThicknessM: roundTo(clamp(ext.deckThicknessM, lim.deckThicknessM.min, lim.deckThicknessM.max), 2),
    covered,
    roofStyle,
    roofPitchDeg: Math.round(roofPitchDeg),
    roofCovering,
    roofIndependent,
    postCount: clamp(Math.round(ext.postCount), lim.postCount.min, lim.postCount.max),
    railing: {
      ...(ext.railing.style ? { style: ext.railing.style } : {}),
      enabled: ext.railing.enabled,
      heightM: roundTo(clamp(ext.railing.heightM, lim.railingHeightM.min, lim.railingHeightM.max), 2),
      entryGapM: roundTo(clamp(ext.railing.entryGapM, 0, Math.max(0, widthM)), 2),
    },
  }
}
