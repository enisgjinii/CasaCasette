import { clipTimberPolygon } from '@/domain/geometry/timberJoints'
import * as THREE from 'three'
import type { LogEnd } from '@/domain/geometry/corners'
import type { RoofSlab } from '@/domain/geometry/roofs'
import type { WallModel } from '@/domain/geometry/wallModel'
import { ROOF_TILE, WOOD_TILE } from './textures'

class Mesh {
  pos: number[] = []
  nor: number[] = []
  uv: number[] = []
  idx: number[] = []

  /** Adds a convex polygon (fan triangulated) with the given outward normal; winding is corrected automatically. */
  poly(pts: THREE.Vector3[], normal: THREE.Vector3, uvOf: (p: THREE.Vector3) => [number, number]) {
    if (pts.length < 3) return
    const a = pts[0]!
    const base = this.pos.length / 3
    for (const p of pts) {
      this.pos.push(p.x, p.y, p.z)
      this.nor.push(normal.x, normal.y, normal.z)
      this.uv.push(...uvOf(p))
    }
    // Clipping and bevels can insert multiple points on a straight edge.
    // Check each triangle so a collinear starting edge cannot flip the face.
    const edge = new THREE.Vector3()
    const cross = new THREE.Vector3()
    for (let i = 1; i < pts.length - 1; i++) {
      edge.subVectors(pts[i]!, a)
      cross.subVectors(pts[i + 1]!, a).crossVectors(edge, cross)
      if (cross.lengthSq() < 1e-24) continue
      if (cross.dot(normal) < 0) this.idx.push(base, base + i + 1, base + i)
      else this.idx.push(base, base + i, base + i + 1)
    }
  }

  build(groupSplit?: number): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.idx)
    if (groupSplit !== undefined) {
      g.addGroup(0, groupSplit, 0)
      g.addGroup(groupSplit, this.idx.length - groupSplit, 1)
    }
    g.computeBoundingSphere()
    g.computeBoundingBox()
    return g
  }
}

/**
 * Wall geometry in the wall's local frame: u → +x, up → +y, outward normal → +z,
 * extruded inward from z = 0 (outer face) to z = -thickness.
 */
export function buildWallGeometry(model: WallModel, separateInterior = false): THREE.BufferGeometry {
  const m = new Mesh()
  const grain = new Mesh()
  const interior = new Mesh()
  const t = model.thicknessM
  const { w, h } = WOOD_TILE
  const front = new THREE.Vector3(0, 0, 1)
  const back = new THREE.Vector3(0, 0, -1)

  for (const piece of model.pieces) {
    let poly = piece.polygon
    const course = model.timber ? Math.floor((Math.min(...poly.map((p) => p[1])) + 1e-8) / model.timber.plankHeight) : 0
    const pitch = model.timber?.plankHeight ?? 1
    const y0 = course * pitch
    const y1 = y0 + pitch
    const bevel = model.timber?.edgeBevelRadius ?? 0
    const outerZ = (y: number) => bevel ? -Math.max(0, bevel - Math.min(y - y0, y1 - y)) : 0
    if (model.timber) {
      // Split the outside face into flat board and two fine sloping edge strips.
      for (const [lo, hi, slope] of [[y0, y0 + bevel, -1], [y0 + bevel, y1 - bevel, 0], [y1 - bevel, y1, 1]]) {
        const strip = clipTimberPolygon(clipTimberPolygon(poly, 0, 1, lo!), 0, -1, -hi!)
        m.poly(strip.map(([u, v]) => new THREE.Vector3(u, v, outerZ(v))),
          new THREE.Vector3(0, slope!, 1).normalize(), (p) => [p.x / w, p.y / h])
      }
      // Cap edges share the same profile vertices, so the bevel has no cracks.
      const refined: typeof poly = []
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i]!, b = poly[(i + 1) % poly.length]!
        refined.push(a)
        const cuts = [y0 + bevel, y1 - bevel].map((y) => (y - a[1]) / (b[1] - a[1]))
          .filter((k) => Number.isFinite(k) && k > 1e-8 && k < 1 - 1e-8).sort((a, b) => a - b)
        for (const k of cuts) refined.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k])
      }
      poly = refined
    } else {
      m.poly(poly.map(([u, v]) => new THREE.Vector3(u, v, 0)), front, (p) => [p.x / w, p.y / h])
    }
    const addBack = (target: Mesh, face: typeof poly) =>
      target.poly(face.map(([u, v]) => new THREE.Vector3(u, v, -t)), back, (p) => [p.x / w, p.y / h])
    if (separateInterior && model.timber) {
      // The back of a projecting tail is still outdoors.
      const side = model.wall === 'left' || model.wall === 'right'
      const [lo, hi] = side ? model.span : [t, model.span[1] - t]
      addBack(m, clipTimberPolygon(poly, -1, 0, -lo))
      addBack(m, clipTimberPolygon(poly, 1, 0, hi))
      addBack(interior, clipTimberPolygon(clipTimberPolygon(poly, 1, 0, lo), -1, 0, -hi))
    } else {
      addBack(separateInterior ? interior : m, poly)
    }

    for (let i = 0; i < poly.length; i++) {
      const [u1, v1] = poly[i]!
      const [u2, v2] = poly[(i + 1) % poly.length]!
      const du = u2 - u1
      const dv = v2 - v1
      const len = Math.hypot(du, dv)
      if (len < 1e-6) continue
      const vertical = Math.abs(du) < 1e-6
      if (vertical && ((dv < 0 && !piece.emitLeft) || (dv > 0 && !piece.emitRight))) continue
      if (Math.abs(dv) < 1e-6 && v1 < 1e-6) continue // bottom edge rests on the floor
      const n = new THREE.Vector3(dv / len, -du / len, 0)
      const end = Boolean(model.timber) && vertical
      const target = end ? grain : m
      target.poly(
        [new THREE.Vector3(u1, v1, outerZ(v1)), new THREE.Vector3(u2, v2, outerZ(v2)), new THREE.Vector3(u2, v2, -t), new THREE.Vector3(u1, v1, -t)],
        n,
        (p) => end ? [0.06 + 0.88 * -p.z / t,
          course % 8 * 0.1 + 0.012 +
          0.076 * (p.y / model.timber!.plankHeight - course)]
          : (vertical ? [p.y / w, -p.z / h] : [p.x / w, (course * (model.timber?.plankHeight ?? 0) - p.z) / h]),
      )
    }
  }
  if (!model.timber && !separateInterior) return m.build()
  const append = (part: Mesh) => {
    const base = m.pos.length / 3
    m.pos.push(...part.pos)
    m.nor.push(...part.nor)
    m.uv.push(...part.uv)
    m.idx.push(...part.idx.map((i) => i + base))
  }
  const exteriorCount = m.idx.length
  append(grain)
  const interiorStart = m.idx.length
  append(interior)
  if (!separateInterior) return m.build(exteriorCount)
  const geometry = m.build()
  geometry.addGroup(0, exteriorCount, 0)
  if (grain.idx.length) geometry.addGroup(exteriorCount, grain.idx.length, 1)
  geometry.addGroup(interiorStart, interior.idx.length, 2)
  return geometry
}

/** Thick roof slab from the four underside corners, thickened along the (upward) normal. Group 0 = top surface, group 1 = edges and underside. */
export function buildSlabGeometry(slab: RoofSlab): THREE.BufferGeometry {
  const m = new Mesh()
  const c = slab.corners.map((p) => new THREE.Vector3(...p))
  const [c0, c1, , c3] = c as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
  const axisU = c1.clone().sub(c0).normalize()
  const axisV = c3.clone().sub(c0)
  // On a hip, the third point is the peak. Project out the eave direction so shingle courses
  // follow the eave and retain their width and spacing on the triangular surface.
  axisV.addScaledVector(axisU, -axisV.dot(axisU)).normalize()
  const n = new THREE.Vector3().crossVectors(c3.clone().sub(c0), c1.clone().sub(c0)).normalize()
  if (n.y < 0) n.negate()
  const top = c.map((p) => p.clone().addScaledVector(n, slab.thicknessM))
  const uvOf = (p: THREE.Vector3): [number, number] => {
    const d = p.clone().sub(c0)
    return [d.dot(axisU) / ROOF_TILE, d.dot(axisV) / ROOF_TILE]
  }
  m.poly(top, n, uvOf)
  const topIndexCount = m.idx.length
  m.poly(c, n.clone().negate(), uvOf)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    const edge = c[j]!.clone().sub(c[i]!)
    const sideN = new THREE.Vector3().crossVectors(edge, n).normalize()
    // outward = away from the slab centre
    const mid = c[i]!.clone().add(c[j]!).multiplyScalar(0.5)
    const centre = c.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(0.25)
    if (sideN.dot(mid.sub(centre)) < 0) sideN.negate()
    m.poly([c[i]!, c[j]!, top[j]!, top[i]!], sideN, () => [0.5, 0.5])
  }
  return m.build(topIndexCount)
}

/** A folded cap follows both roof faces at a hip and covers the join between their slabs. */
export function buildHipCapGeometry(slab: RoofSlab, previous: RoofSlab): THREE.BufferGeometry {
  const [eave, edgeEnd, peak] = slab.corners.map((p) => new THREE.Vector3(...p)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]
  const otherEnd = new THREE.Vector3(...previous.corners[0])
  const ridge = peak.clone().sub(eave)
  const raised = (point: THREE.Vector3, faceEnd: THREE.Vector3, width: number) => {
    const edge = faceEnd.clone().sub(eave)
    const normal = new THREE.Vector3().crossVectors(edge, ridge).normalize()
    const across = edge.addScaledVector(ridge, -edge.dot(ridge) / ridge.lengthSq()).normalize()
    // Move across the actual surface before raising the cap vertically clear of the boards.
    return point.clone().addScaledVector(across, width).add(new THREE.Vector3(0, slab.thicknessM / Math.abs(normal.y) + 0.005, 0))
  }
  const centre = (point: THREE.Vector3) =>
    raised(point, edgeEnd, 0).lerp(raised(point, otherEnd, 0), 0.5).add(new THREE.Vector3(0, 0.007, 0))
  const capWidth = 0.065
  const inset = Math.min(capWidth / ridge.length(), 0.25)
  const lower = eave.clone().lerp(peak, inset)
  const upper = peak.clone().lerp(eave, inset)
  const start = centre(lower)
  const end = centre(peak)
  const mesh = new Mesh()
  for (const faceEnd of [edgeEnd, otherEnd]) {
    const outerStart = raised(lower, faceEnd, capWidth)
    const outerEnd = raised(upper, faceEnd, capWidth * 0.55)
    const normal = end.clone().sub(start).cross(outerStart.clone().sub(start)).normalize()
    if (normal.y < 0) normal.negate()
    mesh.poly([centre(eave), start, end, outerEnd, outerStart], normal, () => [0.5, 0.5])
  }
  return mesh.build()
}

/**
 * Protruding log ends as one mesh. Group 0 = long faces and tops (wall wood, UVs aligned with the wall rows),
 * group 1 = the sawn end faces (end grain strip). Faces that touch the wall or the floor are not emitted,
 * so nothing is coplanar with the walls and nothing overlaps them.
 */
export function buildCornerGeometry(ends: LogEnd[], thicknessM: number): THREE.BufferGeometry {
  const sides = new Mesh()
  const grain = new Mesh()
  const { w, h } = WOOD_TILE


  for (const e of ends) {
    const sx = e.corner.endsWith('left') ? -1 : 1
    const sz = e.corner.startsWith('back') ? -1 : 1
    const { x0, x1, z0, z1, y0, y1 } = e
    // Six-sided tail profile: the exposed end has sloping shoulders above and below,
    // matching a traditional chamfered blockhouse log rather than a square peg.
    const projection = e.axis === 'x' ? x1 - x0 : z1 - z0
    const sign = e.axis === 'x' ? sx : sz
    const root = e.axis === 'x' ? (sx > 0 ? x0 : x1) : (sz > 0 ? z0 : z1)
    const bevel = Math.min((y1 - y0) * 0.12, projection * 0.3)
    const profile = [[0, y0], [projection - bevel, y0], [projection, y0 + bevel],
      [projection, y1 - bevel], [projection - bevel, y1], [0, y1]]
    const lo = e.axis === 'x' ? z0 : x0
    const hi = e.axis === 'x' ? z1 : x1
    const point = (u: number, y: number, v: number) => e.axis === 'x'
      ? new THREE.Vector3(root + sign * u, y, v)
      : new THREE.Vector3(v, y, root + sign * u)
    const sideUV = (p: THREE.Vector3): [number, number] => [
      (e.axis === 'x' ? p.x : p.z) / w, p.y / h,
    ]
    for (const v of [lo, hi]) {
      const normal = e.axis === 'x' ? new THREE.Vector3(0, 0, v === lo ? -1 : 1)
        : new THREE.Vector3(v === lo ? -1 : 1, 0, 0)
      sides.poly(profile.map(([u, y]) => point(u!, y!, v)), normal, sideUV)
    }
    for (let i = 0; i < profile.length - 1; i++) {
      const [u, y] = profile[i]!
      const [un, yn] = profile[i + 1]!
      const normal = e.axis === 'x' ? new THREE.Vector3(sign * (yn! - y!), -(un! - u!), 0)
        : new THREE.Vector3(0, -(un! - u!), sign * (yn! - y!))
      normal.normalize()
      // Keep sawn grain continuous across both bevels and the end face.
      const endFace = i >= 1 && i <= 3
      const target = endFace ? grain : sides
      target.poly([point(u!, y!, lo), point(un!, yn!, lo), point(un!, yn!, hi), point(u!, y!, hi)], normal,
        endFace ? (p) => [
          0.06 + 0.88 * (e.axis === 'x' ? p.z - z0 : p.x - x0) / thicknessM,
          // Sample inside a course, avoiding the painted black notch at its edge.
          Math.floor(e.course / 2) % 8 * 0.1 + 0.012 + 0.076 * (p.y - y0) / (y1 - y0),
        ] : (p) => [
          (e.axis === 'x' ? p.x : p.z) / w,
          // Horizontal shoulders show longitudinal grain, not a stretched wall seam.
          (e.axis === 'x' ? p.z : p.x) / h,
        ])
    }

  }
  const split = sides.idx.length
  const base = sides.pos.length / 3
  sides.pos.push(...grain.pos)
  sides.nor.push(...grain.nor)
  sides.uv.push(...grain.uv)
  sides.idx.push(...grain.idx.map((i) => i + base))
  return sides.build(split)
}
