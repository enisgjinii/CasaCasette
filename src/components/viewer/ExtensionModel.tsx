import type { CabinConfiguration } from '@/domain/cabin/types'
import { wallFrame } from '@/domain/geometry/walls'
import { EXTENSION_ROOF_OVERHANG_M } from '@/domain/geometry/extension'
import { LeanToRoof } from './LeanToRoof'
import { LogRailing } from './LogRailing'
import { beamMaterial, timberWallMaterial, floorMaterial, roofEdgeMaterial, roofMaterial } from './materials'

interface Props {
  config: CabinConfiguration
  extension: NonNullable<CabinConfiguration['extension']>
}

const POST = 0.09
const INSET = 0.06
const BALUSTER = 0.026
const RAIL = 0.05
const ROOF_T = 0.06
const ROOF_OVERHANG = EXTENSION_ROOF_OVERHANG_M
const WALL_TUCK = 0.08

/**
 * Procedural exterior extension: deck with rim joists, posts and rafters, a lean-to / flat cover,
 * and a proper railing with balusters. All geometry lives in the attachment wall's local frame
 * (+x along the wall, +z outward, +y up).
 */
export function ExtensionModel({ config, extension: ext }: Props) {
  const frame = wallFrame(ext.wall, config.dimensions.widthM, config.dimensions.depthM)
  const wood = config.finishes.woodTone
  const beam = beamMaterial()

  const u0 = ext.offsetM
  const u1 = ext.offsetM + ext.widthM
  const cx = (u0 + u1) / 2

  const deckTop = ext.deckElevationM + ext.deckThicknessM
  const deckZ0 = -WALL_TUCK
  const deckDepth = ext.depthM + WALL_TUCK
  const deckCz = deckZ0 + deckDepth / 2
  const covered = ext.covered
  const flat = ext.roofStyle === 'flat'
  const gable = ext.roofStyle === 'gable'
  const pitch = covered && !flat ? (ext.roofPitchDeg * Math.PI) / 180 : 0
  const tan = Math.tan(pitch)

  const roofZ = ext.depthM + ROOF_OVERHANG
  const roofWidth = ext.widthM + 0.2
  const roofStartY = config.dimensions.wallHeightM - 0.02
  const roofLowY = roofStartY - (roofWidth / 2) * tan
  const roofSlope = (roofWidth / 2) / Math.max(0.001, Math.cos(pitch))
  const roofMidY = (roofStartY + roofLowY) / 2

  const railTop = deckTop + ext.railing.heightM
  const frontZ = ext.depthM - INSET

  // Gable porch posts run from the deck to the roof underside at the outer edge.
  const postZ = ext.depthM - POST / 2
  const supportUs = [u0 + POST / 2, u1 - POST / 2]
  const postTop = roofStartY - (roofWidth / 2) * tan - 0.1
  const postH = Math.max(POST, postTop - deckTop)

  // Railing segments along the front, split by the centred entry gap.
  const inner0 = u0 + INSET
  const inner1 = u1 - INSET
  const gap = Math.min(Math.max(0, ext.railing.entryGapM), Math.max(0, inner1 - inner0 - 0.2))
  const gap0 = (inner0 + inner1) / 2 - gap / 2
  const gap1 = gap0 + gap

  const balustersX = (from: number, to: number, z: number, key: string) => {
    const len = to - from
    if (len <= 0.05) return null
    const count = Math.max(1, Math.round(len / 0.14))
    return Array.from({ length: count + 1 }, (_, i) => {
      const x = from + (len * i) / count
      return (
        <mesh key={`${key}-b${i}`} position={[x, deckTop + RAIL + (ext.railing.heightM - RAIL) / 2, z]} material={beam} castShadow>
          <boxGeometry args={[BALUSTER, ext.railing.heightM - RAIL, BALUSTER]} />
        </mesh>
      )
    })
  }

  const balustersZ = (from: number, to: number, x: number, key: string) => {
    const len = to - from
    if (len <= 0.05) return null
    const count = Math.max(1, Math.round(len / 0.14))
    return Array.from({ length: count + 1 }, (_, i) => {
      const z = from + (len * i) / count
      return (
        <mesh key={`${key}-b${i}`} position={[x, deckTop + RAIL + (ext.railing.heightM - RAIL) / 2, z]} material={beam} castShadow>
          <boxGeometry args={[BALUSTER, ext.railing.heightM - RAIL, BALUSTER]} />
        </mesh>
      )
    })
  }

  return (
    <group position={frame.origin} rotation={[0, frame.rotationY, 0]}>
      {/* deck and rim */}
      <mesh position={[cx, ext.deckElevationM + ext.deckThicknessM / 2, deckCz]} castShadow receiveShadow material={floorMaterial(wood)}>
        <boxGeometry args={[ext.widthM, ext.deckThicknessM, deckDepth]} />
      </mesh>
      {/* rim joist around the three exposed sides */}
      <mesh position={[cx, deckTop - 0.09, ext.depthM - 0.03]} material={beam} castShadow>
        <boxGeometry args={[ext.widthM, 0.18, 0.06]} />
      </mesh>
      <mesh position={[u0 + 0.03, deckTop - 0.09, deckCz]} material={beam} castShadow>
        <boxGeometry args={[0.06, 0.18, deckDepth]} />
      </mesh>
      <mesh position={[u1 - 0.03, deckTop - 0.09, deckCz]} material={beam} castShadow>
        <boxGeometry args={[0.06, 0.18, deckDepth]} />
      </mesh>
      {ext.deckElevationM > 0.04 && (
        <>
          {([
            [u0 + 0.1, deckZ0 + 0.1],
            [u1 - 0.1, deckZ0 + 0.1],
            [u0 + 0.1, ext.depthM - 0.1],
            [u1 - 0.1, ext.depthM - 0.1],
          ] as const).map(([x, z], i) => (
            <mesh key={`leg-${i}`} position={[x, ext.deckElevationM / 2, z]} material={beam} castShadow>
              <boxGeometry args={[0.1, ext.deckElevationM + 0.02, 0.1]} />
            </mesh>
          ))}
        </>
      )}

      {/* covered structure */}
      {covered && !gable && <LeanToRoof config={config} extension={ext} deckTop={deckTop} pitch={pitch} />}
      {covered && gable && (
        <>
          {supportUs.map((u, i) => (
            <mesh key={`post-${i}`} position={[u, deckTop + postH / 2, postZ]} material={beam} castShadow>
              <boxGeometry args={[POST, postH, POST]} />
            </mesh>
          ))}
            <>
              {([-1, 1] as const).map((side) => (
                <mesh key={`gable-plane-${side}`} position={[cx + side * roofWidth / 4, roofMidY, roofZ / 2]} rotation={[0, 0, -side * pitch]} castShadow receiveShadow material={roofMaterial(ext.roofIndependent ? ext.roofCovering : (ext.roofCovering || config.roof.covering))}>
                  <boxGeometry args={[roofSlope, ROOF_T, roofZ]} />
                </mesh>
              ))}
              <mesh position={[cx, roofStartY + ROOF_T / 2, roofZ / 2]} material={roofEdgeMaterial(ext.roofCovering)} castShadow>
                <boxGeometry args={[0.08, 0.08, roofZ]} />
              </mesh>
              {Array.from({ length: ext.postCount }, (_, i) => {
                const z = ROOF_OVERHANG / 2 + i * (ext.depthM / Math.max(1, ext.postCount - 1))
                return ([-1, 1] as const).map((side) => (
                  <mesh key={`gable-rafter-${i}-${side}`} position={[cx + side * roofSlope / 4, roofMidY - ROOF_T / 2, z]} rotation={[0, 0, -side * pitch]} material={beam} castShadow>
                    <boxGeometry args={[roofSlope / 2, 0.09, 0.06]} />
                  </mesh>
                ))
              })}
            </>
        </>
      )}

      {/* railing: corner posts, top and bottom rails, balusters */}
      {ext.railing.enabled && ext.railing.style === 'logs' && (
        <LogRailing u0={u0} u1={u1} depthM={ext.depthM} heightM={ext.railing.heightM} entryGapM={ext.railing.entryGapM}
          deckTop={deckTop} material={timberWallMaterial(wood, 'none')} />
      )}
      {ext.railing.enabled && ext.railing.style !== 'logs' && (
        <>
          {!covered &&
            ([
              [u0 + INSET, frontZ],
              [u1 - INSET, frontZ],
            ] as const).map(([x, z], i) => (
              <mesh key={`rail-post-${i}`} position={[x, deckTop + ext.railing.heightM / 2, z]} material={beam} castShadow>
                <boxGeometry args={[POST, ext.railing.heightM, POST]} />
              </mesh>
            ))}

          {[
            { from: inner0, to: gap > 0.04 ? gap0 : (inner0 + inner1) / 2, key: 'front-l' },
            { from: gap > 0.04 ? gap1 : inner1, to: inner1, key: 'front-r' },
          ].map((s) =>
            s.to - s.from > 0.04 ? (
              <group key={s.key}>
                <mesh position={[(s.from + s.to) / 2, railTop, frontZ]} material={beam} castShadow>
                  <boxGeometry args={[s.to - s.from, RAIL, RAIL]} />
                </mesh>
                <mesh position={[(s.from + s.to) / 2, deckTop + RAIL, frontZ]} material={beam} castShadow>
                  <boxGeometry args={[s.to - s.from, RAIL, RAIL]} />
                </mesh>
                {balustersX(s.from, s.to, frontZ, s.key)}
              </group>
            ) : null,
          )}

          {[u0 + INSET, u1 - INSET].map((x, i) => (
            <group key={`side-${i}`}>
              <mesh position={[x, railTop, ext.depthM / 2 - INSET / 2]} material={beam} castShadow>
                <boxGeometry args={[RAIL, RAIL, ext.depthM - INSET]} />
              </mesh>
              <mesh position={[x, deckTop + RAIL, ext.depthM / 2 - INSET / 2]} material={beam} castShadow>
                <boxGeometry args={[RAIL, RAIL, ext.depthM - INSET]} />
              </mesh>
              {balustersZ(0, ext.depthM - INSET, x, `side-${i}`)}
            </group>
          ))}
        </>
      )}
    </group>
  )
}
