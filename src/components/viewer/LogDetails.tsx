import { frontRoofOverhang, gableTimbers } from '@/domain/geometry/roofs'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { roofHeightAt, wallThicknessM } from '@/domain/geometry/walls'
import { beamMaterial } from './materials'
import { tenonTexture, woodTexture } from './textures'

const DEG = Math.PI / 180

/** Corner posts showing the log ends (end grain + notches), slightly proud of the walls like a log cabin. */
export function CornerPosts({ config }: { config: CabinConfiguration }) {
  const { widthM: W, depthM: D } = config.dimensions
  const s = wallThicknessM(config) + 0.04
  const posts = useMemo(
    () =>
      [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([sx, sz]) => ({
        x: sx! * (W / 2 - s / 2 + 0.02),
        z: sz! * (D / 2 - s / 2 + 0.02),
        h: roofHeightAt(config, sx! * W / 2, sz! * D / 2),
      })),
    [config, W, D, s],
  )
  const materials = useMemo(
    () =>
      posts.map((p) => {
        const m = new THREE.MeshStandardMaterial({ roughness: 0.85 })
        m.map = tenonTexture(p.h, () => {
          m.map = woodTexture('natural')
          m.needsUpdate = true
        })
        return m
      }),
    [posts],
  )
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials])
  return (
    <>
      {posts.map((p, i) => (
        <mesh key={i} position={[p.x, p.h / 2, p.z]} material={materials[i]} castShadow>
          <boxGeometry args={[s, p.h, s]} />
        </mesh>
      ))}
    </>
  )
}

/** Continuous ridge and side timbers with rake trim at the front canopy. */
export function Purlins({ config }: { config: CabinConfiguration }) {
  const { widthM: W, depthM: D } = config.dimensions
  const { overhangM: o, pitchDeg, type } = config.roof
  if (type !== 'gable') return null
  const timbers = gableTimbers(config)
  return (
    <>
      {frontRoofOverhang(config) > o && [-1, 1].map((side) => {
        const halfSpan = W / 2 + o
        const fasciaHeight = 0.075
        const fasciaDepth = 0.024
        return (
          <mesh key={side}
            position={[side * halfSpan / 2, roofHeightAt(config, side * halfSpan / 2, 0) - 0.015, D / 2 + frontRoofOverhang(config) - fasciaDepth / 2]}
            rotation={[0, 0, -side * pitchDeg * DEG]} material={beamMaterial()} castShadow receiveShadow>
            <boxGeometry args={[halfSpan / Math.cos(pitchDeg * DEG), fasciaHeight, fasciaDepth]} />
          </mesh>
        )
      })}
      {timbers.map((b, i) => (
        <mesh key={i} position={b.center} material={beamMaterial()} castShadow>
          <boxGeometry args={b.size} />
        </mesh>
      ))}
    </>
  )
}
