import type * as THREE from 'three'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { EXTENSION_ROOF_OVERHANG_M } from '@/domain/geometry/extension'
import { floorMaterial, roofMaterial, timberWallMaterial } from './materials'

const POST = 0.09
const BOARD = 0.028
const RAFTER = { w: 0.05, h: 0.09 }
const BEAM_H = 0.11
const RAFTER_SPACING = 0.6

/**
 * Single-pitch roof built the way it would be carpentered: a ledger on the wall, posts carrying a front
 * beam, rafters from ledger to eave, boards and covering on top, then fascia and barge boards.
 * Local frame of the attachment wall: +x along the wall, +z outward, +y up.
 */
export function LeanToRoof({ config, extension: ext, deckTop, pitch }: {
  config: CabinConfiguration
  extension: NonNullable<CabinConfiguration['extension']>
  deckTop: number
  /** Radians; zero for a flat cover. */
  pitch: number
}) {
  const timber = timberWallMaterial(config.finishes.woodTone, 'none')
  const covering = roofMaterial(ext.roofIndependent ? ext.roofCovering : config.roof.covering)
  const boards = floorMaterial(config.finishes.woodTone)
  const cx = ext.offsetM + ext.widthM / 2
  const width = ext.widthM + 0.2
  const run = ext.depthM + EXTENSION_ROOF_OVERHANG_M
  const length = run / Math.cos(pitch)
  /** Underside of the roof boards where they meet the wall. */
  const top = config.dimensions.wallHeightM - 0.04
  const underAt = (z: number) => top - z * Math.tan(pitch)

  const postZ = ext.depthM - POST / 2
  const beamTop = underAt(postZ) - RAFTER.h / Math.cos(pitch)
  const postHeight = Math.max(POST, beamTop - BEAM_H - deckTop)
  const posts = Array.from({ length: ext.postCount }, (_, i) =>
    ext.offsetM + POST / 2 + (ext.postCount <= 1 ? 0.5 : i / (ext.postCount - 1)) * (ext.widthM - POST))
  const rafterCount = Math.max(2, Math.ceil(ext.widthM / RAFTER_SPACING) + 1)
  const rafters = Array.from({ length: rafterCount }, (_, i) =>
    -ext.widthM / 2 + RAFTER.w / 2 + (i / (rafterCount - 1)) * (ext.widthM - RAFTER.w))

  const box = (key: string, position: [number, number, number], size: [number, number, number], material: THREE.Material = timber, rotation?: [number, number, number]) => (
    <mesh key={key} position={position} rotation={rotation} material={material} castShadow receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  )
  const brace = 0.36

  return (
    <group>
      {box('ledger', [cx, top - RAFTER.h - 0.045, 0.025], [ext.widthM, 0.1, 0.05])}
      {box('beam', [cx, beamTop - BEAM_H / 2, postZ], [ext.widthM + 0.08, BEAM_H, POST])}
      {posts.map((x, i) => box(`post${i}`, [x, deckTop + postHeight / 2, postZ], [POST, postHeight, POST]))}
      {/* Knee braces from each post into the front beam. */}
      {posts.flatMap((x, i) => [i > 0 ? -1 : 0, i < posts.length - 1 ? 1 : 0].filter(Boolean).map((side) =>
        box(`brace${i}:${side}`, [x + (side * brace) / 2, beamTop - BEAM_H - brace / 2, postZ], [Math.SQRT2 * brace, 0.05, 0.05], timber, [0, 0, side * Math.PI / 4])))}
      <group position={[cx, top, 0]} rotation={[pitch, 0, 0]}>
        {box('deck', [0, BOARD / 2, length / 2], [width, BOARD, length], boards)}
        {box('cover', [0, BOARD + 0.008, length / 2], [width + 0.01, 0.016, length + 0.01], covering)}
        {rafters.map((x, i) => box(`rafter${i}`, [x, -RAFTER.h / 2, (length - 0.03) / 2], [RAFTER.w, RAFTER.h, length - 0.03]))}
        {box('fascia', [0, -0.025, length + 0.012], [width + 0.04, 0.12, 0.024])}
        {[-1, 1].map((side) => box(`barge${side}`, [side * (width / 2 + 0.012), -0.025, length / 2], [0.024, 0.12, length]))}
      </group>
    </group>
  )
}
