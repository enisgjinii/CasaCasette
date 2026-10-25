import type { ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import { FLOOR_DECK_FALLBACK } from './constants'
import type { CabinConfiguration, WallId } from '@/domain/cabin/types'
import { WALL_IDS } from '@/domain/cabin/types'
import { buildRoofSlabs } from '@/domain/geometry/roofs'
import { buildWallModel } from '@/domain/geometry/wallModel'
import { wallFrame } from '@/domain/geometry/walls'
import type { ValidationReport } from '@/domain/validation/validate'
import { buildSlabGeometry, buildWallGeometry } from './buildGeometry'
import { CornerLogEnds, CornerPosts, Purlins } from './LogDetails'
import { OpeningMesh } from './OpeningMesh'
import { ExtensionModel } from './ExtensionModel'
import { floorMaterial, platformMaterial, roofEdgeMaterial, roofMaterial, wallMaterial } from './materials'
import type { Selection } from '@/store/projectStore'

interface Props {
  config: CabinConfiguration
  validation: ValidationReport
  selection: Selection
  showRoof: boolean
  showBase?: boolean
  cutaway?: boolean
  interactive: boolean
  onSelect(selection: Selection): void
  onMoveOpening?(id: string, offsetM: number, sillHeightM?: number): void
}

function useDisposable<T extends { dispose(): void }>(make: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(make, deps)
  useEffect(() => () => value.dispose(), [value])
  return value
}

function Wall({ config, wall, validation, selection, interactive, onSelect, onMoveOpening }: Omit<Props, 'showRoof'> & { wall: WallId }) {
  const [hover, setHover] = useState(false)
  const wallOpeningsKey = JSON.stringify(config.openings.filter((o) => o.wall === wall))
  const { dimensions, wallThicknessMm, roof } = config
  const model = useMemo(
    () => buildWallModel(config, wall),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dimensions, wallThicknessMm, roof, wallOpeningsKey, wall, config.flatCeiling],
  )
  const geometry = useDisposable(() => buildWallGeometry(model), [model])
  const frame = wallFrame(wall, dimensions.widthM, dimensions.depthM)
  const selected = selection?.kind === 'wall' && selection.wall === wall
  const highlight = selected ? 'selected' : hover && interactive ? 'hover' : 'none'

  return (
    <group position={frame.origin} rotation={[0, frame.rotationY, 0]}>
      <mesh
        geometry={geometry}
        material={wallMaterial(config.finishes.woodTone, highlight)}
        castShadow
        onClick={
          interactive
            ? (e: ThreeEvent<MouseEvent>) => {
                if (e.delta > 5) return
                e.stopPropagation()
                onSelect({ kind: 'wall', wall })
              }
            : undefined
        }
        onPointerOver={
          interactive
            ? (e: ThreeEvent<PointerEvent>) => {
                e.stopPropagation()
                setHover(true)
                document.body.style.cursor = 'pointer'
              }
            : undefined
        }
        onPointerOut={
          interactive
            ? () => {
                setHover(false)
                document.body.style.cursor = ''
              }
            : undefined
        }
      />
      {model.holes.map((hole) => {
        const opening = config.openings.find((o) => o.id === hole.id)
        if (!opening) return null
        return (
          <OpeningMesh
            key={hole.id}
            opening={opening}
            hole={hole}
            thicknessM={model.thicknessM}
            tone={config.finishes.woodTone}
            frameFinish={config.finishes.frame}
            glassTint={config.finishes.glassTint}
            selected={selection?.kind === 'opening' && selection.id === hole.id}
            invalid={Boolean(validation.openingIssues[hole.id])}
            interactive={interactive}
            onSelect={(id) => onSelect({ kind: 'opening', id })}
            onDrag={(id, u0, v0) => onMoveOpening?.(id, u0, opening.kind === 'window' ? v0 : undefined)}
          />
        )
      })}
    </group>
  )
}

function Roof({ config }: { config: CabinConfiguration }) {
  const { dimensions, roof } = config
  const slabs = useMemo(() => buildRoofSlabs(config), [dimensions, roof]) // eslint-disable-line react-hooks/exhaustive-deps
  const geometries = useMemo(() => slabs.map(buildSlabGeometry), [slabs])
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries])
  const materials = useMemo(() => [roofMaterial(roof.covering), roofEdgeMaterial(roof.covering)], [roof.covering])
  return (
    <>
      {geometries.map((g, i) => (
        <mesh key={i} geometry={g} material={materials} castShadow receiveShadow />
      ))}
    </>
  )
}

/** The platform reaches down to the ground plane so the cabin never looks like it floats. */
const GROUND_DROP_M = 0.24

export function CabinModel({ config, validation, selection, showRoof, showBase = true, cutaway = false, interactive, onSelect, onMoveOpening }: Props) {
  const { widthM: W, depthM: D } = config.dimensions
  const ft = config.finishes.floorThicknessMm / 1000 || FLOOR_DECK_FALLBACK
  return (
    <group>
      {showBase && <mesh position={[0, -(ft + GROUND_DROP_M) / 2, 0]} material={platformMaterial()}>
        <boxGeometry args={[W + 0.24, GROUND_DROP_M - ft, D + 0.24]} />
      </mesh>}
      {showBase && <mesh position={[0, -ft / 2, 0]} material={floorMaterial(config.finishes.woodTone)} receiveShadow>
        <boxGeometry args={[W, ft, D]} />
      </mesh>}
      {!cutaway && WALL_IDS.map((wall) => (
        <Wall key={wall} wall={wall} config={config} validation={validation} selection={selection} interactive={interactive} onSelect={onSelect} onMoveOpening={onMoveOpening} />
      ))}
      {!cutaway && (config.cornerJoint === 'protruding' ? <CornerLogEnds config={config} /> : <CornerPosts config={config} />)}
      {config.extension && <ExtensionModel config={config} extension={config.extension} />}
      {showRoof && (
        <>
          <Roof config={config} />
          <Purlins config={config} />
        </>
      )}
    </group>
  )
}
