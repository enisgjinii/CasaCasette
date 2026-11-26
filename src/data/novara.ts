import { createDefaultConfig } from '@/data/defaults'
import type { CabinConfiguration } from '@/domain/cabin/types'

export const NOVARA_PRODUCT_ID = 'casetta-novara-1-5x1-2'

/**
 * Figures from the public product page (casacasette.it/casetta-novara-1-5x1-2/), read November 2026.
 * The page lists no window and no bathroom fittings: those follow the product photos and are demo additions.
 */
export const NOVARA_REFERENCE = {
  sourceUrl: 'https://www.casacasette.it/casetta-novara-1-5x1-2/',
  published: {
    frontWidthMm: 1200, depthMm: 1500, eaveMm: 2050, ridgeMm: 2250,
    wallMm: 28, roofBoardMm: 20, floorMm: 20, overhangMm: 200,
    doorMm: { width: 770, height: 1770 },
  },
} as const

export function createNovaraConfig(): CabinConfiguration {
  const base = createDefaultConfig()
  const { published: spec } = NOVARA_REFERENCE
  const m = (mm: number) => mm / 1000
  return {
    ...base,
    id: NOVARA_PRODUCT_ID,
    name: 'Casetta Novara 1,5×1,2',
    dimensions: { widthM: m(spec.frontWidthMm), depthM: m(spec.depthMm), wallHeightM: m(spec.eaveMm) },
    wallThicknessMm: spec.wallMm,
    cornerJoint: 'protruding',
    roof: { ...base.roof, type: 'gable', pitchDeg: Math.atan2(spec.ridgeMm - spec.eaveMm, spec.frontWidthMm / 2) * 180 / Math.PI,
      overhangM: m(spec.overhangMm), frontOverhangM: 0.3, boardThicknessM: m(spec.roofBoardMm) },
    finishes: { ...base.finishes, floorThicknessMm: 19, frame: 'natural' },
    openings: [
      { id: 'novara-door', kind: 'door', variant: 'door-panelled', wall: 'front',
        widthM: m(spec.doorMm.width), heightM: m(spec.doorMm.height), offsetM: m((spec.frontWidthMm - spec.doorMm.width) / 2), sillHeightM: 0 },
      { id: 'novara-window', kind: 'window', variant: 'window-grid', wall: 'left', widthM: 0.6, heightM: 0.8, offsetM: 0.45, sillHeightM: 0.95 },
    ],
    furniture: [
      { id: 'novara-toilet', kind: 'toilet', xM: -0.15, zM: -0.35, rotation: 0 },
      { id: 'novara-sink', kind: 'sink', xM: 0.35, zM: 0.25, rotation: 90 },
      { id: 'novara-basket', kind: 'basket', xM: 0.35, zM: -0.55, rotation: 0 },
      { id: 'novara-plant', kind: 'plant', xM: -0.4, zM: 0.25, rotation: 0 },
    ],
  }
}
