import type { CabinConfiguration } from '@/domain/cabin/types'
import { roofHeightAt, type Vec3 } from './walls'

export function shelterPitchMin(config: Pick<CabinConfiguration, 'carport'>, cabinMin: number) {
  return config.carport ? 1 : cabinMin
}

/** Six posts around the outside of an unobstructed bay, in cabin-centred ground coordinates. */
export function carportFrame(config: CabinConfiguration) {
  const { widthM: width, depthM: depth } = config.dimensions
  const size = config.carport?.postSizeM ?? 0.135
  const beamDepthM = 0.18
  const rafterDepthM = 0.08
  const x = (width - size) / 2
  const z = (depth - size) / 2
  const height = (px: number, pz: number) => roofHeightAt(config, px, pz)
  const posts = [-x, x].flatMap((px) => [-z, 0, z].map((pz) => ({
    x: px, z: pz, size, height: height(px, pz) - rafterDepthM - beamDepthM,
  })))
  const beams = [-x, x].map((px) => ({
    from: [px, height(px, -depth / 2) - rafterDepthM - beamDepthM / 2, -depth / 2] as Vec3,
    to: [px, height(px, depth / 2) - rafterDepthM - beamDepthM / 2, depth / 2] as Vec3,
    width: size, depth: beamDepthM,
  }))
  const count = Math.max(2, Math.ceil(depth / 0.65) + 1)
  const cuts = config.roof.type === 'gable' ? [-width / 2, 0, width / 2] : [-width / 2, width / 2]
  const rafters = Array.from({ length: count }, (_, index) => {
    const pz = -z + index * 2 * z / (count - 1)
    return cuts.slice(1).map((end, i) => {
      const start = cuts[i]!
      return {
        from: [start, height(start, pz) - rafterDepthM / 2, pz] as Vec3,
        to: [end, height(end, pz) - rafterDepthM / 2, pz] as Vec3,
        width: 0.055, depth: rafterDepthM,
      }
    })
  }).flat()
  return { posts, beams, rafters, clearWidthM: width - 2 * size, clearHeightM: config.dimensions.wallHeightM - beamDepthM - rafterDepthM }
}

/** The caravan bay runs alongside the enclosed module, separated from any customer-added deck. */
export function caravanShelter(config: CabinConfiguration) {
  if (!config.caravanBay) return null
  const { widthM, depthM, wallHeightM } = config.dimensions
  const { widthM: bayWidth } = config.caravanBay
  const joinHeight = roofHeightAt(config, widthM / 2, 0)
  const slope = Math.atan2(Math.max(0.05, joinHeight - wallHeightM), bayWidth) * 180 / Math.PI
  const bay: CabinConfiguration = {
    ...config, caravanBay: undefined, extension: undefined, footprint: undefined, openings: [],
    dimensions: { widthM: bayWidth, depthM, wallHeightM },
    carport: { postSizeM: 0.12 },
    roof: { ...config.roof, type: 'mono', highSide: 'left', pitchDeg: slope, frontOverhangM: undefined },
  }
  return { bay, x: (widthM + bayWidth) / 2, maxX: widthM / 2 + bayWidth }
}
