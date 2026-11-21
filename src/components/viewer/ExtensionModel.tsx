import type { CabinConfiguration } from '@/domain/cabin/types'
import { wallFrame } from '@/domain/geometry/walls'
import { EXTENSION_ROOF_OVERHANG_M } from '@/domain/geometry/extension'
import { beamMaterial, floorMaterial, roofEdgeMaterial, roofMaterial } from './materials'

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
  const roofLowY = roofStartY - (gable ? roofWidth / 2 : roofZ) * tan
  const roofSlope = (gable ? roofWidth / 2 : roofZ) / Math.max(0.001, Math.cos(pitch))
  const roofMidY = (roofStartY + roofLowY) / 2

  const railTop = deckTop + ext.railing.heightM
  const frontZ = ext.depthM - INSET

  // Covered posts run from the deck to the roof underside at the outer edge.
  const postUs = Array.from({ length: ext.postCount }, (_, i) => {
    const t = ext.postCount <= 1 ? 0.5 : i / (ext.postCount - 1)
    return u0 + POST / 2 + t * (ext.widthM - POST)
  })
  const postZ = ext.depthM - POST / 2
  const supportUs = gable ? [u0 + POST / 2, u1 - POST / 2] : postUs
  const postTop = roofStartY - (gable ? roofWidth / 2 : postZ) * tan - 0.1
  const postH = Math.max(POST, postTop - deckTop)

  // Stepped wall corbels echo the layered timber brackets on the reference veranda.
  // Each lower course starts farther out while keeping a shared outer edge.
  const corbelSteps = Array.from({ length: 4 }, (_, i) => {
    const depth = Math.max(0.14, 0.44 - i * 0.09)
    const startZ = 0.06 + i * 0.09
    return {
      depth,
      position: [0, roofStartY - 0.09 - i * 0.045, startZ + depth / 2] as [number, number, number],
    }
  })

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

      {/* covered structure: posts, rafters and roof */}
      {covered && (
        <>
          {supportUs.map((u, i) => (
            <mesh key={`post-${i}`} position={[u, deckTop + postH / 2, postZ]} material={beam} castShadow>
              <boxGeometry args={[POST, postH, POST]} />
            </mesh>
          ))}
          {!gable && supportUs.map((u, supportIndex) => (
            <group key={`wall-corbel-${supportIndex}`}>
              {corbelSteps.map((step, stepIndex) => (
                <mesh
                  key={`wall-corbel-${supportIndex}-${stepIndex}`}
                  position={[u, step.position[1], step.position[2]]}
                  material={beam}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[0.13, 0.055, step.depth]} />
                </mesh>
              ))}
            </group>
          ))}
          {!gable && postUs.map((u, i) => (
            <mesh
              key={`rafter-${i}`}
              position={[u, roofMidY - ROOF_T / 2 - 0.045, roofZ / 2]}
              rotation={[pitch, 0, 0]}
              material={beam}
              castShadow
            >
              <boxGeometry args={[0.06, 0.09, roofSlope]} />
            </mesh>
          ))}
          {gable ? (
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
          ) : (
            <>
              <mesh
                position={[cx, flat ? roofStartY : roofMidY, roofZ / 2]}
                rotation={[pitch, 0, 0]}
                castShadow
                receiveShadow
                material={roofMaterial(ext.roofIndependent ? ext.roofCovering : (ext.roofCovering || config.roof.covering))}
              >
                <boxGeometry args={[roofWidth, ROOF_T, flat ? roofZ : roofSlope]} />
              </mesh>
          {/* roof edge trim */}
          {gable ? (
            <>
              {[-1, 1].map((side) => (
                <mesh key={`gable-eave-${side}`} position={[cx + side * roofWidth / 2, roofLowY - 0.04, roofZ / 2]} material={roofEdgeMaterial(ext.roofCovering)} castShadow>
                  <boxGeometry args={[0.1, 0.12, roofZ]} />
                </mesh>
              ))}
              {[-1, 1].flatMap((side) => [-1, 1].map((end) => (
                <mesh key={`gable-rake-${side}-${end}`} position={[cx + side * roofWidth / 4, roofMidY, end === -1 ? 0 : roofZ]} rotation={[0, 0, -side * pitch]} material={roofEdgeMaterial(ext.roofCovering)} castShadow>
                  <boxGeometry args={[roofSlope, 0.1, 0.06]} />
                </mesh>
              )))}
            </>
          ) : (
            <>
              <mesh position={[cx, roofLowY - ROOF_T / 2 - 0.04, roofZ - 0.02]} material={roofEdgeMaterial(ext.roofCovering)} castShadow>
                <boxGeometry args={[roofWidth + 0.02, 0.12, 0.05]} />
              </mesh>
              {[u0 - 0.09, u1 + 0.09].map((x, i) => (
                <mesh key={`fascia-${i}`} position={[x, roofMidY - ROOF_T / 2 - 0.03, roofZ / 2]} rotation={[pitch, 0, 0]} material={roofEdgeMaterial(ext.roofCovering)} castShadow>
                  <boxGeometry args={[0.04, 0.1, roofSlope]} />
                </mesh>
              ))}
            </>
          )}
            </>
          )}
        </>
      )}

      {/* railing: corner posts, top and bottom rails, balusters */}
      {ext.railing.enabled && (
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
