import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { cornerLogEnds } from '@/domain/geometry/corners'
import { roofHeightAt, wallThicknessM } from '@/domain/geometry/walls'
import { buildCornerGeometry } from './buildGeometry'
import { beamMaterial, endGrainMaterial, wallMaterial } from './materials'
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

/**
 * Protruding corner joints: interlocking log ends built from the shared `cornerLogEnds` definition (the 2D plan draws
 * the same rectangles). One merged mesh per cabin; faces touching the walls are not emitted.
 */
export function CornerLogEnds({ config }: { config: CabinConfiguration }) {
  const { dimensions, wallThicknessMm, roof, cornerJoint } = config
  const geometry = useMemo(
    () => buildCornerGeometry(cornerLogEnds(config), wallThicknessM(config)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dimensions, wallThicknessMm, roof, cornerJoint],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  const tone = config.finishes.woodTone
  const materials = useMemo(() => [wallMaterial(tone, 'none'), endGrainMaterial(tone)], [tone])
  return <mesh geometry={geometry} material={materials} castShadow receiveShadow />
}

/** Purlin ends sticking out of the gable walls under the roof edge (gable roofs with an overhang). */
export function Purlins({ config }: { config: CabinConfiguration }) {
  const { widthM: W, depthM: D, wallHeightM: H } = config.dimensions
  const { overhangM: o, pitchDeg, type } = config.roof
  if (type !== 'gable' || o < 0.1) return null
  const tan = Math.tan(pitchDeg * DEG)
  const len = o + 0.03
  const out: { x: number; y: number; z: number }[] = []
  for (const gz of [1, -1])
    for (const s of [-1, 1])
      for (const k of [0.22, 0.52, 0.82]) {
        const x = s * k * (W / 2)
        out.push({ x, y: H + (W / 2 - Math.abs(x)) * tan - 0.075, z: gz * (D / 2 + len / 2 - 0.02) })
      }
  return (
    <>
      {out.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]} material={beamMaterial()} castShadow>
          <boxGeometry args={[0.09, 0.12, len]} />
        </mesh>
      ))}
    </>
  )
}
