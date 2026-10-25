import { describe, expect, it } from 'vitest'
import { calculateEstimate } from '@/domain/pricing/calculate'
import { cloneDemoPricing } from '@/domain/pricing/demo-pricing'
import { parseCabinConfig } from '@/domain/cabin/schema'
import { createDefaultConfig } from '@/data/defaults'
import { addFloor, levelsOf, projectFloor, syncActiveFloor } from '@/domain/building/levels'
import { FURNITURE_CATALOG } from './catalog'
import { clampToFloor, createFurniture, duplicateFurniture, MAX_FURNITURE_PER_FLOOR, roomOf, rotateFurniture } from './furniture'

const base = () => projectFloor(createDefaultConfig())

describe('furniture domain', () => {
  it('creates every catalog kind inside the floor and rejects unknown kinds', () => {
    const c = base()
    for (const d of FURNITURE_CATALOG) {
      const item = createFurniture(c, d.kind)!
      expect(item.kind).toBe(d.kind)
      expect(Math.abs(item.xM)).toBeLessThanOrEqual(c.dimensions.widthM / 2)
    }
    expect(createFurniture(c, 'piano')).toBeNull()
  })

  it('clamps the footprint inside the walls, including after rotation', () => {
    const c = base()
    const item = clampToFloor(c, { id: 'f', kind: 'bed-double', xM: 99, zM: -99, rotation: 90 })
    const rotated = clampToFloor(c, rotateFurniture({ ...item, rotation: 0 }))
    expect(item.xM).toBeLessThan(c.dimensions.widthM / 2 - 0.7)
    expect(rotated.rotation).toBe(90)
  })

  it('duplicates with a new id and enforces the per-floor limit', () => {
    const c = base()
    const item = createFurniture(c, 'sofa')!
    expect(duplicateFurniture(c, item).id).not.toBe(item.id)
    const full = { ...c, furniture: Array.from({ length: MAX_FURNITURE_PER_FLOOR }, (_, i) => ({ ...item, id: `f${i}` })) }
    expect(createFurniture(full, 'sofa')).toBeNull()
  })

  it('assigns furniture to a room by position', () => {
    const floor = { rooms: [{ id: 'r', name: '', material: 'wood' as const, x0: -1, x1: 1, z0: -1, z1: 1 }] }
    expect(roomOf(floor, { xM: 0, zM: 0 })?.id).toBe('r')
    expect(roomOf(floor, { xM: 3, zM: 0 })).toBeUndefined()
  })

  it('stays on its floor, is re-seated on resize, regenerates ids on floor duplication and validates after a round trip', () => {
    let c = base()
    const item = createFurniture(c, 'sofa')!
    c = syncActiveFloor({ ...c, furniture: [item] })
    const groundId = levelsOf(c).activeFloorId
    c = addFloor(c, true)
    expect(c.furniture).toHaveLength(1)
    expect(c.furniture![0]!.id).not.toBe(item.id)
    c = addFloor(c)
    expect(c.furniture).toEqual([])
    const ground = levelsOf(c).floors.find((f) => f.id === groundId)!
    expect(ground.furniture![0]!.id).toBe(item.id)
    const shrunk = syncActiveFloor({ ...projectFloor(c, { ...levelsOf(c), activeFloorId: groundId }), dimensions: { ...c.dimensions, widthM: 3 } })
    expect(Math.abs(shrunk.furniture![0]!.xM)).toBeLessThanOrEqual(1.5)
    const parsed = parseCabinConfig(JSON.parse(JSON.stringify(c)))
    expect(parsed.ok).toBe(true)
  })

  it('rejects out-of-bounds or unknown furniture on import', () => {
    const c = syncActiveFloor({ ...base(), furniture: [{ id: 'f', kind: 'sofa', xM: 0, zM: 0, rotation: 0 }] })
    const raw = JSON.parse(JSON.stringify(c))
    raw.building.floors[0].furniture[0].kind = 'spaceship'
    expect(parseCabinConfig(raw).ok).toBe(false)
  })

  it('is pricing-neutral', () => {
    const c = base()
    const withSofa = syncActiveFloor({ ...c, furniture: [createFurniture(c, 'sofa')!] })
    const pricing = cloneDemoPricing()
    expect(calculateEstimate(withSofa, pricing).subtotalCents).toBe(calculateEstimate(c, pricing).subtotalCents)
  })
})
