import { CABIN_SCHEMA_VERSION, type CabinConfiguration } from '@/domain/cabin/types'
import { presetOf } from '@/data/openingCatalog'
import { newId } from '@/lib/id'

export function createDefaultConfig(): CabinConfiguration {
  const door = presetOf('door-single')
  const win = presetOf('naujas-3')
  return {
    schemaVersion: CABIN_SCHEMA_VERSION,
    id: newId('prj'),
    name: 'Casetta Giardino',
    dimensions: { widthM: 5, depthM: 4, wallHeightM: 2.4 },
    wallThicknessMm: 45,
    cornerJoint: 'protruding',
    roof: { type: 'gable', pitchDeg: 22, overhangM: 0.4, covering: 'timber', highSide: 'back' },
    openings: [
      { id: newId('op'), kind: 'door', variant: door.variant, wall: 'front', widthM: door.widthM, heightM: door.heightM, offsetM: 0.8, sillHeightM: 0 },
      { id: newId('op'), kind: 'window', variant: win.variant, wall: 'front', widthM: win.widthM, heightM: win.heightM, offsetM: 3.2, sillHeightM: win.sillHeightM },
      { id: newId('op'), kind: 'window', variant: win.variant, wall: 'right', widthM: win.widthM, heightM: win.heightM, offsetM: 1.55, sillHeightM: win.sillHeightM },
    ],
    finishes: { glazing: 'double', floorThicknessMm: 28, woodTone: 'natural', frame: 'natural', glassTint: 'clear' },
    accessories: { woodTreatment: false, gutters: false, installation: false },
  }
}
