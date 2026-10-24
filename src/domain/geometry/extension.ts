import type { CabinConfiguration } from '@/domain/cabin/types'
import type { ExtensionConfig } from '@/domain/cabin/types'
import { wallToPlan } from './walls'

export interface ExtensionQuantities {
  deckAreaM2: number
  roofAreaM2: number
  railingLengthM: number
  postCount: number
}

/** Plan polygon (top-left origin, metres) of the deck footprint. */
export function extensionPlanPoints(cfg: CabinConfiguration, ext: ExtensionConfig): [number, number][] {
  const pts: [number, number][] = []
  for (const u of [ext.offsetM, ext.offsetM + ext.widthM]) {
    for (const d of [0, ext.depthM]) {
      pts.push(planPointOf(cfg, ext.wall, u, d))
    }
  }
  // return as rectangle in a stable order
  return [
    planPointOf(cfg, ext.wall, ext.offsetM, 0),
    planPointOf(cfg, ext.wall, ext.offsetM + ext.widthM, 0),
    planPointOf(cfg, ext.wall, ext.offsetM + ext.widthM, ext.depthM),
    planPointOf(cfg, ext.wall, ext.offsetM, ext.depthM),
  ]
}

function planPointOf(cfg: CabinConfiguration, wall: ExtensionConfig['wall'], u: number, dOut: number): [number, number] {
  const [x, z] = wallToPlan(cfg, wall, u, dOut)
  return [x + cfg.dimensions.widthM / 2, z + cfg.dimensions.depthM / 2]
}

/** Axis-aligned bounds of the extension in cabin-centred plan coordinates (metres). */
export function extensionPlanBounds(cfg: CabinConfiguration, ext: ExtensionConfig): { minX: number; maxX: number; minZ: number; maxZ: number } {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (const pt of extensionPlanPoints(cfg, ext)) {
    const [x, z] = pt
    const cx = x - cfg.dimensions.widthM / 2
    const cz = z - cfg.dimensions.depthM / 2
    minX = Math.min(minX, cx); maxX = Math.max(maxX, cx)
    minZ = Math.min(minZ, cz); maxZ = Math.max(maxZ, cz)
  }
  return { minX, maxX, minZ, maxZ }
}

export function extensionQuantities(_cfg: CabinConfiguration, ext: ExtensionConfig): ExtensionQuantities {
  const deckAreaM2 = ext.widthM * ext.depthM
  const roofAreaM2 = ext.covered ? ext.widthM * ext.depthM / Math.cos((ext.roofPitchDeg * Math.PI) / 180) : 0
  const railingLengthM = ext.railing.enabled ? ext.widthM + 2 * ext.depthM : 0
  return { deckAreaM2, roofAreaM2, railingLengthM, postCount: ext.postCount }
}
