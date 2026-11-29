import { caravanShelter } from './shelter'
import { cabinFootprint, slabRects, wallSegments, wallsOf } from '@/domain/footprint/segments'
import { rectArea, stairGeometry } from '@/domain/building/stairs'
import { floorConfig, floorPlacements } from '@/domain/building/levels'
import type { CabinConfiguration, OpeningVariant, WallId } from '@/domain/cabin/types'
import { WALL_IDS } from '@/domain/cabin/types'
import { gutterLength, roofRise, roofSurfaceArea, totalHeight } from './roofs'
import { resolveHoles, wallHoles } from './openings'
import { profileArea, wallLength, wallTopProfile } from './walls'
import { extensionQuantities } from './extension'

export interface WallQuantities {
  lengthM: number
  grossAreaM2: number
  openingsAreaM2: number
  netAreaM2: number
}

export interface CabinQuantities {
  floorDeckAreaM2?: number
  partitionVolumeM3?: number
  stairTimberAreaM2?: number
  intermediateSlabVolumeM3?: number
  perimeterM: number
  floorAreaM2: number
  walls: Record<WallId, WallQuantities>
  grossWallAreaM2: number
  openingsAreaM2: number
  netWallAreaM2: number
  wallVolumeM3: number
  roofSurfaceAreaM2: number
  roofRiseM: number
  totalHeightM: number
  gutterLengthM: number
  doorCount: number
  windowCount: number
  openingCount: number
  openingsByVariant: Record<OpeningVariant, { count: number; areaM2: number }>
  extension?: import('./extension').ExtensionQuantities
}

/** Derived material quantities. Pure and deterministic. */
export function calculateQuantities(cfg: CabinConfiguration): CabinQuantities {
  if (cfg.building && cfg.building.floors.length > 1) {
    const placements = floorPlacements(cfg)
    const parts = placements.map(({ floor, topmost }) => calculateQuantities(floorConfig(cfg, floor, topmost)))
    const top = parts.at(-1)!
    const sum = (key: 'perimeterM' | 'floorAreaM2' | 'grossWallAreaM2' | 'openingsAreaM2' | 'netWallAreaM2' | 'wallVolumeM3' | 'doorCount' | 'windowCount' | 'openingCount') => parts.reduce((s, q) => s + q[key], 0)
    const openingsByVariant: CabinQuantities['openingsByVariant'] = {}
    for (const part of parts) for (const [key, value] of Object.entries(part.openingsByVariant)) {
      const existing = openingsByVariant[key] ??= { count: 0, areaM2: 0 }
      existing.count += value.count
      existing.areaM2 += value.areaM2
    }
    const intermediateSlabVolumeM3 = placements.slice(1).reduce((sum, { floor }) => {
      const holes = (cfg.building!.stairs ?? []).filter((s) => s.toFloorId === floor.id).map((s) => stairGeometry(cfg, s)).filter((g) => !g.errors.length).map((g) => g.opening)
      const pieces = slabRects(floor, holes)
      return sum + pieces.reduce((s, r) => s + rectArea(r), 0) * floor.slabThicknessM
    }, 0)
    return { ...top, intermediateSlabVolumeM3, partitionVolumeM3: parts.reduce((s, q) => s + (q.partitionVolumeM3 ?? 0), 0), perimeterM: sum('perimeterM'), floorAreaM2: sum('floorAreaM2'),
      grossWallAreaM2: sum('grossWallAreaM2'), openingsAreaM2: sum('openingsAreaM2'), netWallAreaM2: sum('netWallAreaM2'),
      wallVolumeM3: sum('wallVolumeM3'), doorCount: sum('doorCount'), windowCount: sum('windowCount'), openingCount: sum('openingCount'),
      totalHeightM: placements.at(-1)!.elevationM + top.totalHeightM, openingsByVariant,
    }
  }
  const { widthM: W, depthM: D } = cfg.dimensions
  const walls = {} as Record<WallId, WallQuantities>
  const footprint = cabinFootprint(cfg)
  const all: WallQuantities[] = []
  if (footprint) {
    // One run per footprint edge. Per-wall figures aggregate the runs on each bounding-box wall; faces created
    // by the footprint (inside corners) count only in the totals.
    for (const wall of wallsOf(cfg)) walls[wall] = { lengthM: 0, grossAreaM2: 0, openingsAreaM2: 0, netAreaM2: 0 }
    for (const run of wallSegments(cfg)) {
      const profile = wallTopProfile(cfg, run.wall ?? 'front', false, run)
      const gross = profileArea(profile, 0, run.length)
      const holes = resolveHoles(cfg, run.wall, profile, run)
      const openings = holes.reduce((s, h) => s + (h.u1 - h.u0) * (h.v1 - h.v0), 0)
      const q = { lengthM: run.length, grossAreaM2: gross, openingsAreaM2: openings, netAreaM2: Math.max(0, gross - openings) }
      all.push(q)
      if (run.wall) {
        const w = walls[run.wall]
        w.lengthM += q.lengthM; w.grossAreaM2 += q.grossAreaM2; w.openingsAreaM2 += q.openingsAreaM2; w.netAreaM2 += q.netAreaM2
      }
    }
  } else {
    for (const wall of WALL_IDS) {
      if (cfg.carport || (cfg.openFront && wall === 'front')) {
        walls[wall] = { lengthM: 0, grossAreaM2: 0, openingsAreaM2: 0, netAreaM2: 0 }
        all.push(walls[wall])
        continue
      }
      const L = wallLength(cfg, wall)
      const profile = wallTopProfile(cfg, wall, false)
      const gross = profileArea(profile, 0, L)
      const holes = wallHoles(cfg, wall, false)
      const openings = holes.reduce((s, h) => s + (h.u1 - h.u0) * (h.v1 - h.v0), 0)
      walls[wall] = {
        lengthM: L,
        grossAreaM2: gross,
        openingsAreaM2: openings,
        netAreaM2: Math.max(0, gross - openings),
      }
      all.push(walls[wall])
    }
  }
  const sum = (f: (w: WallQuantities) => number) => all.reduce((s, w) => s + f(w), 0)
  const net = sum((w) => w.netAreaM2)

  const openingsByVariant: Record<OpeningVariant, { count: number; areaM2: number }> = {}
  for (const o of cfg.openings) {
    const entry = (openingsByVariant[o.variant] ??= { count: 0, areaM2: 0 })
    entry.count += 1
    entry.areaM2 += o.widthM * o.heightM
  }

  const caravan = caravanShelter(cfg)
  const extension = cfg.extension ? extensionQuantities(cfg, cfg.extension) : undefined

  return {
    partitionVolumeM3: (cfg.walls ?? []).reduce((sum, w) => sum + (Math.hypot(w.x1 - w.x0, w.z1 - w.z0) * cfg.dimensions.wallHeightM - (w.openings ?? []).reduce((a, o) => a + o.widthM * o.heightM, 0)) * w.thicknessM, 0) + (cfg.partitions ?? []).reduce((sum, p) => {
      const span = (p.axis === 'x' ? D : W) - 2 * cfg.wallThicknessMm / 1000
      const crosses = (cfg.partitions ?? []).filter((o) => o.axis !== p.axis).reduce((s, o) => s + o.thicknessM, 0)
      return sum + Math.max(0, (span - crosses / 2) * p.thicknessM * cfg.dimensions.wallHeightM - (p.door ? p.door.widthM * p.door.heightM * p.thicknessM : 0))
    }, 0),
    floorDeckAreaM2: cfg.carport || cfg.bareFloor ? 0 : undefined,
    perimeterM: footprint?.perimeterM ?? 2 * (W + D),
    floorAreaM2: footprint?.areaM2 ?? W * D,
    walls,
    grossWallAreaM2: sum((w) => w.grossAreaM2),
    openingsAreaM2: sum((w) => w.openingsAreaM2),
    netWallAreaM2: net,
    wallVolumeM3: net * (cfg.wallThicknessMm / 1000),
    roofSurfaceAreaM2: roofSurfaceArea(cfg) + (caravan ? roofSurfaceArea(caravan.bay) : 0),
    roofRiseM: roofRise(cfg),
    totalHeightM: totalHeight(cfg),
    gutterLengthM: gutterLength(cfg),
    doorCount: cfg.openings.filter((o) => o.kind === 'door').length,
    windowCount: cfg.openings.filter((o) => o.kind === 'window').length,
    openingCount: cfg.openings.length,
    openingsByVariant,
    extension,
  }
}
