import type { CabinConfiguration } from '@/domain/cabin/types'
import { wallFrame } from '@/domain/geometry/walls'
import { beamMaterial, floorMaterial, roofMaterial } from './materials'

interface Props {
  config: CabinConfiguration
  extension: NonNullable<CabinConfiguration['extension']>
}

/** Procedural exterior extension: deck, frame, posts, optional roof and railing. */
export function ExtensionModel({ config, extension: ext }: Props) {
  const frame = wallFrame(ext.wall, config.dimensions.widthM, config.dimensions.depthM)
  const wood = config.finishes.woodTone
  const cx = ext.offsetM + ext.widthM / 2
  const cz = ext.depthM / 2
  const deckY = ext.deckElevationM + ext.deckThicknessM / 2
  const tan = Math.tan((ext.roofPitchDeg * Math.PI) / 180)
  const roofBase = config.dimensions.wallHeightM
  const roofFront = roofBase - ext.depthM * tan
  const roofMidY = (roofBase + roofFront) / 2
  const roofDepth = ext.depthM / Math.max(0.001, Math.cos((ext.roofPitchDeg * Math.PI) / 180))

  const postPositions: number[] = []
  for (let i = 0; i < ext.postCount; i++) {
    const t = ext.postCount === 1 ? 0.5 : i / (ext.postCount - 1)
    postPositions.push(ext.offsetM + t * ext.widthM)
  }

  return (
    <group position={frame.origin} rotation={[0, frame.rotationY, 0]}>
      {/* deck */}
      <mesh position={[cx, deckY, cz]} castShadow receiveShadow material={floorMaterial(wood)}>
        <boxGeometry args={[ext.widthM, ext.deckThicknessM, ext.depthM]} />
      </mesh>
      {/* frame beams */}
      <mesh position={[cx, ext.deckElevationM + 0.04, 0.04]} material={beamMaterial()}>
        <boxGeometry args={[ext.widthM, 0.08, 0.08]} />
      </mesh>
      <mesh position={[cx, ext.deckElevationM + 0.04, ext.depthM - 0.04]} material={beamMaterial()}>
        <boxGeometry args={[ext.widthM, 0.08, 0.08]} />
      </mesh>
      <mesh position={[ext.offsetM + 0.04, ext.deckElevationM + 0.04, cz]} material={beamMaterial()}>
        <boxGeometry args={[0.08, 0.08, ext.depthM]} />
      </mesh>
      <mesh position={[ext.offsetM + ext.widthM - 0.04, ext.deckElevationM + 0.04, cz]} material={beamMaterial()}>
        <boxGeometry args={[0.08, 0.08, ext.depthM]} />
      </mesh>
      {/* posts */}
      {(ext.covered || ext.railing.enabled) &&
        postPositions.map((u, i) => (
          <mesh key={`post-${i}`} position={[u, (ext.covered ? roofFront + (roofBase - roofFront) / 2 : ext.railing.heightM / 2), ext.depthM - 0.04]} material={beamMaterial()}>
            <boxGeometry args={[0.08, ext.covered ? roofBase - roofFront + 0.2 : ext.railing.heightM, 0.08]} />
          </mesh>
        ))}
      {/* roof */}
      {ext.covered && (
        <mesh
          position={[cx, roofMidY, cz]}
          rotation={[-(ext.roofPitchDeg * Math.PI) / 180, 0, 0]}
          castShadow
          receiveShadow
          material={roofMaterial(ext.roofIndependent ? ext.roofCovering : (ext.roofCovering || config.roof.covering))}
        >
          <boxGeometry args={[ext.widthM + 0.2, 0.06, roofDepth + 0.2]} />
        </mesh>
      )}
      {/* railing top rail */}
      {ext.railing.enabled && (
        <>
          {/* front rail, split by entry gap */}
          {(() => {
            const gap = ext.railing.entryGapM
            const leftW = (ext.widthM - gap) / 2
            return (
              <>
                <mesh position={[ext.offsetM + leftW / 2, ext.deckElevationM + ext.railing.heightM, ext.depthM - 0.04]} material={beamMaterial()}>
                  <boxGeometry args={[Math.max(0.01, leftW), 0.05, 0.05]} />
                </mesh>
                <mesh position={[ext.offsetM + ext.widthM - leftW / 2, ext.deckElevationM + ext.railing.heightM, ext.depthM - 0.04]} material={beamMaterial()}>
                  <boxGeometry args={[Math.max(0.01, leftW), 0.05, 0.05]} />
                </mesh>
              </>
            )
          })()}
          {/* side rails */}
          <mesh position={[ext.offsetM + 0.04, ext.deckElevationM + ext.railing.heightM, cz]} material={beamMaterial()}>
            <boxGeometry args={[0.05, 0.05, ext.depthM]} />
          </mesh>
          <mesh position={[ext.offsetM + ext.widthM - 0.04, ext.deckElevationM + ext.railing.heightM, cz]} material={beamMaterial()}>
            <boxGeometry args={[0.05, 0.05, ext.depthM]} />
          </mesh>
        </>
      )}
    </group>
  )
}
