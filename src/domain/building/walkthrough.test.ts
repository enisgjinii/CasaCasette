import { describe, expect, it } from 'vitest'
import { createDefaultConfig } from '@/data/defaults'
import { addFloor, levelsOf, projectFloor, syncActiveFloor, switchFloor } from './levels'
import { EYE_HEIGHT_M, eyeY, isWalkable, moveWalker, spawnPoint, stairAvailable, climbStair } from './walkthrough'
import { stairGeometry } from './stairs'
import type { CabinConfiguration, Staircase } from '@/domain/cabin/types'

const base = () => projectFloor(createDefaultConfig())

function twoFloorsWithStair(): CabinConfiguration {
  let c = base()
  const groundId = levelsOf(c).activeFloorId
  c = addFloor(c)
  const upperId = levelsOf(c).activeFloorId
  const stair: Staircase = { id: 's1', fromFloorId: groundId, toFloorId: upperId, type: 'u', xM: 0, zM: 0, rotation: 0, widthM: 0.9, treadM: 0.26, steps: 16, landingM: 0.9, railing: true, material: 'wood' }
  const building = levelsOf(c)
  // Find a valid placement the same way the editor does.
  for (let x = -2; x < 2; x += 0.2) for (let z = -1.8; z < 1.8; z += 0.2) {
    const candidate = { ...stair, xM: Math.round(x * 10) / 10, zM: Math.round(z * 10) / 10 }
    if (!stairGeometry(c, candidate).errors.length) return switchFloor({ ...c, building: { ...building, stairs: [candidate] } }, groundId)
  }
  throw new Error('no stair placement')
}

describe('walkthrough', () => {
  it('keeps the walker inside the exterior walls', () => {
    const c = base()
    const id = levelsOf(c).activeFloorId
    const start = spawnPoint(c, id)!
    const out = moveWalker(c, start, 100, 100)
    expect(isWalkable(c, id, out.x, out.z)).toBe(true)
    expect(Math.abs(out.x)).toBeLessThan(c.dimensions.widthM / 2)
  })

  it('blocks solid interior walls but allows passage through a doorway, and slides along walls', () => {
    let c = base()
    c = syncActiveFloor({ ...c, partitions: [{ id: 'p', axis: 'x', positionM: 0, thicknessM: 0.1, door: { id: 'd', positionM: 1, widthM: 1, heightM: 2 } }] })
    const id = levelsOf(c).activeFloorId
    expect(isWalkable(c, id, 0, -1)).toBe(false)
    expect(isWalkable(c, id, 0, 1)).toBe(true)
    const slid = moveWalker(c, { floorId: id, x: -0.4, z: -1 }, 0.5, 0.3)
    expect(slid.x).toBe(-0.4)
    expect(slid.z).toBeCloseTo(-0.7)
  })

  it('blocks furniture footprints', () => {
    const c = syncActiveFloor({ ...base(), furniture: [{ id: 'f', kind: 'sofa', xM: 0, zM: 0, rotation: 0 }] })
    expect(isWalkable(c, levelsOf(c).activeFloorId, 0, 0)).toBe(false)
  })

  it('spawns on a free spot', () => {
    const c = syncActiveFloor({ ...base(), furniture: [{ id: 'f', kind: 'sofa', xM: 0, zM: 0, rotation: 0 }] })
    const id = levelsOf(c).activeFloorId
    const s = spawnPoint(c, id)!
    expect(isWalkable(c, id, s.x, s.z)).toBe(true)
  })

  it('uses stairs explicitly in both directions and never lands in the slab opening', () => {
    const c = twoFloorsWithStair()
    const { floors, stairs } = levelsOf(c) as { floors: { id: string }[]; stairs: Staircase[] }
    const g = stairGeometry(c, stairs[0]!)
    const mx = (g.opening.x0 + g.opening.x1) / 2, mz = (g.opening.z0 + g.opening.z1) / 2
    const nearStair = [[g.opening.x0 - 0.4, mz], [g.opening.x1 + 0.4, mz], [mx, g.opening.z0 - 0.4], [mx, g.opening.z1 + 0.4]]
      .map(([x, z]) => ({ floorId: floors[0]!.id, x: x!, z: z! })).find((w) => isWalkable(c, w.floorId, w.x, w.z))!
    expect(isWalkable(c, nearStair.floorId, nearStair.x, nearStair.z)).toBe(true)
    expect(stairAvailable(c, nearStair)?.direction).toBe('up')
    const up = climbStair(c, nearStair)!
    expect(up.floorId).toBe(floors[1]!.id)
    expect(isWalkable(c, up.floorId, up.x, up.z)).toBe(true)
    expect(stairAvailable(c, up)?.direction).toBe('down')
    const down = climbStair(c, up)!
    expect(down.floorId).toBe(floors[0]!.id)
    expect(climbStair(c, { floorId: floors[0]!.id, x: 99, z: 99 })).toBeNull()
    // The slab hole above the stair is not walkable.
    expect(isWalkable(c, floors[1]!.id, (g.opening.x0 + g.opening.x1) / 2, (g.opening.z0 + g.opening.z1) / 2)).toBe(false)
  })

  it('keeps eye height relative to the current floor elevation', () => {
    const c = twoFloorsWithStair()
    const [ground, upper] = levelsOf(c).floors
    expect(eyeY(c, ground!.id)).toBeCloseTo(EYE_HEIGHT_M)
    expect(eyeY(c, upper!.id)).toBeGreaterThan(ground!.dimensions.wallHeightM + EYE_HEIGHT_M)
  })
})
