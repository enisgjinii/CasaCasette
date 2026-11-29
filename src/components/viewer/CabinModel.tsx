import { caravanShelter } from '@/domain/geometry/shelter'
import { ShelterFrame } from './ShelterFrame'
import type { ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import { FLOOR_DECK_FALLBACK } from './constants'
import type { CabinConfiguration, WallId } from '@/domain/cabin/types'
import { OPENING_WALL_IDS, WALL_IDS } from '@/domain/cabin/types'
import { buildRoofSlabs, leftPorchWidth } from '@/domain/geometry/roofs'
import { buildWallModel, type WallSegment } from '@/domain/geometry/wallModel'
import { cabinFootprint, wallSegments } from '@/domain/footprint/segments'
import { wallFrame, roofHeightAt, wallThicknessM } from '@/domain/geometry/walls'
import { validateOpening, type ValidationReport } from '@/domain/validation/validate'
import { ExtrudeGeometry, Shape, Vector2 } from 'three'
import type { Footprint } from '@/domain/footprint/footprint'
import { Firewood } from './Firewood'
import { buildSlabGeometry, buildWallGeometry } from './buildGeometry'
import { CornerPosts, Purlins } from './LogDetails'
import { assemblyPart } from './assembly'
import { HipCap, RoofFascia, RoofRelief, RoofTrim } from './RoofDetail'
import { OpeningMesh } from './OpeningMesh'
import { ExtensionModel } from './ExtensionModel'
import { timberWallMaterial, endGrainMaterial, floorMaterial, roofEdgeMaterial, roofMaterial, wallMaterial } from './materials'
import type { Selection } from '@/store/projectStore'
import type { Props as SceneProps } from './sceneProps'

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
  hiddenLayers?: SceneProps['hiddenLayers']
}

/** Width of the short wall returns either side of an open front (m). */
const OPEN_FRONT_RETURN_M = 0.1

function useDisposable<T extends { dispose(): void }>(make: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(make, deps)
  useEffect(() => () => value.dispose(), [value])
  return value
}

function Wall({ config, wall, segment, validation, selection, interactive, onSelect, onMoveOpening, hiddenLayers }: Omit<Props, 'showRoof'> & { wall: WallId; segment?: WallSegment }) {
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
      {!hiddenLayers?.walls && <group userData={assemblyPart(1, (OPENING_WALL_IDS as readonly string[]).indexOf(wall), [0, 2.6, 1.6])}>
      <mesh
        geometry={geometry}
        userData={owner ? { selection: { kind: 'wall', wall: owner } } : undefined}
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
      </group>}
      {!hiddenLayers?.openings && model.holes.map((hole) => {
        const opening = config.openings.find((o) => o.id === hole.id)
        if (!opening) return null
        return (
          <group key={hole.id} userData={{ ...assemblyPart(2, (OPENING_WALL_IDS as readonly string[]).indexOf(wall), [0, 0.5, 2.2]), selection: { kind: 'opening', id: hole.id } }}>
          <OpeningMesh
            projectId={config.id}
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
            canPlace={(u, v) => validateOpening(config, { ...opening, offsetM: u + (segment?.uOffset ?? 0), sillHeightM: v }).length === 0}
            onDrag={(id, u0, v0) => onMoveOpening?.(id, u0 + (segment?.uOffset ?? 0), opening.kind === 'window' ? v0 : undefined)}
          />
          </group>
        )
      })}
    </group>
  )
}

function CornerFloor({ footprint, thicknessM, tone }: { footprint: Footprint; thicknessM: number; tone: CabinConfiguration['finishes']['woodTone'] }) {
  const geometry = useDisposable(() => {
    // Shape is drawn in (x, -z) and laid flat, so its top ends up at y = 0.
    const shape = new Shape(footprint.polygon.map((p) => new Vector2(p.x, -p.z)))
    return new ExtrudeGeometry(shape, { depth: thicknessM, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -thicknessM, 0)
  }, [footprint.polygon.map((p) => `${p.x},${p.z}`).join(), thicknessM])
  return <mesh geometry={geometry} material={floorMaterial(tone)} receiveShadow />
}

function Roof({ config }: { config: CabinConfiguration }) {
  const { dimensions, roof } = config
  const porchWidth = leftPorchWidth(config)
  const slabs = useMemo(() => buildRoofSlabs(config), [dimensions, roof, config.footprint, porchWidth]) // eslint-disable-line react-hooks/exhaustive-deps
  const geometries = useMemo(() => slabs.map(buildSlabGeometry), [slabs])
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries])
  const materials = useMemo(() => [roofMaterial(roof.covering), roofEdgeMaterial()], [roof.covering])
  const isHip = config.footprint?.shape === 'corner'
  return (
    <>
      {geometries.map((g, i) => (
        <group key={i} userData={assemblyPart(3, i + 1, [0, 3.2, 0])}>
          <mesh geometry={g} material={materials} castShadow receiveShadow />
          {!isHip && <RoofRelief slab={slabs[i]!} covering={roof.covering} />}
          {isHip && <HipCap slab={slabs[i]!} previous={slabs[(i + slabs.length - 1) % slabs.length]!} covering={roof.covering} />}
          {(!config.footprint || isHip) && <RoofFascia slab={slabs[i]!} config={config} />}
        </group>
      ))}
    </>
  )
}

export function CabinModel({ config, validation, selection, showRoof, showBase = true, cutaway = false, interactive, onSelect, onMoveOpening, hiddenLayers }: Props) {
  if (config.carport) return <>
    {!hiddenLayers?.structure && <group userData={assemblyPart(1, 0, [0, 0, 0])}><ShelterFrame config={config} /></group>}
    {showRoof && <Roof config={config} />}
  </>
  const { widthM: W, depthM: D } = config.dimensions
  const annex = caravanShelter(config)
  const ft = config.finishes.floorThicknessMm / 1000 || FLOOR_DECK_FALLBACK
  const footprint = cabinFootprint(config)
  // A rectangle is a single slab; footprints are tiled by their rectangle decomposition.
  const corner = footprint?.spec.shape === 'corner' ? footprint : null
  const slabs = corner ? [] : footprint?.rects ?? [{ x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2 }]
  return (
    <group>
      <group userData={assemblyPart(0, 0, [0, 2, 0])}>
      {showBase && !config.bareFloor && slabs.map((r, i) => <mesh key={`f${i}`} position={[(r.x0 + r.x1) / 2, -ft / 2, (r.z0 + r.z1) / 2]} material={floorMaterial(config.finishes.woodTone)} receiveShadow>
        <boxGeometry args={[r.x1 - r.x0, ft, r.z1 - r.z0]} />
      </mesh>)}
      {showBase && !config.bareFloor && corner && <CornerFloor footprint={corner} thicknessM={ft} tone={config.finishes.woodTone} />}
      </group>
      {!cutaway && (footprint
        ? wallSegments(config).map((segment) => (
          <Wall key={segment.key} wall={segment.wall ?? 'front'} segment={segment} config={config} validation={validation} selection={selection} interactive={interactive} onSelect={onSelect} onMoveOpening={onMoveOpening} hiddenLayers={hiddenLayers} />
        ))
        : WALL_IDS.filter((wall) => !(config.openFront && wall === 'front')).map((wall) => (
          <Wall key={wall} wall={wall} config={config} validation={validation} selection={selection} interactive={interactive} onSelect={onSelect} onMoveOpening={onMoveOpening} hiddenLayers={hiddenLayers} />
        )))}
      {!hiddenLayers?.walls && !cutaway && !footprint && config.openFront && [-1, 1].map((side) => {
        const height = roofHeightAt(config, 0, D / 2)
        const t = wallThicknessM(config)
        return <mesh key={side} position={[side * (W / 2 - OPEN_FRONT_RETURN_M / 2), height / 2, D / 2 - t / 2]} material={timberWallMaterial(config.finishes.woodTone, 'none')} castShadow receiveShadow>
          <boxGeometry args={[OPEN_FRONT_RETURN_M, height, t]} />
        </mesh>
      })}
      {!footprint && config.openFront && !config.productId && <Firewood config={config} />}
      {!hiddenLayers?.walls && !cutaway && !footprint && config.cornerJoint === 'flush' && <group userData={assemblyPart(1, WALL_IDS.length, [0, 3.5, 0])}><CornerPosts config={config} /></group>}
      {!hiddenLayers?.extension && config.extension && !footprint && <group userData={{ ...assemblyPart(4, 0, [0, 1.2, 0.65]), selection: { kind: 'extension' } }}><ExtensionModel config={config} extension={config.extension} /></group>}
      {!hiddenLayers?.structure && leftPorchWidth(config) > 0 && <group userData={assemblyPart(3, 0, [0, 2.4, 0])}>
        <ShelterFrame config={config} porch />
      </group>}
      {!hiddenLayers?.extension && annex && <group position={[annex.x, 0, 0]}>
        {!hiddenLayers?.structure && <group userData={assemblyPart(1, 5, [0, 0, 0])}><ShelterFrame config={annex.bay} attached /></group>}
        {showRoof && <Roof config={annex.bay} />}
      </group>}
      {showRoof && (
        <>
          <Roof config={config} />
          <group userData={assemblyPart(3, 9, [0, 2.4, 0])}><RoofTrim config={config} /></group>
          {!hiddenLayers?.structure && !footprint && <group userData={assemblyPart(3, 0, [0, 2.4, 0])}><Purlins config={config} /></group>}
        </>
      )}
    </group>
  )
}
