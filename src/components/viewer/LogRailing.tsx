import type * as THREE from 'three'

const COURSE_H = 0.095
const BOARD = 0.045
const POST = 0.085
const TAIL = 0.05

/**
 * Low blockhouse railing: stacked horizontal timbers between short posts, log ends crossing at the
 * corners and a flat cap rail. Local frame of the attachment wall: +x along it, +z outward.
 */
export function LogRailing({ u0, u1, depthM, heightM, entryGapM, deckTop, material }: {
  u0: number
  u1: number
  depthM: number
  heightM: number
  entryGapM: number
  deckTop: number
  material: THREE.Material
}) {
  const left = u0 + POST / 2
  const right = u1 - POST / 2
  const front = depthM - POST / 2
  const gap = Math.min(entryGapM, Math.max(0, right - left - 0.4))
  const middle = (left + right) / 2
  const courses = Math.max(2, Math.floor((heightM - 0.06) / (COURSE_H * 1.6)))
  const step = (heightM - 0.06) / courses
  /** Straight runs as [from, to] points in the x/z plane: two front pieces and the two sides. */
  const runs: [[number, number], [number, number]][] = [
    [[left, front], [middle - gap / 2, front]],
    [[middle + gap / 2, front], [right, front]],
    [[left, 0], [left, front]],
    [[right, 0], [right, front]],
  ]
  const box = (key: string, position: [number, number, number], size: [number, number, number]) => (
    <mesh key={key} position={position} material={material} castShadow receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  )
  const posts: [number, number][] = [[left, front], [right, front], [middle - gap / 2, front], [middle + gap / 2, front]]

  return (
    <group>
      {posts.map(([x, z], i) => box(`post${i}`, [x, deckTop + (heightM - 0.04) / 2, z], [POST, heightM - 0.04, POST]))}
      {runs.map(([[x0, z0], [x1, z1]], r) => {
        const alongX = z0 === z1
        const length = alongX ? x1 - x0 : z1 - z0
        if (length <= 0.05) return null
        const cx = (x0 + x1) / 2
        const cz = (z0 + z1) / 2
        const size = (w: number, h: number, extra: number): [number, number, number] =>
          alongX ? [length + extra, h, w] : [w, h, length + extra]
        return (
          <group key={r}>
            {/* Side courses sit half a course higher, as interlocking logs do. */}
            {Array.from({ length: courses }, (_, i) =>
              box(`c${i}`, [cx, deckTop + 0.03 + step * i + COURSE_H / 2 + (alongX ? 0 : 0.025), cz], size(BOARD, COURSE_H, TAIL * 2)))}
            {box('cap', [cx, deckTop + heightM - 0.02, cz], size(0.13, 0.04, 0.12))}
          </group>
        )
      })}
    </group>
  )
}
