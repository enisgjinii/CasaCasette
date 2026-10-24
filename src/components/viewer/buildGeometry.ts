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
    const b = pts[1]!
    const c = pts[2]!
    const wound = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).dot(normal) >= 0
    const ordered = wound ? pts : [...pts].reverse()
    const base = this.pos.length / 3
    for (const p of ordered) {
      this.pos.push(p.x, p.y, p.z)
      this.nor.push(normal.x, normal.y, normal.z)
      this.uv.push(...uvOf(p))
    }
    for (let i = 1; i < ordered.length - 1; i++) this.idx.push(base, base + i, base + i + 1)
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
export function buildWallGeometry(model: WallModel): THREE.BufferGeometry {
  const m = new Mesh()
  const t = model.thicknessM
  const { w, h } = WOOD_TILE
  const front = new THREE.Vector3(0, 0, 1)
  const back = new THREE.Vector3(0, 0, -1)

  for (const piece of model.pieces) {
    const poly = piece.polygon
    m.poly(poly.map(([u, v]) => new THREE.Vector3(u, v, 0)), front, (p) => [p.x / w, p.y / h])
    m.poly(poly.map(([u, v]) => new THREE.Vector3(u, v, -t)), back, (p) => [p.x / w, p.y / h])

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
      m.poly(
        [new THREE.Vector3(u1, v1, 0), new THREE.Vector3(u2, v2, 0), new THREE.Vector3(u2, v2, -t), new THREE.Vector3(u1, v1, -t)],
        n,
        (p) => (vertical ? [p.y / w, -p.z / h] : [p.x / w, -p.z / h]),
      )
    }
  }
  return m.build()
}

/** Thick roof slab from the four underside corners, thickened along the (upward) normal. Group 0 = top surface, group 1 = edges and underside. */
export function buildSlabGeometry(slab: RoofSlab): THREE.BufferGeometry {
  const m = new Mesh()
  const c = slab.corners.map((p) => new THREE.Vector3(...p))
  const [c0, c1, , c3] = c as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
  const axisU = c1.clone().sub(c0).normalize()
  const axisV = c3.clone().sub(c0).normalize()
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

/**
 * Protruding log ends as one mesh. Group 0 = long faces and tops (wall wood, UVs aligned with the wall rows),
 * group 1 = the sawn end faces (end grain strip). Faces that touch the wall or the floor are not emitted,
 * so nothing is coplanar with the walls and nothing overlaps them.
 */
export function buildCornerGeometry(ends: LogEnd[], thicknessM: number): THREE.BufferGeometry {
  const sides = new Mesh()
  const grain = new Mesh()
  const { w, h } = WOOD_TILE
  const quad = (target: Mesh, a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number], n: [number, number, number], uvOf: (p: THREE.Vector3) => [number, number]) =>
    target.poly([a, b, c, d].map((p) => new THREE.Vector3(...p)), new THREE.Vector3(...n), uvOf)

  for (const e of ends) {
    const sx = e.corner.endsWith('left') ? -1 : 1
    const sz = e.corner.startsWith('back') ? -1 : 1
    const { x0, x1, z0, z1, y0, y1 } = e
    // top (and bottom above the first course): wall-wood, UV in plan so the grain runs along the log
    quad(sides, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], (p) => (e.axis === 'x' ? [p.x / w, p.z / h] : [p.z / w, p.x / h]))
    if (e.course > 0) quad(sides, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], (p) => (e.axis === 'x' ? [p.x / w, p.z / h] : [p.z / w, p.x / h]))
    const alongX = (p: THREE.Vector3): [number, number] => [p.x / w, p.y / h]
    const alongZ = (p: THREE.Vector3): [number, number] => [p.z / w, p.y / h]
    // end grain: u spans the log thickness (0..1), v is the height in metres (aligned with the 0.1 m courses)
    if (e.axis === 'x') {
      const xo = sx > 0 ? x1 : x0
      quad(grain, [xo, y0, z0], [xo, y0, z1], [xo, y1, z1], [xo, y1, z0], [sx, 0, 0], (p) => [(p.z - z0) / thicknessM, p.y])
      quad(sides, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], alongX)
      quad(sides, [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], alongX)
    } else {
      const zo = sz > 0 ? z1 : z0
      quad(grain, [x0, y0, zo], [x1, y0, zo], [x1, y1, zo], [x0, y1, zo], [0, 0, sz], (p) => [(p.x - x0) / thicknessM, p.y])
      quad(sides, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], alongZ)
      quad(sides, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], alongZ)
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
