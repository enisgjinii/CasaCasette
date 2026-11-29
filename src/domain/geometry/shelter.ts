import type { CabinConfiguration } from '@/domain/cabin/types'
import { roofHeightAt, type Vec3 } from './walls'
import { leftPorchWidth } from './roofs'

export function shelterPitchMin(config: CabinConfiguration, cabinMin: number) {
  return config.carport || leftPorchWidth(config) > 0 ? 1 : cabinMin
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

/** Two outer posts carry a beam and the rafters seat into the cabin wall. */
export function sidePorchFrame(config: CabinConfiguration) {
  const width = leftPorchWidth(config)
  const { widthM, depthM } = config.dimensions
  const size = 0.12
  const x = -widthM / 2 - width + size / 2
  const zEdge = (depthM - size) / 2
  const rafterDepth = 0.09
  const beamDepth = 0.14
  const verticalDepth = beamDepth / Math.cos(config.roof.pitchDeg * Math.PI / 180)
  const beamTopAt = (z: number) => roofHeightAt(config, x, z) - rafterDepth
  const posts = [-zEdge, zEdge].map((z) => ({ x, z, size, height: beamTopAt(z) - verticalDepth }))
  const beams = [{
    from: [x, beamTopAt(-depthM / 2) - verticalDepth / 2, -depthM / 2] as Vec3,
    to: [x, beamTopAt(depthM / 2) - verticalDepth / 2, depthM / 2] as Vec3,
    width: size, depth: beamDepth,
  }]
  const count = Math.max(2, Math.ceil(depthM / 0.6) + 1)
  const rafters = Array.from({ length: count }, (_, i) => {
    const z = -zEdge + 2 * zEdge * i / (count - 1)
    const y = roofHeightAt(config, x, z) - rafterDepth / 2
    return { from: [x - size / 2, y, z] as Vec3, to: [-widthM / 2, y, z] as Vec3, width: 0.055, depth: rafterDepth }
  })
  return { posts, beams, rafters }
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
