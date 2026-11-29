import { carportFrame, caravanShelter } from '@/domain/geometry/shelter'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { wallRect } from '@/domain/building/drawnWalls'
import { floorConfig, levelsOf } from '@/domain/building/levels'
import { overlaps, type Rect } from '@/domain/building/stairs'
import { footprintHalf } from '@/domain/furniture/furniture'
import { extensionPlanBounds, EXTENSION_ROOF_OVERHANG_M } from '@/domain/geometry/extension'
import { roofHeightAt, wallThicknessM, wallToPlan } from '@/domain/geometry/walls'
import assets from '@/data/contextAssets.json'
import catalog from '@/data/officialCatalog.json'
import { normalizeHeading, rotatedFootprint } from '@/domain/geometry/rotation'

export const CONTEXT_ASSETS = assets
export type ContextAssetId = keyof typeof assets

export interface ContextInstance {
  id: string
  asset: ContextAssetId
  x: number
  z: number
  facing: number
  surface: 'ground' | 'floor'
  hidden?: boolean
}

export interface ContextPlacement {
  id: string
  asset: ContextAssetId
  x: number
  z: number
  rotationY: number
  sizeX: number
  sizeZ: number
  height: number
  surface: 'ground' | 'floor'
}

const products = new Map(catalog.map((product) => [product.id, product.category]))
type Use = 'camper' | 'small-caravan' | 'stable' | 'office' | 'leisure' | 'storage' | 'bedroom' | 'terrace'

// These listings illustrate a specific use. The rest of the broad cabin category is left empty.
const uses: Partial<Record<string, Use>> = {
  'preingresso-roulotte-470x320': 'camper',
  'preingresso-roulotte-6-2x3-7-tettoia-2-6': 'camper',
  'preingresso-roulotte-3x2-7-veranda-9mq': 'small-caravan',
  'box-cavalli-7x3': 'stable',
  'casetta-milano-3x3': 'office',
  'casetta-bologna-3x3': 'office',
  'casetta-bologna-4x3': 'office',
  'vittoria-cube-4x3': 'office',
  'vittoria-cube-4x4': 'office',
  'vittoria-cube-5x4': 'office',
  'casetta-venezia-3x3': 'leisure',
  'casetta-siracusa-5x4': 'leisure',
  'casetta-rimini-4x3': 'leisure',
  'casetta-novara-1-5x1-2': 'storage',
  'casetta-cremona-1-5x2': 'storage',
  'casetta-mantova-3x2': 'storage',
  'casetta-padova-2-4x2-4': 'storage',
  'casetta-treviso-42mq': 'bedroom',
  'casetta-lazio-50mq': 'bedroom',
  'casetta-portofino-50mq': 'bedroom',
  'casetta-sanremo-36mq': 'bedroom',
  'casetta-piacenza-3x2-5-portic-2-5': 'terrace',
  'casetta-pesaro-3x2-5-portic-1': 'terrace',
  'casetta-roma-4x3': 'terrace',
  'casetta-monza-6-2x4-7': 'terrace',
  'casetta-bolzano-6x6': 'terrace',
  'casetta-brescia-6x6': 'terrace',
  'casetta-3-2x5-2-portic-5-5': 'terrace',
  'casetta-3x3-70-portico-4': 'terrace',
}

const HALL_DEPTH = 0.85
const STAGING_GAP = 0.42
const VEHICLE_MARGIN = 0.1

function place(asset: ContextAssetId, x: number, z: number, facing: number, surface: ContextPlacement['surface']): ContextPlacement {
  const { bounds, rotationDeg, scale } = assets[asset]
  const rotation = facing + rotationDeg
  const width = (bounds.max[0]! - bounds.min[0]!) * scale
  const depth = (bounds.max[2]! - bounds.min[2]!) * scale
  const [sizeX, sizeZ] = rotatedFootprint(width, depth, rotation)
  return {
    id: asset, asset, x, z, surface, rotationY: rotation * Math.PI / 180,
    sizeX, sizeZ,
    height: (bounds.max[1]! - bounds.min[1]!) * scale,
  }
}

const rectAt = (x: number, z: number, halfX: number, halfZ: number): Rect =>
  ({ x0: x - halfX, x1: x + halfX, z0: z - halfZ, z1: z + halfZ })
const itemRect = (item: ContextPlacement, margin = 0) =>
  rectAt(item.x, item.z, item.sizeX / 2 + margin, item.sizeZ / 2 + margin)

function openingClearance(cfg: CabinConfiguration, outside: boolean): Rect[] {
  return cfg.openings.flatMap((opening) => {
    if (opening.wall === 'corner' || (outside && opening.kind !== 'door')) return []
    const reach = opening.kind === 'door' ? HALL_DEPTH : 0.22
    const range = [opening.offsetM - 0.08, opening.offsetM + opening.widthM + 0.08]
    const points = range.flatMap((u) => [wallToPlan(cfg, opening.wall, u), wallToPlan(cfg, opening.wall, u, outside ? reach : -reach)])
    return [{
      x0: Math.min(...points.map(([x]) => x)), x1: Math.max(...points.map(([x]) => x)),
      z0: Math.min(...points.map(([, z]) => z)), z1: Math.max(...points.map(([, z]) => z)),
    }]
  })
}

function exteriorBounds(cfg: CabinConfiguration): Rect {
  const { widthM, depthM } = cfg.dimensions
  const roof = cfg.roof.overhangM
  const bounds = rectAt(0, 0, widthM / 2 + Math.max(roof, 0.14), depthM / 2 + Math.max(roof, 0.14))
  const annex = caravanShelter(cfg)
  if (annex) bounds.x1 = annex.maxX + roof
  bounds.z1 = depthM / 2 + Math.max(roof, cfg.roof.frontOverhangM ?? 0, 0.14)
  if (!cfg.extension) return bounds
  const ext = extensionPlanBounds(cfg, cfg.extension)
  const eave = cfg.extension.covered ? EXTENSION_ROOF_OVERHANG_M : 0
  return {
    x0: Math.min(bounds.x0, ext.minX - eave), x1: Math.max(bounds.x1, ext.maxX + eave),
    z0: Math.min(bounds.z0, ext.minZ - eave), z1: Math.max(bounds.z1, ext.maxZ + eave),
  }
}

function exterior(cfg: CabinConfiguration) {
  const bounds = exteriorBounds(cfg)
  const doors = openingClearance(cfg, true)
  const items: ContextPlacement[] = []
  const add = (item: ContextPlacement) => {
    const rect = itemRect(item, 0.06)
    if (doors.some((door) => overlaps(rect, door)) || items.some((other) => overlaps(rect, itemRect(other)))) return false
    items.push(item)
    return true
  }
  const side = (asset: ContextAssetId, z: number, preferred: 1 | -1 = 1, facing: 0 | 90 | 180 | 270 = 0) => {
    const item = place(asset, 0, z, facing, 'ground')
    return [preferred, -preferred].some((sign) => add({
      ...item, x: sign > 0 ? bounds.x1 + STAGING_GAP + item.sizeX / 2 : bounds.x0 - STAGING_GAP - item.sizeX / 2,
    }))
  }
  const ahead = (asset: ContextAssetId, x: number, facing: 0 | 90 | 180 | 270 = 180, gap = STAGING_GAP) => {
    const item = place(asset, x, 0, facing, 'ground')
    return add({ ...item, z: bounds.z1 + gap + item.sizeZ / 2 })
  }
  return { items, side, ahead }
}

const cars = ['sedan', 'suv', 'hatchback'] as const
const compactCars = ['hatchback', 'suv', 'sedan'] as const
const crossoverCars = ['suv', 'sedan', 'hatchback'] as const

function chooseCar(width: number, depth: number, height: number, order: readonly (typeof cars)[number][]) {
  return order.find((asset) => {
    const car = place(asset, 0, 0, 0, 'ground')
    return car.sizeX + VEHICLE_MARGIN <= width && car.sizeZ + 0.22 <= depth && car.height + 0.1 <= height
  })
}

function parking(cfg: CabinConfiguration, id: string, category: string): ContextPlacement[] {
  if (cfg.footprint) return []
  const render = exterior(cfg)
  const { widthM: width, depthM: depth, wallHeightM: height } = cfg.dimensions
  if (cfg.carport) {
    const { clearWidthM, clearHeightM } = carportFrame(cfg)
    const bays = id === 'tettoia-carport-6x6' && clearWidthM >= 5.2 ? 2 : 1
    const bay = clearWidthM / bays
    return Array.from({ length: bays }, (_, i) => {
      const order = width < 4 ? compactCars : i === 0 && bays === 2 ? cars : crossoverCars
      const car = chooseCar(bay, depth, clearHeightM, order)
      return car ? [place(car, bay * (i - (bays - 1) / 2), 0, 0, 'ground')] : []
    }).flat()
  }
  if (category === 'garage') {
    const gates = cfg.openings.filter((door) => door.wall === 'front' && door.kind === 'door' && door.widthM >= 2)
      .sort((a, b) => a.offsetM - b.offsetM)
    const usableDepth = depth - 2 * Math.max(wallThicknessM(cfg), 0.145)
    for (const [i, gate] of gates.entries()) {
      const centre = gate.offsetM + gate.widthM / 2 - width / 2
      const span = Math.min(gate.widthM, 2 * (width / 2 - wallThicknessM(cfg) - Math.abs(centre)))
      const car = chooseCar(span, usableDepth, Math.min(gate.heightM, height), width < 4 || i > 0 ? compactCars : cars)
      if (car) render.ahead(car, centre, 180, HALL_DEPTH + 0.08)
    }
  } else {
    // The existing post-only carport listings instantiate cabin approximations. Test the nominal
    // bay size with post allowances, and show the vehicle outside the rendered solid walls.
    const post = id === 'tettoia-carport-3x5' ? 0.088 : 0.135
    const bays = id === 'tettoia-carport-6x6' && width - 2 * post >= 5.2 ? 2 : 1
    const bay = (width - 2 * post) / bays
    for (let i = 0; i < bays; i++) {
      const order = width < 4 ? compactCars : bays === 2 && i === 0 ? cars : crossoverCars
      const car = chooseCar(bay, depth - 2 * post, height - 0.18, order)
      if (car) render.ahead(car, bay * (i - (bays - 1) / 2), 180, HALL_DEPTH + 0.08)
    }
  }
  return render.items
}

function stagedInterior(cfg: CabinConfiguration) {
  const items: ContextPlacement[] = []
  const { widthM: width, depthM: depth } = cfg.dimensions
  const edge = wallThicknessM(cfg) + 0.04
  const blockers = [
    ...openingClearance(cfg, false),
    ...(cfg.walls ?? []).map(wallRect),
    ...(cfg.partitions ?? []).map((wall) => wall.axis === 'x'
      ? rectAt(wall.positionM, 0, wall.thicknessM / 2, depth / 2)
      : rectAt(0, wall.positionM, width / 2, wall.thicknessM / 2)),
    ...(cfg.furniture ?? []).map((f) => rectAt(f.xM, f.zM, ...footprintHalf(f))),
  ]
  const fits = (item: ContextPlacement, extra: ContextPlacement[]) => {
    const area = itemRect(item, 0.035)
    if (area.x0 < -width / 2 + edge || area.x1 > width / 2 - edge || area.z0 < -depth / 2 + edge || area.z1 > depth / 2 - edge) return false
    if (blockers.some((box) => overlaps(area, box)) || extra.some((other) => overlaps(area, itemRect(other)))) return false
    return [area.x0, area.x1].every((x) => [area.z0, area.z1].every((z) => item.height + 0.12 < roofHeightAt(cfg, x, z)))
  }
  const add = (...group: ContextPlacement[]) => {
    if (cfg.footprint || !group.every((item, i) => fits(item, items.concat(group.slice(0, i))))) return false
    items.push(...group)
    return true
  }
  const nearBack = (asset: ContextAssetId, x: number, facing: 0 | 90 | 180 | 270 = 0) => {
    const item = place(asset, x, 0, facing, 'floor')
    return { ...item, z: -depth / 2 + edge + 0.14 + item.sizeZ / 2 }
  }
  return { items, add, nearBack }
}

function interior(cfg: CabinConfiguration, use: Use | 'woodshed') {
  const stage = stagedInterior(cfg)
  const { widthM, depthM } = cfg.dimensions
  if (use === 'office') {
    for (const x of [0, -widthM / 5, widthM / 5]) {
      const desk = stage.nearBack('office-desk', x)
      const chair = place('office-chair', x, desk.z + desk.sizeZ / 2 + 0.43, 180, 'floor')
      if (stage.add(desk, chair)) break
    }
  } else if (use === 'bedroom') {
    for (const x of [-widthM / 4, widthM / 4, 0]) {
      if (stage.add(stage.nearBack('wooden-bed', x))) break
    }
  } else if (use === 'woodshed') {
    const stack = stage.nearBack('split-firewood-stack', 0)
    const step = stack.sizeX + 0.07
    const columns = Math.max(0, Math.min(6, Math.floor((widthM - 2 * wallThicknessM(cfg) - 0.16) / step)))
    for (let i = 0; i < columns; i++) {
      const x = (i - (columns - 1) / 2) * step
      stage.add({ ...stack, x, z: -depthM / 2 + wallThicknessM(cfg) + stack.sizeZ / 2 + 0.09 + (i % 2) * 0.02 })
    }
  } else {
    for (const x of [-widthM / 5, widthM / 5, 0]) {
      if (stage.add(stage.nearBack('wooden-crate', x))) break
    }
  }
  return stage.items
}

/** Placements are derived from the rendered ground floor and saved product ID, with no commercial state. */
function defaultPlacements(config: CabinConfiguration): ContextPlacement[] {
  const id = config.productId
  const category = id && products.get(id)
  if (!id || !category) return []
  const floors = levelsOf(config).floors
  const floor = floors[0]
  if (floors.length !== 1 || !floor?.visible) return []
  const cfg = floorConfig(config, floor, true)
  // Open-front is stored on the cabin rather than on the legacy floor record.
  const use = uses[id]
  switch (use) {
    case 'camper':
    case 'small-caravan': {
      const annex = caravanShelter(cfg)
      if (annex) {
        const { clearWidthM, clearHeightM } = carportFrame(annex.bay)
        const caravan = place('teardrop', annex.x, 0, 0, 'ground')
        if (caravan.sizeX + 0.16 <= clearWidthM && caravan.sizeZ + 0.22 <= annex.bay.dimensions.depthM && caravan.height + 0.12 <= clearHeightM) return [caravan]
      }
      const stage = exterior(cfg)
      const asset = use === 'camper' ? 'motorhome' : 'teardrop'
      const length = place(asset, 0, 0, 0, 'ground').sizeZ
      stage.side(asset, (cfg.dimensions.depthM - length) / 2 + 0.55)
      return stage.items
    }
    case 'stable': {
      const stage = exterior(cfg)
      if (!stage.ahead('horse', 0, 90)) stage.side('horse', 0)
      if (!stage.side('frontier-water-trough', cfg.dimensions.depthM / 4, 1, 90)) {
        stage.side('bucket', cfg.dimensions.depthM / 4)
      }
      stage.side('hay-bale', cfg.dimensions.depthM / 4, -1)
      return stage.items
    }
    case 'office':
    case 'bedroom':
    case 'storage':
      return interior(cfg, use)
    case 'leisure':
    case 'terrace': {
      const stage = exterior(cfg)
      stage.side('garden-set', cfg.dimensions.depthM / 2, 1, 90)
      stage.side('potted-plant', cfg.dimensions.depthM / 2, -1)
      return stage.items
    }
    default:
      if (category === 'garage' || category === 'carport') return parking(cfg, id, category)
      if (category === 'woodshed') return interior(cfg, 'woodshed')
      if (category === 'kiosk') {
        const stage = exterior(cfg)
        const stock = id === 'chiosco-garda-1-7x1-76' ? 'wooden-crate' : 'laden-wooden-handcart'
        stage.side(stock, cfg.dimensions.depthM / 2, 1, 90)
        return [...stage.items, ...interior(cfg, 'storage')]
      }
      return []
  }
}


/** Saved arrangements take precedence, including an intentionally empty arrangement. */
export function contextInstances(config: CabinConfiguration): ContextInstance[] {
  if (config.contextObjects) return config.contextObjects
  const counts = new Map<ContextAssetId, number>()
  return defaultPlacements(config).map((item) => {
    const n = counts.get(item.asset) ?? 0
    counts.set(item.asset, n + 1)
    const turn = Math.round(item.rotationY * 180 / Math.PI) - assets[item.asset].rotationDeg
    return { id: `default:${item.asset}:${n}`, asset: item.asset, x: item.x, z: item.z, surface: item.surface,
      facing: normalizeHeading(turn) }
  })
}

function customPlacement(config: CabinConfiguration, instance: ContextInstance, placed: ContextPlacement[]) {
  const { asset, x, z, facing, surface, id } = instance
  if (!Number.isFinite(facing) || ![x, z].every((v) => Number.isFinite(v) && Math.abs(v) <= 15)) return null
  const item = { ...place(asset, x, z, facing, surface), id }
  const rect = itemRect(item, 0.025)
  if (placed.some((p) => p.surface === surface && overlaps(itemRect(p), rect))) return null
  if (surface === 'floor') return stagedInterior(config).add(item) ? item : null
  const annex = caravanShelter(config)
  const shelter = config.carport ? { bay: config, x: 0 } : annex
  if (shelter) {
    const { clearWidthM, clearHeightM } = carportFrame(shelter.bay)
    const aperture = rectAt(shelter.x, 0, clearWidthM / 2, shelter.bay.dimensions.depthM / 2)
    if (rect.x0 >= aperture.x0 && rect.x1 <= aperture.x1 && rect.z0 >= aperture.z0 && rect.z1 <= aperture.z1 && item.height + 0.1 <= clearHeightM) return item
  }
  if (overlaps(exteriorBounds(config), rect) || openingClearance(config, true).some((door) => overlaps(door, rect))) return null
  return item
}

export function contextPlacements(config: CabinConfiguration): ContextPlacement[] {
  const floor = levelsOf(config).floors[0]
  if (!floor?.visible || levelsOf(config).floors.length !== 1) return []
  const local = floorConfig(config, floor, true)
  const items = contextInstances(config)
  if (!config.contextObjects) return items.map(({ asset, x, z, facing, surface, id }) => ({ ...place(asset, x, z, facing, surface), id }))
  const accepted: ContextPlacement[] = []
  for (const item of items) {
    if (item.hidden) continue
    const placement = customPlacement(local, item, accepted)
    if (placement) accepted.push(placement)
  }
  return accepted
}

export function canPlaceContext(config: CabinConfiguration, instance: ContextInstance) {
  const floor = levelsOf(config).floors[0]
  return Boolean(floor && customPlacement(floorConfig(config, floor, true), instance, contextPlacements(config).filter((p) => p.id !== instance.id)))
}
