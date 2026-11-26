import type { ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import { FLOOR_DECK_FALLBACK } from './constants'
import type { CabinConfiguration, WallId } from '@/domain/cabin/types'
import { WALL_IDS } from '@/domain/cabin/types'
import { buildRoofSlabs } from '@/domain/geometry/roofs'
import { buildWallModel, type WallSegment } from '@/domain/geometry/wallModel'
import { cabinFootprint, wallSegments } from '@/domain/footprint/segments'
import { wallFrame } from '@/domain/geometry/walls'
import type { ValidationReport } from '@/domain/validation/validate'
import { buildSlabGeometry, buildWallGeometry } from './buildGeometry'
import { CornerPosts, Purlins } from './LogDetails'
import { assemblyPart } from './assembly'
import { RoofRelief, RoofTrim } from './RoofDetail'
import { OpeningMesh } from './OpeningMesh'
import { ExtensionModel } from './ExtensionModel'
import { timberWallMaterial, endGrainMaterial, floorMaterial, roofEdgeMaterial, roofMaterial, wallMaterial } from './materials'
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

function Wall({ config, wall, segment, validation, selection, interactive, onSelect, onMoveOpening }: Omit<Props, 'showRoof'> & { wall: WallId; segment?: WallSegment }) {
  const [hover, setHover] = useState(false)
  const owner = segment ? segment.wall : wall
  const wallOpeningsKey = JSON.stringify(config.openings.filter((o) => o.wall === owner))
  const segmentKey = segment ? `${segment.key}:${segment.span.join()}:${segment.length}:${segment.uOffset}` : ''
  const { dimensions, wallThicknessMm, roof } = config
  const model = useMemo(
    () => buildWallModel(config, wall, segment),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dimensions, wallThicknessMm, roof, wallOpeningsKey, wall, config.flatCeiling, config.cornerJoint, segmentKey],
  )
  const { woodTone, interiorWallTones } = config.finishes
  const wallTone = owner ? interiorWallTones?.[owner] : undefined
  const interiorWallTone = wallTone === 'match' ? woodTone : wallTone ?? config.finishes.interiorWallTone
  const separateInterior = interiorWallTone !== undefined && interiorWallTone !== woodTone
  const geometry = useDisposable(() => buildWallGeometry(model, separateInterior), [model, separateInterior])
  const frame = segment ?? wallFrame(wall, dimensions.widthM, dimensions.depthM)
  const selected = Boolean(owner) && selection?.kind === 'wall' && selection.wall === owner
  const highlight = selected ? 'selected' : hover && interactive ? 'hover' : 'none'
  const material = useMemo(() => {
    const faceMaterial = model.timber ? timberWallMaterial : wallMaterial
    const exterior = faceMaterial(woodTone, highlight)
    if (separateInterior) {
      return [exterior, endGrainMaterial(woodTone), faceMaterial(interiorWallTone, highlight)]
    }
    return model.timber ? [exterior, endGrainMaterial(woodTone)] : exterior
  }, [model.timber, woodTone, interiorWallTone, separateInterior, highlight])

  return (
    <group position={frame.origin} rotation={[0, frame.rotationY, 0]}>
      <group userData={assemblyPart(1, WALL_IDS.indexOf(wall), [0, 2.6, 1.6])}>
      <mesh
        geometry={geometry}
        material={material}
        castShadow receiveShadow
        onClick={
          interactive
            ? (e: ThreeEvent<MouseEvent>) => {
                if (e.delta > 5) return
                e.stopPropagation()
                if (owner) onSelect({ kind: 'wall', wall: owner })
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
      </group>
      {model.holes.map((hole) => {
        const opening = config.openings.find((o) => o.id === hole.id)
        if (!opening) return null
        return (
          <group key={hole.id} userData={assemblyPart(2, WALL_IDS.indexOf(wall), [0, 0.5, 2.2])}>
          <OpeningMesh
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
            onDrag={(id, u0, v0) => onMoveOpening?.(id, u0 + (segment?.uOffset ?? 0), opening.kind === 'window' ? v0 : undefined)}
          />
          </group>
        )
      })}
    </group>
  )
}

function Roof({ config }: { config: CabinConfiguration }) {
  const { dimensions, roof } = config
  const slabs = useMemo(() => buildRoofSlabs(config), [dimensions, roof, config.footprint]) // eslint-disable-line react-hooks/exhaustive-deps
  const geometries = useMemo(() => slabs.map(buildSlabGeometry), [slabs])
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries])
  const materials = useMemo(() => [roofMaterial(roof.covering), roofEdgeMaterial(roof.covering)], [roof.covering])
  return (
    <>
      {geometries.map((g, i) => (
        <group key={i} userData={assemblyPart(3, i + 1, [0, 3.2, 0])}>
          <mesh geometry={g} material={materials} castShadow receiveShadow />
          <RoofRelief slab={slabs[i]!} covering={roof.covering} />
        </group>
      ))}
    </>
  )
}

export function CabinModel({ config, validation, selection, showRoof, showBase = true, cutaway = false, interactive, onSelect, onMoveOpening }: Props) {
  const { widthM: W, depthM: D } = config.dimensions
  const ft = config.finishes.floorThicknessMm / 1000 || FLOOR_DECK_FALLBACK
  const footprint = cabinFootprint(config)
  // A rectangle is a single slab; footprints are tiled by their rectangle decomposition.
  const slabs = footprint?.rects ?? [{ x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2 }]
  return (
    <group>
      <group userData={assemblyPart(0, 0, [0, 2, 0])}>
      {showBase && slabs.map((r, i) => <mesh key={`f${i}`} position={[(r.x0 + r.x1) / 2, -ft / 2, (r.z0 + r.z1) / 2]} material={floorMaterial(config.finishes.woodTone)} receiveShadow>
        <boxGeometry args={[r.x1 - r.x0, ft, r.z1 - r.z0]} />
      </mesh>)}
      </group>
      {!cutaway && (footprint
        ? wallSegments(config).map((segment) => (
          <Wall key={segment.key} wall={segment.wall ?? 'front'} segment={segment} config={config} validation={validation} selection={selection} interactive={interactive} onSelect={onSelect} onMoveOpening={onMoveOpening} />
        ))
        : WALL_IDS.map((wall) => (
          <Wall key={wall} wall={wall} config={config} validation={validation} selection={selection} interactive={interactive} onSelect={onSelect} onMoveOpening={onMoveOpening} />
        )))}
      {!cutaway && !footprint && config.cornerJoint === 'flush' && <group userData={assemblyPart(1, WALL_IDS.length, [0, 3.5, 0])}><CornerPosts config={config} /></group>}
      {config.extension && !footprint && <group userData={assemblyPart(3, 10, [0, 2.4, 1])}><ExtensionModel config={config} extension={config.extension} /></group>}
      {showRoof && (
        <>
          <Roof config={config} />
          <group userData={assemblyPart(3, 9, [0, 2.4, 0])}><RoofTrim config={config} /></group>
          {!footprint && <group userData={assemblyPart(3, 0, [0, 2.4, 0])}><Purlins config={config} /></group>}
        </>
      )}
    </group>
  )
}
