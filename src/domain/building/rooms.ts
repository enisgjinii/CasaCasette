import type { BuildingFloor, Room } from '@/domain/cabin/types'

/** Exact cell decomposition for full-span orthogonal partitions only. No arbitrary planar inference. */
export function detectRooms(floor: BuildingFloor): Room[] {
  const t = floor.wallThicknessMm / 1000
  const { widthM: w, depthM: d } = floor.dimensions
  const edges = (axis: 'x' | 'z', span: number) => [
    { at: -span / 2, thickness: t * 2, id: 'start' },
    ...(floor.partitions ?? []).filter((p) => p.axis === axis).map((p) => ({ at: p.positionM, thickness: p.thicknessM, id: p.id })),
    { at: span / 2, thickness: t * 2, id: 'end' },
  ].sort((a, b) => a.at - b.at)
  const xs = edges('x', w)
  const zs = edges('z', d)
  const rooms: Room[] = []
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const a = xs[i]!, b = xs[i + 1]!, c = zs[j]!, e = zs[j + 1]!
    const id = `${floor.id}:room:${a.id}:${c.id}`
    const prev = floor.rooms?.find((r) => r.id === id)
    rooms.push({ id, name: prev?.name ?? '', material: prev?.material ?? 'wood',
      x0: a.at + a.thickness / 2, x1: b.at - b.thickness / 2,
      z0: c.at + c.thickness / 2, z1: e.at - e.thickness / 2 })
  }
  return rooms
}

export const roomArea = (r: Room) => Math.max(0, r.x1 - r.x0) * Math.max(0, r.z1 - r.z0)
