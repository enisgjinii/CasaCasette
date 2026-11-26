import { frontRoofOverhang, gableTimbers, rearRoofOverhang } from '@/domain/geometry/roofs'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { ROOF_LIMITS } from '@/data/limits'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { roofHeightAt, wallThicknessM } from '@/domain/geometry/walls'
import { timberWallMaterial } from './materials'
import { WOOD_TILE, tenonTexture, woodTexture } from './textures'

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
        <mesh key={i} position={[p.x, p.h / 2, p.z]} material={materials[i]} castShadow receiveShadow>
          <boxGeometry args={[s, p.h, s]} />
        </mesh>
      ))}
    </>
  )
}

interface Tier { reach: number; bottom: number }

/**
 * One continuous corbel carved from the stacked timbers at a single x position: each tier ends in a
 * rounded cheek, and the top follows the roof underside so no gap shows beneath the boards.
 */
function corbelGeometry(config: CabinConfiguration, x: number, width: number, tiers: Tier[], top: number) {
  const wallFace = config.dimensions.depthM / 2
  const embed = wallThicknessM(config) / 2
  const profile = new THREE.Shape()
  profile.moveTo(-embed, top)
  profile.lineTo(tiers[0]!.reach, top)
  let above = top
  tiers.forEach(({ reach, bottom }, i) => {
    const next = tiers[i + 1]?.reach ?? 0
    const round = Math.min(0.065, (above - bottom) * 0.65, (reach - next) * 0.8)
    profile.lineTo(reach, bottom + round)
    profile.quadraticCurveTo(reach, bottom, reach - round, bottom)
    if (i < tiers.length - 1) profile.lineTo(next, bottom)
    above = bottom
  })
  profile.lineTo(-embed, above)
  profile.closePath()
  const geometry = new THREE.ExtrudeGeometry(profile, { depth: width, bevelEnabled: false, curveSegments: 10 })
    .translate(0, 0, -width / 2).rotateY(-Math.PI / 2).translate(x, 0, wallFace)
  const position = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(position.getY(i) - top) < 1e-5) position.setY(i, roofHeightAt(config, position.getX(i), position.getZ(i)))
    // Same texel scale as the wall boards, so the grain matches.
    uv.setXY(i, uv.getX(i) / WOOD_TILE.w, uv.getY(i) / WOOD_TILE.h)
  }
  geometry.computeVertexNormals()
  return geometry
}

function corbelGeometries(config: CabinConfiguration) {
  const columns = new Map<number, ReturnType<typeof gableTimbers>>()
  for (const timber of gableTimbers(config)) columns.set(timber.center[0], [...(columns.get(timber.center[0]) ?? []), timber])
  return [...columns].map(([x, stack]) => {
    const ordered = [...stack].sort((a, b) => b.center[1] - a.center[1])
    const tiers = ordered.map(({ center, size }) => ({
      reach: center[2] + size[2] / 2 - config.dimensions.depthM / 2,
      bottom: center[1] - size[1] / 2,
    }))
    return corbelGeometry(config, x, ordered[0]!.size[0], tiers, ordered[0]!.center[1] + ordered[0]!.size[1] / 2)
  })
}

const BARGE_H = 0.145
const BOARD_T = 0.035

/** Carved boss covering the joint of the two barge boards at the peak. */
const finial = (() => {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0.085)
  shape.lineTo(0.07, 0.025)
  shape.lineTo(0.048, -0.13)
  shape.lineTo(0, -0.2)
  shape.lineTo(-0.048, -0.13)
  shape.lineTo(-0.07, 0.025)
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }).translate(0, 0, -0.0125)
})()

/** Front corbels, plus barge boards on both gable ends and a fascia along both eaves. */
export function Purlins({ config }: { config: CabinConfiguration }) {
  const { widthM: W, depthM: D } = config.dimensions
  const { overhangM: o, pitchDeg, type } = config.roof
  const geometries = useMemo(() => corbelGeometries(config), [config])
  const timber = timberWallMaterial(config.finishes.woodTone, 'none')
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries])
  if (type !== 'gable') return null
  const halfSpan = W / 2 + o
  const thickness = config.roof.boardThicknessM ?? ROOF_LIMITS.slabThicknessM
  const front = D / 2 + frontRoofOverhang(config)
  const back = -(D / 2 + rearRoofOverhang(config))
  return (
    <>
      {[-1, 1].flatMap((side) => [front + BOARD_T / 2, back - BOARD_T / 2].map((z) => (
        <mesh key={`${side}:${z}`}
          position={[side * halfSpan / 2, roofHeightAt(config, side * halfSpan / 2, 0) + thickness - BARGE_H / 2 + 0.03, z]}
          rotation={[0, 0, -side * pitchDeg * DEG]} material={timber} castShadow receiveShadow>
          <boxGeometry args={[halfSpan / Math.cos(pitchDeg * DEG) + 0.03, BARGE_H, BOARD_T]} />
        </mesh>
      )))}
      {[front + BOARD_T + 0.014, back - BOARD_T - 0.014].map((z) => (
        <mesh key={`finial${z}`} geometry={finial} material={timber} castShadow receiveShadow
          position={[0, roofHeightAt(config, 0, 0) + thickness / Math.cos(pitchDeg * DEG) - 0.015, z]} />
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (halfSpan + BOARD_T / 2), roofHeightAt(config, side * halfSpan, 0) - 0.02, (front + back) / 2]}
          material={timber} castShadow receiveShadow>
          <boxGeometry args={[BOARD_T, 0.095, front - back]} />
        </mesh>
      ))}
      {frontRoofOverhang(config) > ROOF_LIMITS.frontOverhang.postsFromM && [-1, 1].map((side) => {
        const post = 0.09
        const x = side * (W / 2 - post / 2)
        const z = front - 0.12
        const under = roofHeightAt(config, side * W / 2, 0)
        const length = z - D / 2
        return (
          <group key={`post${side}`}>
            <mesh position={[x, (under - 0.1) / 2 - 0.016, z]} material={timber} castShadow receiveShadow>
              <boxGeometry args={[post, under - 0.1 + 0.032, post]} />
            </mesh>
            {/* Side beam from the front wall to the post head. */}
            <mesh position={[x, under - 0.05, D / 2 + (length + post / 2) / 2]} material={timber} castShadow receiveShadow>
              <boxGeometry args={[post, 0.1, length + post / 2]} />
            </mesh>
          </group>
        )
      })}
      {/* A front canopy hangs where the corbels would be. */}
      {!(config.extension?.covered && config.extension.wall === 'front') && geometries.map((geometry, i) => (
        <mesh key={i} geometry={geometry} material={timber} castShadow receiveShadow />
      ))}
    </>
  )
}
