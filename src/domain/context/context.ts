import type { CabinConfiguration } from '@/domain/cabin/types'

/**
 * Illustrative objects around a product (cars, a horse, garden furniture). They are derived from the
 * product id and size for the 3D view only: never saved, priced, measured or drawn on technical sheets.
 * Sources and licences: public/models/contextual/README.md.
 */
export const CONTEXT_ASSETS = {
  sedan: { lengthM: 4.84, widthM: 2.18, front: '-x' },
  suv: { lengthM: 4.49, widthM: 2.17, front: '-x' },
  hatchback: { lengthM: 4.29, widthM: 2.14, front: '-x' },
  motorhome: { lengthM: 7.52, widthM: 2.53, front: '-x' },
  horse: { lengthM: 2.5, widthM: 0.7, front: '+z' },
  'hay-bale': { lengthM: 1.2, widthM: 1.2, front: '+x' },
  bucket: { lengthM: 0.37, widthM: 0.34, front: '+z' },
  'garden-set': { lengthM: 1.83, widthM: 0.78, front: '+z' },
  'potted-plant': { lengthM: 0.7, widthM: 0.66, front: '+z' },
} as const

export type ContextAssetId = keyof typeof CONTEXT_ASSETS

export interface ContextPlacement {
  asset: ContextAssetId
  /** Plan centre, metres from the cabin centre. */
  x: number
  z: number
  /** Rotation about the vertical axis (radians). */
  rotationY: number
  /** Footprint on the plan after rotation. */
  sizeX: number
  sizeZ: number
}

/** Direction the model faces in its own file, as an angle about Y measured from +Z. */
const FRONT_ANGLE = { '+z': 0, '+x': Math.PI / 2, '-x': -Math.PI / 2 } as const
type Facing = 'toward-cabin' | 'forward' | 'side-on'
const TARGET_ANGLE: Record<Facing, number> = { 'toward-cabin': Math.PI, forward: 0, 'side-on': Math.PI / 2 }

function place(asset: ContextAssetId, x: number, z: number, facing: Facing): ContextPlacement {
  const { lengthM, widthM, front } = CONTEXT_ASSETS[asset]
  const along = facing !== 'side-on'
  return {
    asset, x, z, rotationY: TARGET_ANGLE[facing] - FRONT_ANGLE[front],
    sizeX: along ? widthM : lengthM, sizeZ: along ? lengthM : widthM,
  }
}

const GAP = 0.6
const CLEARANCE = 0.25

export function contextPlacements(config: CabinConfiguration): ContextPlacement[] {
  const id = config.productId
  if (!id) return []
  const { widthM: W, depthM: D, wallHeightM: H } = config.dimensions
  const porch = config.extension?.wall === 'front' ? config.extension.depthM : 0
  const frontEdge = D / 2 + porch + GAP
  const side = (asset: ContextAssetId, direction: 1 | -1, z: number, facing: Facing = 'forward') => {
    const item = place(asset, 0, z, facing)
    return { ...item, x: direction * (W / 2 + GAP + item.sizeX / 2) }
  }
  const ahead = (asset: ContextAssetId, x: number, facing: Facing = 'toward-cabin') => {
    const item = place(asset, x, 0, facing)
    return { ...item, z: frontEdge + item.sizeZ / 2 }
  }

  if (/^(garage|tettoia-carport)/.test(id)) {
    // Parked outside the door, and only cars that would also fit inside this size.
    const bays = W >= 2 * (CONTEXT_ASSETS.suv.widthM + CLEARANCE) ? 2 : 1
    const bay = W / bays
    return Array.from({ length: bays }, (_, i) => {
      const fits = (['sedan', 'suv', 'hatchback'] as const).filter((car) =>
        CONTEXT_ASSETS[car].lengthM + CLEARANCE <= D && CONTEXT_ASSETS[car].widthM + CLEARANCE <= bay && H >= 1.9)
      const car = i === 0 ? fits[0] : fits.at(-1)
      return car ? ahead(car, -W / 2 + bay * (i + 0.5)) : null
    }).filter((item) => item !== null)
  }
  // The motorhome is longer than the listed shelter space, so it stands beside the cabin, not under a roof.
  if (id.startsWith('preingresso-roulotte')) return [side('motorhome', -1, 0)]
  if (id.startsWith('box-cavalli')) {
    return [ahead('horse', -W / 4, 'side-on'), ahead('bucket', W / 8), side('hay-bale', 1, D / 4)]
  }
  if (id.startsWith('chiosco') || (id.startsWith('casetta') && !id.includes('bambini') && porch > 0)) {
    return [side('garden-set', 1, D / 2), side('potted-plant', -1, D / 2)]
  }
  return []
}
