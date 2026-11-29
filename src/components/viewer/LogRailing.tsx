import type * as THREE from 'three'
import { LOG_CAP_WIDTH as CAP, LOG_POST_WIDTH as POST, logRailingPlan } from './deckGeometry'

const COURSE_H = 0.095
const BOARD = 0.045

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
  const { left, right, front, frontPosts, frontRuns, capRuns, sideCapEnd } = logRailingPlan(u0, u1, depthM, entryGapM)
  const courses = Math.max(2, Math.floor((heightM - 0.06) / (COURSE_H * 1.6)))
  const step = (heightM - 0.06) / courses
  const runs: [[number, number], [number, number]][] = [
    ...frontRuns.map(([start, end]): [[number, number], [number, number]] => [[start, front], [end, front]]),
    [[left, 0], [left, front]],
    [[right, 0], [right, front]],
  ]
  const box = (key: string, position: [number, number, number], size: [number, number, number]) => (
    <mesh key={key} position={position} material={material} castShadow receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  )
  const capY = deckTop + heightM - 0.02

  return (
    <group>
      {frontPosts.map((x, i) => box(`post${i}`, [x, deckTop + (heightM - 0.04) / 2, front], [POST, heightM - 0.04, POST]))}
      {capRuns.map(([start, end], i) => box(`front-cap${i}`, [(start + end) / 2, capY, front], [end - start, 0.04, CAP]))}
      {[left, right].map((x, i) => box(`side-cap${i}`, [x, capY, sideCapEnd / 2], [CAP, 0.04, sideCapEnd]))}
      {runs.map(([[x0, z0], [x1, z1]], r) => {
        const alongX = z0 === z1
        const length = alongX ? x1 - x0 : z1 - z0
        if (length <= 0.05) return null
        const cx = (x0 + x1) / 2
        const cz = (z0 + z1) / 2
        return (
          <group key={r}>
            {/* Stagger the courses and end each board inside its post. */}
            {Array.from({ length: courses }, (_, i) =>
              box(`c${i}`, [cx, deckTop + 0.03 + step * i + COURSE_H / 2 + (alongX ? 0 : 0.025), cz],
                alongX ? [length, COURSE_H, BOARD] : [BOARD, COURSE_H, length]))}
          </group>
        )
      })}
    </group>
  )
}
