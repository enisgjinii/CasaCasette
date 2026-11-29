import { leftPorchWidth } from '@/domain/geometry/roofs'
import { shelterPitchMin } from '@/domain/geometry/shelter'
import { floorConfig, floorPlacements, levelsOf } from '@/domain/building/levels'
import { wallErrors } from '@/domain/building/drawnWalls'
import { stairGeometry } from '@/domain/building/stairs'
import { roomArea } from '@/domain/building/rooms'
import { DIMENSION_LIMITS, EXTENSION_LIMITS, openingLimits, OPENING_RULES, ROOF_LIMITS, TECHNICAL_REVIEW_THRESHOLDS } from '@/data/limits'
import type { CabinConfiguration, ExtensionConfig, Opening } from '@/domain/cabin/types'
import { footprintErrors, polygonContainsRect } from '@/domain/footprint/footprint'
import { cabinFootprint, wallSegments } from '@/domain/footprint/segments'
import { footprintHalf } from '@/domain/furniture/furniture'
import { wallRect } from '@/domain/building/drawnWalls'
import { minTopOver, wallLength, wallTopProfile } from '@/domain/geometry/walls'

export type IssueSeverity = 'error' | 'warning'

export type IssueCode =
  | 'building-stair'
  | 'building-connection'
  | 'building-footprint'
  | 'building-partition'
  | 'building-wall'
  | 'footprint-invalid'
  | 'footprint-roof'
  | 'footprint-partitions'
  | 'footprint-extension'
  | 'footprint-content'
  | 'opening-footprint'
  | 'building-room'
  | 'building-engineering'
  | 'dimension-range'
  | 'pitch-range'
  | 'overhang-range'
  | 'technical-review'
  | 'opening-size'
  | 'opening-out-of-bounds'
  | 'opening-corner-margin'
  | 'opening-open-wall'
  | 'opening-overlap'
  | 'opening-too-tall'
  | 'extension-dimensions'
  | 'extension-bounds'
  | 'extension-porch'
  | 'extension-clearance'
  | 'extension-door-conflict'
  | 'extension-headroom'
  | 'extension-roof'
  | 'opening-sill'
  | 'too-many-openings'

export interface Issue {
  floorId?: string
  code: IssueCode
  severity: IssueSeverity
  /** Values for message interpolation. */
  params?: Record<string, string | number>
  openingId?: string
  extensionId?: string
}

export interface ValidationReport {
  valid: boolean
  issues: Issue[]
  /** Issues grouped by opening id (only openings with problems appear). */
  openingIssues: Record<string, Issue[]>
}

const EPS = 1e-6
const inRange = (v: number, min: number, max: number) => Number.isFinite(v) && v >= min - EPS && v <= max + EPS

/** Largest header-safe top of an opening on a wall: the minimum wall height across its width. */
export function maxOpeningTop(cfg: CabinConfiguration, o: Opening): number {
  const profile = wallTopProfile(cfg, o.wall, false)
  return minTopOver(profile, o.offsetM, o.offsetM + o.widthM) - OPENING_RULES.headerMarginM
}

export function validateOpening(cfg: CabinConfiguration, o: Opening): Issue[] {
  const issues: Issue[] = []
  const lim = openingLimits(o)
  const L = wallLength(cfg, o.wall)
  const add = (code: IssueCode, params?: Issue['params']) =>
    issues.push({ code, severity: 'error', params, openingId: o.id })

  if (!inRange(o.widthM, lim.widthM.min, lim.widthM.max) || !inRange(o.heightM, lim.heightM.min, lim.heightM.max)) {
    add('opening-size', { minW: lim.widthM.min, maxW: lim.widthM.max, minH: lim.heightM.min, maxH: lim.heightM.max })
  }
  if (cfg.carport || (cfg.openFront && o.wall === 'front')) add('opening-open-wall')
  if (o.kind === 'door' && o.sillHeightM !== 0) add('opening-sill')
  if (o.kind === 'window' && !inRange(o.sillHeightM, lim.sillHeightM.min, lim.sillHeightM.max)) {
    add('opening-sill', { min: lim.sillHeightM.min, max: lim.sillHeightM.max })
  }

  const start = o.offsetM
  const end = o.offsetM + o.widthM
  if (!Number.isFinite(start) || start < -EPS || end > L + EPS) {
    add('opening-out-of-bounds', { wallLength: L })
  } else if (start < OPENING_RULES.cornerMarginM - EPS || end > L - OPENING_RULES.cornerMarginM + EPS) {
    add('opening-corner-margin', { margin: OPENING_RULES.cornerMarginM })
  }

  if (cabinFootprint(cfg)) {
    // On a footprint the wall is split into runs; the opening must fit inside one of them.
    const m = OPENING_RULES.cornerMarginM
    const fits = wallSegments(cfg).some((run) => run.wall === o.wall && start >= run.uOffset + run.span[0] + m - EPS && end <= run.uOffset + Math.min(run.span[1], run.length) - m + EPS)
    if (!fits) add('opening-footprint')
  }

  const bottom = o.kind === 'door' ? 0 : o.sillHeightM
  const top = maxOpeningTop(cfg, o)
  if (bottom + o.heightM > top + EPS) add('opening-too-tall', { maxTop: Math.max(0, top) })

  for (const other of cfg.openings) {
    if (other.id === o.id || other.wall !== o.wall) continue
    const gap = OPENING_RULES.minGapM
    if (start < other.offsetM + other.widthM + gap - EPS && other.offsetM < end + gap - EPS) {
      add('opening-overlap', { gap })
      break
    }
  }
  return issues
}

/** Advisory shown for large cabins with thin walls. Never claims structural safety. */
export function technicalReviewNeeded(cfg: CabinConfiguration): boolean {
  const th = TECHNICAL_REVIEW_THRESHOLDS[cfg.wallThicknessMm]
  const { widthM, depthM } = cfg.dimensions
  return Math.max(widthM, depthM) > th.maxSideM || widthM * depthM > th.maxAreaM2
}


export function validateExtension(cfg: CabinConfiguration, ext: ExtensionConfig): Issue[] {
  const issues: Issue[] = []
  const L = wallLength(cfg, ext.wall)
  const add = (code: IssueCode, params?: Issue['params'], severity: IssueSeverity = 'error') =>
    issues.push({ code, severity, params, extensionId: ext.id })
  const lim = EXTENSION_LIMITS
  if (ext.wall === 'left' && ext.covered && leftPorchWidth(cfg) > 0) add('extension-porch')
  if (ext.widthM < lim.widthM.min || ext.widthM > Math.min(lim.widthM.max, L) || ext.depthM < lim.depthM.min || ext.depthM > lim.depthM.max) {
    add('extension-dimensions', { minW: lim.widthM.min, maxW: lim.widthM.max, minD: lim.depthM.min, maxD: lim.depthM.max })
  }
  if (ext.offsetM < 0 || ext.offsetM + ext.widthM > L + 1e-9) {
    add('extension-bounds', { wallLength: L })
  } else if (ext.offsetM < OPENING_RULES.cornerMarginM - 1e-9 || ext.offsetM + ext.widthM > L - OPENING_RULES.cornerMarginM + 1e-9) {
    add('extension-clearance', { margin: OPENING_RULES.cornerMarginM }, 'warning')
  }
  for (const o of cfg.openings) {
    if (o.wall !== ext.wall || o.kind !== 'door') continue
    const a = ext.offsetM
    const b = ext.offsetM + ext.widthM
    // A doorway opening onto the deck is valid. Report only a real access conflict:
    // the front railing spans part of the doorway because its gap misses the door.
    const overlapsDeck = a < o.offsetM + o.widthM - EPS && o.offsetM < b - EPS
    if (overlapsDeck && ext.railing.enabled) {
      const innerStart = a + 0.06
      const innerEnd = b - 0.06
      const gap = Math.min(Math.max(0, ext.railing.entryGapM), Math.max(0, innerEnd - innerStart - 0.2))
      const gapStart = (innerStart + innerEnd) / 2 - gap / 2
      const gapEnd = gapStart + gap
      if (o.offsetM < gapStart - EPS || o.offsetM + o.widthM > gapEnd + EPS) {
        add('extension-door-conflict', { openingId: o.id })
      }
    }
  }
  if (ext.covered) {
    if (ext.roofStyle === 'none') add('extension-roof', { reason: 'covered-requires-roof' })
    if (ext.roofPitchDeg < lim.roofPitchDeg.min || ext.roofPitchDeg > lim.roofPitchDeg.max) add('extension-roof', { min: lim.roofPitchDeg.min, max: lim.roofPitchDeg.max })
    const roofProjection = ext.roofStyle === 'flat' ? 0 : ext.roofStyle === 'gable' ? ext.widthM / 2 + 0.1 : ext.depthM + 0.14
    const clearance = cfg.dimensions.wallHeightM - 0.02 - roofProjection * Math.tan((ext.roofPitchDeg * Math.PI) / 180) - ext.deckElevationM - ext.deckThicknessM - 0.06
    if (clearance < 2.05 - EPS) add('extension-headroom', { clearance: Math.round(clearance * 100) / 100 }, 'warning')
  } else if (ext.roofStyle !== 'none') {
    add('extension-roof', { reason: 'uncovered-no-roof' }, 'warning')
  }
  return issues
}

function validateFloorConfiguration(cfg: CabinConfiguration): ValidationReport {
  const issues: Issue[] = []
  const d = cfg.dimensions
  const dl = DIMENSION_LIMITS
  for (const [field, v, lim] of [
    ['widthM', d.widthM, dl.widthM],
    ['depthM', d.depthM, dl.depthM],
    ['wallHeightM', d.wallHeightM, dl.wallHeightM],
  ] as const) {
    if (!inRange(v, lim.min, lim.max)) {
      issues.push({ code: 'dimension-range', severity: 'error', params: { field, min: lim.min, max: lim.max } })
    }
  }
  const minPitch = shelterPitchMin(cfg, ROOF_LIMITS.pitchDeg.min)
  if (!inRange(cfg.roof.pitchDeg, minPitch, ROOF_LIMITS.pitchDeg.max)) {
    issues.push({ code: 'pitch-range', severity: 'error', params: { min: minPitch, max: ROOF_LIMITS.pitchDeg.max } })
  }
  if (!inRange(cfg.roof.overhangM, ROOF_LIMITS.overhangM.min, ROOF_LIMITS.overhangM.max)) {
    issues.push({ code: 'overhang-range', severity: 'error', params: { min: ROOF_LIMITS.overhangM.min, max: ROOF_LIMITS.overhangM.max } })
  }
  if (cfg.openings.length > OPENING_RULES.maxOpenings) {
    issues.push({ code: 'too-many-openings', severity: 'error', params: { max: OPENING_RULES.maxOpenings } })
  }
  if (technicalReviewNeeded(cfg)) issues.push({ code: 'technical-review', severity: 'warning' })
  if (cfg.footprint) {
    const resolved = cabinFootprint(cfg)
    if (footprintErrors(cfg.footprint, d.widthM, d.depthM).length || !resolved) issues.push({ code: 'footprint-invalid', severity: 'error' })
    else {
      if (!cfg.flatCeiling && cfg.footprint.shape !== 'corner' && cfg.roof.type !== 'mono') issues.push({ code: 'footprint-roof', severity: 'error' })
      if (cfg.partitions?.length) issues.push({ code: 'footprint-partitions', severity: 'error' })
      if (cfg.extension) issues.push({ code: 'footprint-extension', severity: 'error' })
      const poly = resolved.polygon
      const outside =
        (cfg.walls ?? []).some((w) => !polygonContainsRect(poly, wallRect(w))) ||
        (cfg.furniture ?? []).some((f) => { const [hx, hz] = footprintHalf(f); return !polygonContainsRect(poly, { x0: f.xM - hx, x1: f.xM + hx, z0: f.zM - hz, z1: f.zM + hz }) }) ||
        (cfg.rooms ?? []).some((r) => !polygonContainsRect(poly, r))
      if (outside) issues.push({ code: 'footprint-content', severity: 'error' })
    }
  }
  if (cfg.extension) issues.push(...validateExtension(cfg, cfg.extension))

  const openingIssues: Record<string, Issue[]> = {}
  for (const o of cfg.openings) {
    const list = validateOpening(cfg, o)
    if (list.length) {
      openingIssues[o.id] = list
      issues.push(...list)
    }
  }
  return { valid: !issues.some((i) => i.severity === 'error'), issues, openingIssues }
}

export function validateConfiguration(cfg: CabinConfiguration): ValidationReport {
  if (!cfg.building) return validateFloorConfiguration(cfg)
  const building = levelsOf(cfg)
  const placements = floorPlacements(cfg)
  const issues: Issue[] = []
  const openingIssues: Record<string, Issue[]> = {}
  for (const [index, { floor, topmost }] of placements.entries()) {
    const report = validateFloorConfiguration(floorConfig(cfg, floor, topmost))
    issues.push(...report.issues.map((i) => ({ ...i, floorId: floor.id })))
    Object.assign(openingIssues, report.openingIssues)
    const below = building.floors[index - 1]
    if (below && (floor.dimensions.widthM !== below.dimensions.widthM || floor.dimensions.depthM !== below.dimensions.depthM || JSON.stringify(floor.footprint ?? null) !== JSON.stringify(below.footprint ?? null))) issues.push({ code: 'building-footprint', severity: 'error', floorId: floor.id })
    if (index > 0 && !building.stairs?.some((s) => s.toFloorId === floor.id && s.fromFloorId === below?.id)) issues.push({ code: 'building-connection', severity: 'warning', floorId: floor.id })
    for (const p of floor.partitions ?? []) {
      if (p.door && (p.door.heightM > floor.dimensions.wallHeightM - 0.1 || floor.partitions?.some((other) => other.axis !== p.axis && Math.abs(other.positionM - p.door!.positionM) < (p.door!.widthM + other.thicknessM) / 2))) issues.push({ code: 'building-partition', severity: 'error', floorId: floor.id })
      const span = p.axis === 'x' ? floor.dimensions.widthM : floor.dimensions.depthM
      if (Math.abs(p.positionM) + p.thicknessM / 2 >= span / 2 - floor.wallThicknessMm / 1000 || floor.partitions?.some((o) => o.id !== p.id && o.axis === p.axis && Math.abs(p.positionM - o.positionM) < (p.thicknessM + o.thicknessM) / 2)) issues.push({ code: 'building-partition', severity: 'error', floorId: floor.id })
    }
    if (floor.walls?.some((w) => wallErrors(cfg, floor, w).length)) issues.push({ code: 'building-wall', severity: 'error', floorId: floor.id })
    if (floor.rooms?.some((r) => roomArea(r) <= 0 || r.x0 < -floor.dimensions.widthM / 2 || r.x1 > floor.dimensions.widthM / 2 || r.z0 < -floor.dimensions.depthM / 2 || r.z1 > floor.dimensions.depthM / 2)) issues.push({ code: 'building-room', severity: 'error', floorId: floor.id })
    if (index > 0 && floor.extension) issues.push({ code: 'building-engineering', severity: 'warning', floorId: floor.id })
  }
  for (const stair of building.stairs ?? []) {
    const g = stairGeometry(cfg, stair)
    if (g.errors.length) issues.push({ code: 'building-stair', severity: 'error', floorId: stair.fromFloorId })
    for (const id of [stair.fromFloorId, stair.toFloorId]) {
      const floor = building.floors.find((f) => f.id === id)
      const poly = floor && cabinFootprint(floor)?.polygon
      if (poly && !g.errors.length && !polygonContainsRect(poly, g.opening)) issues.push({ code: 'footprint-content', severity: 'error', floorId: id })
    }
  }
  if (placements.length > 1) issues.push({ code: 'building-engineering', severity: 'warning' })
  return { valid: !issues.some((i) => i.severity === 'error'), issues, openingIssues }
}

export const invalidOpeningCount = (report: ValidationReport): number => Object.keys(report.openingIssues).length
