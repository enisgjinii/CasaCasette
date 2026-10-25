import { createDefaultConfig } from './defaults'
import { addFloor, levelsOf, projectFloor, switchFloor, syncActiveFloor } from '@/domain/building/levels'
import type { CabinConfiguration, Staircase } from '@/domain/cabin/types'
import { newId } from '@/lib/id'

/** Concept templates are assembled through the same floor operations used by the editor. */
export function createBuildingTemplate(count: 2 | 3, name: string): CabinConfiguration {
  let config = projectFloor({ ...createDefaultConfig(), name,
    dimensions: { widthM: 8, depthM: 7, wallHeightM: 2.4 },
    partitions: [{ id: newId('partition'), axis: 'x', positionM: 0, thicknessM: 0.1,
      door: { id: newId('door'), positionM: 1.8, widthM: 0.85, heightM: 2.05 } }],
  })
  config = syncActiveFloor(config)
  for (let i = 1; i < count; i++) {
    config = addFloor(config, true)
    config = syncActiveFloor({ ...config, openings: config.openings.filter((o) => o.kind === 'window') })
  }
  const building = levelsOf(config)
  const stairs: Staircase[] = building.floors.slice(0, -1).map((floor, index) => ({
    id: newId('stair'), fromFloorId: floor.id, toFloorId: building.floors[index + 1]!.id,
    type: 'u', xM: index === 0 ? -3.6 : 0.4, zM: -3.1, rotation: 0, widthM: 0.9,
    treadM: 0.26, steps: 16, landingM: 0.9, railing: true, material: 'wood',
  }))
  config = { ...config, building: { ...building, stairs } }
  return switchFloor(config, building.floors[0]!.id)
}
