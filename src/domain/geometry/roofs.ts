import { ROOF_LIMITS } from '@/data/limits'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { cabinFootprint } from '@/domain/footprint/segments'
import { offsetArea, offsetPolygon, polygonRects, type Footprint } from '@/domain/footprint/footprint'
import { timberJointParameters } from './timberJoints'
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
  const t = cfg.roof.boardThicknessM ?? ROOF_LIMITS.slabThicknessM
  const h = (x: number, z: number) => roofHeightAt(cfg, x, z)
  return polygonRects(offsetPolygon(footprint.polygon, footprintOverhang(cfg, footprint))).map((r) => ({
    corners: [[r.x0, h(r.x0, r.z0), r.z0], [r.x1, h(r.x1, r.z0), r.z0], [r.x1, h(r.x1, r.z1), r.z1], [r.x0, h(r.x0, r.z1), r.z1]],
    thicknessM: t,
  }) satisfies RoofSlab)
}

/** Pyramid roof of a corner cabin: one triangle from each eave edge to a central apex. */
function cornerRoofSlabs(cfg: CabinConfiguration, footprint: Footprint): RoofSlab[] {
  const t = cfg.roof.boardThicknessM ?? ROOF_LIMITS.slabThicknessM
  const H = cfg.dimensions.wallHeightM
  const apex: Vec3 = [0, H + roofRise(cfg), 0]
  const eaves = offsetPolygon(footprint.polygon, footprintOverhang(cfg, footprint))
  return eaves.map((a, i) => {
    const b = eaves[(i + 1) % eaves.length]!
    // The fourth corner repeats the apex, so the slab closes into a triangle.
    return { corners: [[a.x, H, a.z], [b.x, H, b.z], apex, apex], thicknessM: t } satisfies RoofSlab
  })
}

/** Rectangular roofs can carry a deeper overhang on the front edge. */
export function frontRoofOverhang(cfg: CabinConfiguration): number {
  return !cfg.footprint
    ? cfg.roof.frontOverhangM ?? cfg.roof.overhangM
    : cfg.roof.overhangM
}

/** A side porch shares the cabin's rectangular, front-to-back roof plane. */
export function leftPorchWidth(cfg: CabinConfiguration): number {
  return !cfg.footprint && !cfg.flatCeiling && cfg.roof.type === 'mono' &&
    (cfg.roof.highSide === 'front' || cfg.roof.highSide === 'back') ? cfg.leftPorchM ?? 0 : 0
}

/**
 * A rectangular gable only extends at the front. At the back the roof stops just past the wall,
 * far enough to cover protruding log ends, and never further than the side overhang.
 */
export function rearRoofOverhang(cfg: CabinConfiguration): number {
  if (cfg.roof.type !== 'gable' || cfg.footprint) return cfg.roof.overhangM
  const { cornerProjection, eaveSteps } = timberJointParameters(cfg)
  // Independent of the corner joint, so choosing one never changes roof area or price.
  const logEnds = cornerProjection + (eaveSteps[0] ?? 0)
  return Math.min(cfg.roof.overhangM, logEnds + 0.01)
}

/** Smallest front canopy that still gets visible log-end brackets (m). */
const MIN_BRACKET_CANOPY = 0.12

/**
 * Log-end brackets that carry the front canopy of a rectangular gable, in cabin coordinates.
 * They grow out of the front wall like the projecting purlin ends of a log cabin: one beam
 * under the ridge and, on each side, a three-step corbel (long, medium, short from top to bottom).
 * Side timbers are as thick as the wall, so they line up with the protruding corner logs.
 * Only the part in front of the wall is modelled, so nothing pokes into the interior.
 */
export function gableTimbers(cfg: CabinConfiguration): { center: Vec3; size: Vec3 }[] {
  if (cfg.roof.type !== 'gable' || cfg.footprint) return []
  const { widthM, depthM } = cfg.dimensions
  const front = frontRoofOverhang(cfg)
  if (front < MIN_BRACKET_CANOPY) return []

  const embed = cfg.wallThicknessMm / 2000 // start inside the wall so there is no gap
  const wallFace = depthM / 2
  const beam = (x: number, width: number, height: number, bottomOfStack: number, reach: number) => {
    const length = reach + embed
    return {
      center: [x, bottomOfStack + height / 2, wallFace - embed + length / 2] as Vec3,
      size: [width, height, length] as Vec3,
    }
  }

  const sideW = cfg.wallThicknessMm / 1000
  const sideH = 0.1
  const ridgeW = sideW
  const ridgeH = 0.13
  const sideX = widthM / 2 - sideW / 2
  // Beams hang from the roof underside, measured at their outermost edge so the roof never cuts through them.
  const sideTop = roofHeightAt(cfg, sideX + sideW / 2, 0)
  const ridgeTop = roofHeightAt(cfg, ridgeW / 2, 0)
  // Corbels stay bracket-sized on a deep canopy; posts carry the rest.
  const span = Math.min(front, 0.7)
  const upperReach = Math.max(0.05, span - 0.06)
  const middleReach = Math.max(0.05, span * 0.6)
  const lowerReach = Math.max(0.05, span * 0.32)

  return [
    beam(0, ridgeW, ridgeH, ridgeTop - ridgeH, upperReach),
    ...[-sideX, sideX].flatMap((x) => [
      beam(x, sideW, sideH, sideTop - sideH, upperReach),
      beam(x, sideW, sideH, sideTop - 2 * sideH, middleReach),
      beam(x, sideW, sideH, sideTop - 3 * sideH, lowerReach),
    ]),
  ]
}

export function buildRoofSlabs(cfg: CabinConfiguration): RoofSlab[] {
  const footprint = cabinFootprint(cfg)
  if (footprint) return footprint.spec.shape === 'corner' ? cornerRoofSlabs(cfg, footprint) : footprintRoofSlabs(cfg, footprint)
  const { widthM: W, depthM: D } = cfg.dimensions
  const o = cfg.roof.overhangM
  const t = cfg.roof.boardThicknessM ?? ROOF_LIMITS.slabThicknessM
  const xe = W / 2 + o
  const zBack = D / 2 + rearRoofOverhang(cfg)
  const zFront = D / 2 + frontRoofOverhang(cfg)
  const p = cfg.roof.pitchDeg * DEG
  const h = (x: number, z: number) => roofHeightAt(cfg, x, z)

  if (cfg.roof.type === 'mono') {
    const left = -xe - leftPorchWidth(cfg)
    return [
      {
        corners: [
          [left, h(left, -zBack), -zBack],
          [xe, h(xe, -zBack), -zBack],
          [xe, h(xe, zFront), zFront],
          [left, h(left, zFront), zFront],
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
        [s * xe, h(s * xe, -zBack), -zBack],
        [xr, h(xr, -zBack), -zBack],
        [xr, h(xr, zFront), zFront],
        [s * xe, h(s * xe, zFront), zFront],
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
  return ((W + leftPorchWidth(cfg) + 2 * o) * (D + rearRoofOverhang(cfg) + frontRoofOverhang(cfg))) / Math.cos(cfg.roof.pitchDeg * DEG)
}

/** Vertical rise of the roof above the eave line. */
export function roofRise(cfg: CabinConfiguration): number {
  const { widthM: W, depthM: D } = cfg.dimensions
  const tan = Math.tan(cfg.roof.pitchDeg * DEG)
  if (cfg.footprint?.shape === 'corner') return (Math.min(W, D) / 2) * tan
  if (cfg.roof.type === 'gable') return (W / 2) * tan
  return (cfg.roof.highSide === 'left' || cfg.roof.highSide === 'right' ? W : D) * tan
}

export const totalHeight = (cfg: CabinConfiguration): number => cfg.dimensions.wallHeightM + roofRise(cfg)

/** Length of the eave(s) that can carry a gutter. */
export function gutterLength(cfg: CabinConfiguration): number {
  const { widthM: W, depthM: D } = cfg.dimensions
  const o = cfg.roof.overhangM
  const footprint = cabinFootprint(cfg)
  if (footprint?.spec.shape === 'corner') return footprint.perimeterM
  if (footprint) {
    // Mono-pitch only: gutters run along every wall face looking down-slope.
    const low = { right: [-1, 0], left: [1, 0], front: [0, -1], back: [0, 1] }[cfg.roof.highSide]
    return footprint.edges.filter((e) => Math.round(e.normal.x) === low[0] && Math.round(e.normal.z) === low[1]).reduce((s, e) => s + e.lengthM + 2 * footprintOverhang(cfg, footprint), 0)
  }
  if (cfg.roof.type === 'gable') return 2 * (D + rearRoofOverhang(cfg) + frontRoofOverhang(cfg))
  return cfg.roof.highSide === 'left' || cfg.roof.highSide === 'right' ? D + rearRoofOverhang(cfg) + frontRoofOverhang(cfg) : W + leftPorchWidth(cfg) + 2 * o
}
