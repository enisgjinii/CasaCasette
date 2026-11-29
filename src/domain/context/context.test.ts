import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { instantiateOfficialProduct, SITE_CATALOG } from '@/data/templates'
import { createDefaultConfig } from '@/data/defaults'
import { parseCabinConfig } from '@/domain/cabin/schema'
import { floorPlanSvg } from '@/domain/building/planExport'
import { levelsOf } from '@/domain/building/levels'
import { calculateEstimate } from '@/domain/pricing/calculate'
import { DEMO_PRICING } from '@/domain/pricing/demo-pricing'
import { normalizeHeading, rotatedFootprint } from '@/domain/geometry/rotation'
import { hasOpeningSwing } from '@/domain/geometry/openingSwing'
import { canPlaceContext, CONTEXT_ASSETS, contextInstances, contextPlacements } from './context'

const project = (id: string) => instantiateOfficialProduct(id)
const objects = (id: string) => contextPlacements(project(id))

describe('contextual objects', () => {
  it('saves precise rotations alongside quarter-turn values and uses the rotated bounds', () => {
    const config = createDefaultConfig()
    const arrangement = {
      ...config,
      contextObjects: [{ id: 'car', asset: 'hatchback' as const, x: 0, z: 8, facing: 37.5, surface: 'ground' as const }],
      furniture: [{ id: 'chair', kind: 'chair', xM: 0, zM: 0, rotation: 90 }],
    }
    const result = parseCabinConfig(JSON.parse(JSON.stringify(arrangement)))
    expect(result.ok && result.value.contextObjects?.[0]?.facing).toBe(37.5)
    expect(result.ok && result.value.furniture?.[0]?.rotation).toBe(90)
    expect(normalizeHeading(-5.4)).toBe(354.6)
    expect(rotatedFootprint(2, 1, 90)).toEqual([1, 2])
    expect(rotatedFootprint(2, 1, 45)[0]).toBeCloseTo(3 / Math.sqrt(2))
  })

  it('exposes hinges only for openings with independently modeled leaves', () => {
    const bologna = project('casetta-bologna-3x3')
    expect(bologna.openings.filter(hasOpeningSwing).map((item) => item.variant)).toEqual(['door-double-glazed', 'window-double-grid'])
    const doors = (id: string) => project(id).openings.filter((item) => item.kind === 'door' && hasOpeningSwing(item))
    expect(doors('box-cavalli-7x3').map((item) => item.variant)).toEqual(['door-stable', 'door-stable'])
    const gate = project('garage-como-3-2x5-2').openings.find((item) => item.kind === 'door' && item.wall === 'front')
    expect(gate).toBeDefined()
    expect(hasOpeningSwing(gate!)).toBe(false)
  })
  it('loads only local, standalone glTF binaries that match the asset inventory', () => {
    for (const asset of Object.values(CONTEXT_ASSETS)) {
      const file = readFileSync(`public${asset.path}`)
      expect(file.toString('utf8', 0, 4)).toBe('glTF')
      expect(file.readUInt32LE(4)).toBe(2)
      expect(file.readUInt32LE(8)).toBe(file.byteLength)
      expect(file.byteLength).toBe(asset.bytes)
      const json = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
      expect([...json.buffers, ...(json.images ?? [])].every((entry) => !entry.uri)).toBe(true)
      expect(json.extensionsRequired ?? []).not.toContain('KHR_texture_basisu')
    }
  })

  it('derives separate exterior and interior props without touching the configuration', () => {
    for (const product of SITE_CATALOG) {
      const config = project(product.id)
      const { widthM, depthM } = config.dimensions
      const before = structuredClone(config)
      for (const item of contextPlacements(config)) {
        const intersectsCabin = Math.abs(item.x) - item.sizeX / 2 < widthM / 2 && Math.abs(item.z) - item.sizeZ / 2 < depthM / 2
        expect(intersectsCabin, `${product.id} ${item.asset}`).toBe(item.surface === 'floor' || Boolean(config.carport))
        if (item.surface === 'floor') {
          expect(Math.abs(item.x) + item.sizeX / 2).toBeLessThan(widthM / 2)
          expect(Math.abs(item.z) + item.sizeZ / 2).toBeLessThan(depthM / 2)
        }
      }
      expect(config).toEqual(before)
    }
  })

  it('restores placement from the saved product ID without persisting a second furniture list', () => {
    const horse = project('box-cavalli-7x3')
    expect(contextPlacements(horse).map((i) => i.asset)).toEqual(['horse', 'frontier-water-trough', 'hay-bale'])
    const reloaded = parseCabinConfig(JSON.parse(JSON.stringify(horse)))
    expect(reloaded.ok && contextPlacements(reloaded.value)).toEqual(contextPlacements(horse))
    expect(contextPlacements(createDefaultConfig())).toEqual([])
  })

  it('parks the full-size Class C outside the nominal caravan bay', () => {
    const config = project('preingresso-roulotte-470x320')
    expect(contextPlacements(config).map((item) => item.asset)).toEqual(['teardrop'])
    const [camper] = contextPlacements({ ...config, caravanBay: undefined })
    expect(camper).toMatchObject({ asset: 'motorhome', surface: 'ground' })
    expect(camper!.sizeZ).toBeGreaterThan(4.7)
    expect(camper!.sizeX).toBeGreaterThan(2.5)
    expect(camper!.x - camper!.sizeX / 2).toBeGreaterThan(config.dimensions.widthM / 2)
    expect(objects('preingresso-roulotte-3x2-7-veranda-9mq').map((i) => i.asset)).toEqual(['teardrop'])
  })

  it('chooses separate garage gates and checks clear width, height and depth', () => {
    const garage = project('garage-como-3-2x5-2')
    expect(contextPlacements(garage).map((i) => i.asset)).toEqual(['hatchback'])
    expect(contextPlacements({ ...garage, dimensions: { ...garage.dimensions, depthM: 3 } })).toEqual([])
    expect(contextPlacements({ ...garage, openings: garage.openings.filter((opening) => opening.wall !== 'front') })).toEqual([])
    expect(contextPlacements({ ...garage, openings: garage.openings.map((opening) => ({ ...opening, heightM: 1.5 })) })).toEqual([])
    expect(objects('garage-bergamo-6x6')).toHaveLength(2)
    expect(objects('garage-ravenna-6-6x5-4')).toHaveLength(1)
    expect(objects('tettoia-carport-3x5')).toHaveLength(1)
  })

  it('stages the office and wood deliveries while respecting an edited floor plan', () => {
    const office = project('casetta-milano-3x3')
    expect(contextPlacements(office).map((i) => i.asset)).toEqual(['office-desk', 'office-chair'])
    expect(contextPlacements({ ...office, dimensions: { ...office.dimensions, depthM: 1 } })).toEqual([])
    expect(contextPlacements({ ...office, walls: [{ id: 'user', x0: -1.4, x1: 1.4, z0: -1.2, z1: -1.2, thicknessM: 0.15 }] })).toEqual([])
    expect(objects('legnaia-3x1').every((i) => i.surface === 'floor' && i.asset === 'split-firewood-stack')).toBe(true)
    expect(objects('legnaia-3x1').length).toBeGreaterThan(1)
    expect(objects('chiosco-fisso-3x2-5').some((i) => i.asset === 'laden-wooden-handcart')).toBe(true)
  })

  it('round-trips a customized arrangement and rejects overlaps without changing the estimate', () => {
    const config = project('box-cavalli-7x3')
    const [first, second] = contextInstances(config)
    expect(first).toBeDefined()
    expect(second).toBeDefined()
    expect(canPlaceContext(config, { ...first!, x: second!.x, z: second!.z })).toBe(false)
    const moved = { ...first!, z: first!.z + 1 }
    expect(canPlaceContext(config, moved)).toBe(true)
    const edited = { ...config, contextObjects: [moved, { ...second!, hidden: true }] }
    const saved = parseCabinConfig(JSON.parse(JSON.stringify(edited)))
    expect(saved.ok && contextPlacements(saved.value).map((item) => item.id)).toEqual([first!.id])
    expect(contextPlacements({ ...edited, contextObjects: [] })).toEqual([])
    expect(calculateEstimate(edited, DEMO_PRICING)).toEqual(calculateEstimate(config, DEMO_PRICING))
  })

  it('leaves totals and SVG drawings independent of the display mapping', () => {
    const config = project('casetta-milano-3x3')
    const blank = { ...config, productId: undefined }
    expect(calculateEstimate(config, DEMO_PRICING)).toEqual(calculateEstimate(blank, DEMO_PRICING))
    const drawing = (value: typeof config) => floorPlanSvg(value, levelsOf(value).floors[0]!, 'Plan', 'Demo')
    expect(drawing(config)).toEqual(drawing(blank))
  })
})
