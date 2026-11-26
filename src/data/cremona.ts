import { createDefaultConfig } from '@/data/defaults'
import type { CabinConfiguration } from '@/domain/cabin/types'

export const CREMONA_PRODUCT_ID = 'casetta-cremona-1-5x2'

export const CREMONA_REFERENCE = {
  published: {
    widthMm: 1500, depthMm: 2000, eaveMm: 2000, ridgeMm: 2300,
    clearWidthMm: 1240, clearDepthMm: 1740,
    wallMm: 28, roofBoardMm: 20, floorMm: 20,
    frontOverhangMm: 400, sideOverhangMm: 200, roofAreaM2: 4.5,
    doorMm: { width: 770, height: 1770 },
    windowMm: { width: 600, height: 780 },
  },
  drawing: {
    clearWidthMm: 1244, clearDepthMm: 1744,
    foundationWidthMm: 1300, foundationDepthMm: 1800,
  },
} as const

/** Reproducible catalog seed. Location, window sill and unsupported assemblies are prototype approximations. */
export function createCremonaConfig(): CabinConfiguration {
  const base = createDefaultConfig()
  const { published: spec } = CREMONA_REFERENCE
  const m = (mm: number) => mm / 1000
  const pitchDeg = Math.atan2(spec.ridgeMm - spec.eaveMm, spec.widthMm / 2) * 180 / Math.PI
  return {
    ...base,
    id: CREMONA_PRODUCT_ID,
    name: 'Casetta Cremona 1,5×2',
    dimensions: { widthM: m(spec.widthMm), depthM: m(spec.depthMm), wallHeightM: m(spec.eaveMm) },
    wallThicknessMm: spec.wallMm,
    cornerJoint: 'protruding',
    roof: { ...base.roof, type: 'gable', pitchDeg, overhangM: m(spec.sideOverhangMm),
      frontOverhangM: m(spec.frontOverhangMm), boardThicknessM: m(spec.roofBoardMm) },
    finishes: { ...base.finishes, floorThicknessMm: 19, frame: 'white' },
    openings: [
      { id: 'cremona-door', kind: 'door', variant: 'door-single', wall: 'front',
        widthM: m(spec.doorMm.width), heightM: m(spec.doorMm.height), offsetM: m((spec.widthMm - spec.doorMm.width) / 2), sillHeightM: 0 },
      { id: 'cremona-window', kind: 'window', variant: 'window-standard', wall: 'left',
        widthM: m(spec.windowMm.width), heightM: m(spec.windowMm.height), offsetM: m((spec.depthMm - spec.windowMm.width) / 2), sillHeightM: 0.9 },
    ],
  }
}
