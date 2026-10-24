import type { CabinConfiguration, OpeningVariant, WallId } from '@/domain/cabin/types'
import { WALL_IDS } from '@/domain/cabin/types'
import { gutterLength, roofRise, roofSurfaceArea, totalHeight } from './roofs'
import { wallHoles } from './openings'
import { profileArea, wallLength, wallTopProfile } from './walls'
import { extensionQuantities } from './extension'

export interface WallQuantities {
  lengthM: number
  grossAreaM2: number
  openingsAreaM2: number
  netAreaM2: number
}

export interface CabinQuantities {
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
  const { widthM: W, depthM: D } = cfg.dimensions
  const walls = {} as Record<WallId, WallQuantities>
  for (const wall of WALL_IDS) {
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
  }
  const sum = (f: (w: WallQuantities) => number) => WALL_IDS.reduce((s, id) => s + f(walls[id]), 0)
  const net = sum((w) => w.netAreaM2)

  const openingsByVariant: Record<OpeningVariant, { count: number; areaM2: number }> = {}
  for (const o of cfg.openings) {
    const entry = (openingsByVariant[o.variant] ??= { count: 0, areaM2: 0 })
    entry.count += 1
    entry.areaM2 += o.widthM * o.heightM
  }

  const extension = cfg.extension ? extensionQuantities(cfg, cfg.extension) : undefined

  return {
    perimeterM: 2 * (W + D),
    floorAreaM2: W * D,
    walls,
    grossWallAreaM2: sum((w) => w.grossAreaM2),
    openingsAreaM2: sum((w) => w.openingsAreaM2),
    netWallAreaM2: net,
    wallVolumeM3: net * (cfg.wallThicknessMm / 1000),
    roofSurfaceAreaM2: roofSurfaceArea(cfg),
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
