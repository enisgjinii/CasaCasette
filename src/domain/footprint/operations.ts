import { levelsOf, projectFloor, syncActiveFloor } from '@/domain/building/levels'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { fitFootprint, type FootprintSpec } from './footprint'

export type FootprintBlock = 'size' | 'partitions' | 'extension'

/**
 * Sets (or clears, with `undefined`) the footprint of every floor, since stacked floors share one outline.
 * Full-span interior walls and terraces are not supported on non-rectangular outlines, so the change is refused
 * rather than silently dropping them. A gable roof becomes mono-pitch (the only supported roof on footprints).
 */
export function applyFootprint(config: CabinConfiguration, spec: FootprintSpec | undefined): { config: CabinConfiguration; roofChanged: boolean } | { error: FootprintBlock } {
  const synced = syncActiveFloor(config)
  const building = levelsOf(synced)
  if (!spec) {
    return { config: projectFloor(synced, { ...building, floors: building.floors.map((f) => ({ ...f, footprint: undefined })) }), roofChanged: false }
  }
  const floors = []
  for (const floor of building.floors) {
    if (floor.partitions?.length) return { error: 'partitions' }
    if (floor.extension) return { error: 'extension' }
    const fitted = fitFootprint(spec, floor.dimensions.widthM, floor.dimensions.depthM)
    if (!fitted) return { error: 'size' }
    floors.push({ ...floor, footprint: fitted })
  }
  const roofChanged = synced.roof.type !== 'mono'
  const next = roofChanged ? { ...synced, roof: { ...synced.roof, type: 'mono' as const } } : synced
  return { config: projectFloor(next, { ...building, floors }), roofChanged }
}
