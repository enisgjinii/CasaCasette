import { createDefaultConfig } from '@/data/defaults'
import type { CabinConfiguration } from '@/domain/cabin/types'

export const BAMBINI_PRODUCT_ID = 'casetta-per-bambini-182x254'

/** Figures as shown on the public product page (casacasette.it, "Casetta per bambini 182x254"). */
export const BAMBINI_REFERENCE = {
  published: {
    widthMm: 1820, depthMm: 1820, verandaMm: 720, eaveMm: 1500, ridgeMm: 1900,
    wallMm: 28, roofBoardMm: 20, floorMm: 20, sideOverhangMm: 250,
    doorMm: { width: 600, height: 1240 },
    windowMm: { width: 480, height: 480 },
  },
} as const

export function createBambiniConfig(): CabinConfiguration {
  const base = createDefaultConfig()
  const { published: spec } = BAMBINI_REFERENCE
  const m = (mm: number) => mm / 1000
  return {
    ...base,
    id: BAMBINI_PRODUCT_ID,
    name: 'Casetta per bambini 182×254',
    dimensions: { widthM: m(spec.widthMm), depthM: m(spec.depthMm), wallHeightM: m(spec.eaveMm) },
    wallThicknessMm: spec.wallMm,
    cornerJoint: 'protruding',
    roof: { ...base.roof, type: 'gable', covering: 'shingles-red', boardThicknessM: m(spec.roofBoardMm),
      pitchDeg: Math.atan2(spec.ridgeMm - spec.eaveMm, spec.widthMm / 2) * 180 / Math.PI,
      // The main roof runs out over the veranda, a little past its edge.
      overhangM: m(spec.sideOverhangMm), frontOverhangM: 0.9 },
    finishes: { ...base.finishes, floorThicknessMm: 19, woodTone: 'honey', frame: 'natural' },
    openings: [
      { id: 'bambini-door', kind: 'door', variant: 'door-playhouse', wall: 'front',
        widthM: m(spec.doorMm.width), heightM: m(spec.doorMm.height), offsetM: m((spec.widthMm - spec.doorMm.width) / 2), sillHeightM: 0 },
      { id: 'bambini-window', kind: 'window', variant: 'window-playhouse', wall: 'left',
        widthM: m(spec.windowMm.width), heightM: m(spec.windowMm.height), offsetM: m((spec.depthMm - spec.windowMm.width) / 2), sillHeightM: 0.7 },
    ],
    extension: {
      id: 'bambini-veranda', type: 'veranda', wall: 'front', offsetM: 0, widthM: m(spec.widthMm), depthM: m(spec.verandaMm),
      deckElevationM: 0, deckThicknessM: 0.05, covered: false, roofStyle: 'none', roofPitchDeg: 0,
      roofCovering: 'shingles-red', roofIndependent: false, postCount: 2,
      railing: { enabled: true, heightM: 0.6, entryGapM: 0.8, style: 'logs' },
    },
  }
}
