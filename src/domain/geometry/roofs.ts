import { ROOF_LIMITS } from '@/data/limits'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { cabinFootprint } from '@/domain/footprint/segments'
import { offsetArea, offsetPolygon, polygonRects, type Footprint } from '@/domain/footprint/footprint'
import { roofHeightAt, type Vec3 } from './walls'

const DEG = Math.PI / 180

/** A roof slab described by the four corners of its underside (in order) and a thickness along the normal. */
export interface RoofSlab {
  corners: [Vec3, Vec3, Vec3, Vec3]
  thicknessM: number
}

/**
 * Roof slabs of the cabin. Underside planes pass through the outer top edge of the walls;
 * the slab then extends by the overhang on all sides.
 */
/** Overhang actually built on a footprint: capped so the mitred offset of short edges (notches) never inverts. */
export function footprintOverhang(cfg: CabinConfiguration, footprint: Footprint): number {
  return Math.min(cfg.roof.overhangM, 0.45 * Math.min(...footprint.edges.map((e) => e.lengthM)))
}

/** Roof of a non-rectangular footprint: one mono-pitch plane over the mitred-offset outline, as coplanar slabs. */
function footprintRoofSlabs(cfg: CabinConfiguration, footprint: Footprint): RoofSlab[] {
  const t = ROOF_LIMITS.slabThicknessM
  const h = (x: number, z: number) => roofHeightAt(cfg, x, z)
  return polygonRects(offsetPolygon(footprint.polygon, footprintOverhang(cfg, footprint))).map((r) => ({
    corners: [[r.x0, h(r.x0, r.z0), r.z0], [r.x1, h(r.x1, r.z0), r.z0], [r.x1, h(r.x1, r.z1), r.z1], [r.x0, h(r.x0, r.z1), r.z1]],
    thicknessM: t,
  }) satisfies RoofSlab)
}

export function buildRoofSlabs(cfg: CabinConfiguration): RoofSlab[] {
  const footprint = cabinFootprint(cfg)
  if (footprint) return footprintRoofSlabs(cfg, footprint)
  const { widthM: W, depthM: D } = cfg.dimensions
  const o = cfg.roof.overhangM
  const t = ROOF_LIMITS.slabThicknessM
  const xe = W / 2 + o
  const ze = D / 2 + o
  const p = cfg.roof.pitchDeg * DEG
  const h = (x: number, z: number) => roofHeightAt(cfg, x, z)

  if (cfg.roof.type === 'mono') {
    return [
      {
        corners: [
          [-xe, h(-xe, -ze), -ze],
          [xe, h(xe, -ze), -ze],
          [xe, h(xe, ze), ze],
          [-xe, h(-xe, ze), ze],
        ],
        thicknessM: t,
      },
    ]
  }
  // Each gable panel reaches past the ridge so both top surfaces meet exactly on the ridge line.
  const over = t * Math.sin(p)
  return [-1, 1].map((s) => {
    const xr = -s * over
    return {
      corners: [
        [s * xe, h(s * xe, -ze), -ze],
        [xr, h(xr, -ze), -ze],
        [xr, h(xr, ze), ze],
        [s * xe, h(s * xe, ze), ze],
      ],
      thicknessM: t,
    } satisfies RoofSlab
  })
}

/** Slope-corrected roof surface area, overhang included (same for gable and mono-pitch). */
export function roofSurfaceArea(cfg: CabinConfiguration): number {
  const { widthM: W, depthM: D } = cfg.dimensions
  const o = cfg.roof.overhangM
  const footprint = cabinFootprint(cfg)
  if (footprint) return offsetArea(footprint.polygon, footprintOverhang(cfg, footprint)) / Math.cos(cfg.roof.pitchDeg * DEG)
  return ((W + 2 * o) * (D + 2 * o)) / Math.cos(cfg.roof.pitchDeg * DEG)
}

/** Vertical rise of the roof above the eave line. */
export function roofRise(cfg: CabinConfiguration): number {
  const { widthM: W, depthM: D } = cfg.dimensions
  const tan = Math.tan(cfg.roof.pitchDeg * DEG)
  if (cfg.roof.type === 'gable') return (W / 2) * tan
  return (cfg.roof.highSide === 'left' || cfg.roof.highSide === 'right' ? W : D) * tan
}

export const totalHeight = (cfg: CabinConfiguration): number => cfg.dimensions.wallHeightM + roofRise(cfg)

/** Length of the eave(s) that can carry a gutter. */
export function gutterLength(cfg: CabinConfiguration): number {
  const { widthM: W, depthM: D } = cfg.dimensions
  const o = cfg.roof.overhangM
  const footprint = cabinFootprint(cfg)
  if (footprint) {
    // Mono-pitch only: gutters run along every wall face looking down-slope.
    const low = { right: [-1, 0], left: [1, 0], front: [0, -1], back: [0, 1] }[cfg.roof.highSide]
    return footprint.edges.filter((e) => Math.round(e.normal.x) === low[0] && Math.round(e.normal.z) === low[1]).reduce((s, e) => s + e.lengthM + 2 * footprintOverhang(cfg, footprint), 0)
  }
  if (cfg.roof.type === 'gable') return 2 * (D + 2 * o)
  return cfg.roof.highSide === 'left' || cfg.roof.highSide === 'right' ? D + 2 * o : W + 2 * o
}
