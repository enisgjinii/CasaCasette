import { createDefaultConfig } from '@/data/defaults'
import type { CabinConfiguration, Opening } from '@/domain/cabin/types'

export function makeConfig(patch: {
  dimensions?: Partial<CabinConfiguration['dimensions']>
  roof?: Partial<CabinConfiguration['roof']>
  wallThicknessMm?: CabinConfiguration['wallThicknessMm']
  cornerJoint?: CabinConfiguration['cornerJoint']
  openings?: Opening[]
} = {}): CabinConfiguration {
  const base = createDefaultConfig()
  return {
    ...base,
    id: 'test',
    dimensions: { ...base.dimensions, ...patch.dimensions },
    roof: { ...base.roof, ...patch.roof },
    wallThicknessMm: patch.wallThicknessMm ?? base.wallThicknessMm,
    cornerJoint: patch.cornerJoint ?? base.cornerJoint,
    openings: patch.openings ?? base.openings,
  }
}

export const win = (id: string, wall: Opening['wall'], offsetM: number, over: Partial<Opening> = {}): Opening => ({
  id, kind: 'window', variant: 'window-standard', wall, widthM: 0.9, heightM: 1, offsetM, sillHeightM: 0.9, ...over,
})
export const door = (id: string, wall: Opening['wall'], offsetM: number, over: Partial<Opening> = {}): Opening => ({
  id, kind: 'door', variant: 'door-single', wall, widthM: 0.9, heightM: 2, offsetM, sillHeightM: 0, ...over,
})
