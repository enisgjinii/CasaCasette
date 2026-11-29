import { newId } from '@/lib/id'
import type { BuildingFloor, FurnitureItem, Room } from '@/domain/cabin/types'
import { furnitureDefinition } from './catalog'
import { normalizeHeading, rotatedFootprint } from '@/domain/geometry/rotation'

export const MAX_FURNITURE_PER_FLOOR = 60

type FloorShape = Pick<BuildingFloor, 'dimensions' | 'wallThicknessMm' | 'rooms'>

/** Axis-aligned footprint half-extents after rotation. */
export function footprintHalf(item: Pick<FurnitureItem, 'kind' | 'rotation'>): [number, number] {
  const def = furnitureDefinition(item.kind)
  if (!def) return [0, 0]
  return rotatedFootprint(def.widthM / 2, def.depthM / 2, item.rotation)
}

/** Clamp the item centre so its whole footprint stays inside the interior of the floor. */
export function clampToFloor(floor: FloorShape, item: FurnitureItem, stepM = 0.05): FurnitureItem {
  const t = floor.wallThicknessMm / 1000
  const [hx, hz] = footprintHalf(item)
  const mx = floor.dimensions.widthM / 2 - t - hx
  const mz = floor.dimensions.depthM / 2 - t - hz
  const snap = (v: number) => Math.round(Math.round(v / stepM) * stepM * 100) / 100
  return {
    ...item,
    xM: Math.max(-Math.max(mx, 0), Math.min(Math.max(mx, 0), snap(item.xM))),
    zM: Math.max(-Math.max(mz, 0), Math.min(Math.max(mz, 0), snap(item.zM))),
  }
}

/** The room whose bounds contain the item centre; furniture belongs to rooms by position, never by a stale reference. */
export function roomOf(floor: Pick<BuildingFloor, 'rooms'>, item: Pick<FurnitureItem, 'xM' | 'zM'>): Room | undefined {
  return floor.rooms?.find((r) => item.xM >= r.x0 && item.xM <= r.x1 && item.zM >= r.z0 && item.zM <= r.z1)
}

export function createFurniture(floor: FloorShape & Pick<BuildingFloor, 'furniture'>, kind: string, at?: { xM: number; zM: number }): FurnitureItem | null {
  if (!furnitureDefinition(kind) || (floor.furniture?.length ?? 0) >= MAX_FURNITURE_PER_FLOOR) return null
  const room = floor.rooms?.[0]
  const centre = at ?? (room ? { xM: (room.x0 + room.x1) / 2, zM: (room.z0 + room.z1) / 2 } : { xM: 0, zM: 0 })
  // Offset new items so repeated placement does not stack exact duplicates.
  const n = floor.furniture?.length ?? 0
  const raw: FurnitureItem = { id: newId('furniture'), kind, xM: centre.xM + (n % 4) * 0.2, zM: centre.zM + (n % 4) * 0.2, rotation: 0 }
  return clampToFloor(floor, raw)
}

export function duplicateFurniture(floor: FloorShape, item: FurnitureItem): FurnitureItem {
  return clampToFloor(floor, { ...item, id: newId('furniture'), xM: item.xM + 0.3, zM: item.zM + 0.3 })
}

export const rotateFurniture = (item: FurnitureItem): FurnitureItem =>
  ({ ...item, rotation: normalizeHeading(item.rotation + 90) })

/** Ids are regenerated when a floor is duplicated so entities never collide across floors. */
export const cloneFurniture = (items: readonly FurnitureItem[] | undefined): FurnitureItem[] =>
  (items ?? []).map((i) => ({ ...i, id: newId('furniture') }))

/** Re-seat items after the floor is resized so nothing is left outside the walls. */
export const reseatFurniture = (floor: FloorShape & Pick<BuildingFloor, 'furniture'>): FurnitureItem[] | undefined =>
  floor.furniture?.map((i) => clampToFloor(floor, i))
