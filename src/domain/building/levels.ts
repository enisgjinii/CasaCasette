import type { BuildingFloor, BuildingLevels, CabinConfiguration } from '@/domain/cabin/types'
import { detectRooms } from './rooms'
import { cloneWalls } from './drawnWalls'
import { cloneFurniture, reseatFurniture } from '@/domain/furniture/furniture'
import { newId } from '@/lib/id'

/** This configurator's supported editing scope is one floor. */
export const MAX_FLOORS = 1

/** Extract only floor-owned data. No nested cabins, duplicate roofs or project identities. */
export function floorData(config: Pick<CabinConfiguration, 'dimensions' | 'wallThicknessMm' | 'cornerJoint' | 'openings' | 'finishes' | 'extension' | 'partitions' | 'rooms' | 'furniture' | 'walls' | 'footprint'>): Omit<BuildingFloor, 'id' | 'name' | 'visible' | 'slabThicknessM'> {
  return {
    dimensions: config.dimensions, wallThicknessMm: config.wallThicknessMm,
    cornerJoint: config.cornerJoint, openings: config.openings,
    finishes: config.finishes, extension: config.extension, partitions: config.partitions, rooms: config.rooms, furniture: config.furniture, walls: config.walls, footprint: config.footprint,
  }
}

export function levelsOf(config: CabinConfiguration): BuildingLevels {
  return config.building ?? {
    activeFloorId: `${config.id}:ground`,
    floors: [{ ...floorData(config), id: `${config.id}:ground`, name: '', visible: true, slabThicknessM: 0.2 }],
  }
}

/** The flat fields are a compatibility projection consumed by the existing single-floor editor. */
export function projectFloor(config: CabinConfiguration, building = levelsOf(config)): CabinConfiguration {
  const floor = building.floors.find((f) => f.id === building.activeFloorId)
  if (!floor) throw new Error('Active floor does not exist')
  return { ...config, ...floorData(floor), building, flatCeiling: building.floors.at(-1)?.id !== floor.id }
}

/** Reduce a loaded project to its ground floor for this single-floor product. */
export function singleFloor(config: CabinConfiguration): CabinConfiguration {
  const building = levelsOf(config)
  const floor = building.floors[0]!
  return projectFloor(config, { activeFloorId: floor.id, floors: [floor] })
}

/** Called after legacy editor operations, before history/persistence. */
export function syncActiveFloor(config: CabinConfiguration): CabinConfiguration {
  const building = levelsOf(config)
  const floors = building.floors.map((f) => {
    if (f.id !== building.activeFloorId) return f
    const next = { ...f, ...floorData(config) }
    return { ...next, rooms: next.partitions?.length ? detectRooms(next) : next.rooms, furniture: reseatFurniture(next) }
  })
  return projectFloor(config, { ...building, floors })
}

export function switchFloor(config: CabinConfiguration, id: string): CabinConfiguration {
  const building = levelsOf(config)
  if (!building.floors.some((f) => f.id === id) || id === building.activeFloorId) return config
  return projectFloor(config, { ...building, activeFloorId: id })
}

export function addFloor(config: CabinConfiguration, duplicate = false): CabinConfiguration {
  const building = levelsOf(config)
  if (building.floors.length >= MAX_FLOORS) return config
  const source = building.floors.find((f) => f.id === building.activeFloorId)!
  const floor: BuildingFloor = {
    ...structuredClone(source), id: newId('floor'), name: '', visible: true,
    openings: duplicate ? source.openings.map((o) => ({ ...o, id: newId('op') })) : [],
    // Upper attachments require an explicit structural design; never clone a ground veranda upstairs.
    extension: undefined,
    partitions: duplicate ? source.partitions?.map((p) => ({ ...p, id: newId('partition'), door: p.door ? { ...p.door, id: newId('door') } : undefined })) : [],
    rooms: [],
    furniture: duplicate ? cloneFurniture(source.furniture) : [],
    walls: duplicate ? cloneWalls(source.walls) : [],
  }
  floor.rooms = floor.partitions?.length ? detectRooms(floor) : []
  return projectFloor(config, { ...building, activeFloorId: floor.id, floors: [...building.floors, floor] })
}

export function removeFloor(config: CabinConfiguration, id: string): CabinConfiguration {
  const building = levelsOf(config)
  if (building.floors.length <= 1 || !building.floors.some((f) => f.id === id)) return config
  const index = building.floors.findIndex((f) => f.id === id)
  const floors = building.floors.filter((f) => f.id !== id)
  const activeFloorId = building.activeFloorId === id ? floors[Math.max(0, index - 1)]!.id : building.activeFloorId
  return projectFloor(config, { ...building, activeFloorId, floors, stairs: building.stairs?.filter((s) => s.fromFloorId !== id && s.toFloorId !== id) })
}

export function updateFloor(config: CabinConfiguration, id: string, patch: Partial<Pick<BuildingFloor, 'name' | 'visible' | 'slabThicknessM'>>): CabinConfiguration {
  if (patch.slabThicknessM !== undefined && (!Number.isFinite(patch.slabThicknessM) || patch.slabThicknessM < 0.08 || patch.slabThicknessM > 0.5)) return config
  const building = levelsOf(config)
  return projectFloor(config, { ...building, floors: building.floors.map((f) => f.id === id ? { ...f, ...patch, name: (patch.name ?? f.name).slice(0, 80) } : f) })
}

export interface FloorPlacement {
  floor: BuildingFloor
  elevationM: number
  ceilingM: number
  topmost: boolean
}

/** Slab belongs to the level above, extending down from its finished floor elevation. */
export function floorPlacements(config: CabinConfiguration): FloorPlacement[] {
  let elevationM = 0
  const floors = levelsOf(config).floors
  return floors.map((floor, i) => {
    if (i > 0) elevationM += floors[i - 1]!.dimensions.wallHeightM + floor.slabThicknessM
    return { floor, elevationM, ceilingM: elevationM + floor.dimensions.wallHeightM, topmost: i === floors.length - 1 }
  })
}

/** A geometry adapter only. Its roof stays on the building, and intermediate profiles are horizontal. */
export function floorConfig(config: CabinConfiguration, floor: BuildingFloor, topmost: boolean): CabinConfiguration {
  return { ...config, ...floorData(floor), building: undefined, flatCeiling: !topmost }
}
