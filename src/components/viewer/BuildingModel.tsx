import { cutSlab, stairGeometry } from '@/domain/building/stairs'
import { slabRects } from '@/domain/footprint/segments'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { Group } from 'three'
import { MeshStandardMaterial } from 'three'
import { floorConfig, floorPlacements, levelsOf } from '@/domain/building/levels'
import { validateConfiguration } from '@/domain/validation/validate'
import { wallHorizontal, wallOrigin, wallSections } from '@/domain/building/drawnWalls'
import { furnitureDefinition } from '@/domain/furniture/catalog'
import { Toilet, Washbasin } from './Fixtures'
import { FurnitureTransform } from './FurnitureTransform'
import { FurnitureModel } from './FurnitureModel'
import { floorMaterial } from './materials'
import { CabinModel } from './CabinModel'
import type { Props } from './sceneProps'

const glassMaterial = new MeshStandardMaterial({ color: '#bfe3f2', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 })

const furnitureMaterials = new Map<string, MeshStandardMaterial>()
/** One shared material per colour, reused across items and renders. */
const furnitureMaterial = (color: string) => {
  let m = furnitureMaterials.get(color)
  if (!m) { m = new MeshStandardMaterial({ color, roughness: 0.8 }); furnitureMaterials.set(color, m) }
  return m
}

const EXPLODE_GAP_M = 1.6

/** Animates a floor's vertical offset toward its exploded target; the model itself is untouched. */
function ExplodedGroup({ baseY, offsetY, children }: { baseY: number; offsetY: number; children: React.ReactNode }) {
  const ref = useRef<Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => { invalidate() }, [offsetY, invalidate])
  useFrame((_, delta) => {
    const g = ref.current
    if (!g) return
    const target = baseY + offsetY
    const dy = target - g.position.y
    if (Math.abs(dy) < 0.001) { g.position.y = target; return }
    g.position.y += dy * Math.min(1, delta * 6)
    invalidate()
  })
  return <group ref={ref} position={[0, baseY, 0]}>{children}</group>
}

export function BuildingModel({ explosion = 0, isolatedFloorId, cutaway, config, hiddenLayers, selection = null, showRoof = true, interactive = true, onSelect = () => undefined, onMoveOpening }: Props) {
  const activeId = levelsOf(config).activeFloorId
  const stairs = (levelsOf(config).stairs ?? []).map((stair) => ({ stair, geometry: stairGeometry(config, stair) }))
  const finishMaterials = useMemo(() => ({ tile: new MeshStandardMaterial({ color: '#d8d6cf', roughness: 0.45 }), concrete: new MeshStandardMaterial({ color: '#aaa9a3', roughness: 0.95 }), steel: new MeshStandardMaterial({ color: '#67717a', roughness: 0.3, metalness: 0.8 }) }), [])
  useEffect(() => () => Object.values(finishMaterials).forEach((m) => m.dispose()), [finishMaterials])
  return <>{floorPlacements(config).map(({ floor, elevationM, topmost }, index) => {
    if ((!floor.visible && floor.id !== isolatedFloorId) || (isolatedFloorId && floor.id !== isolatedFloorId)) return null
    const local = floorConfig(config, floor, topmost)
    const active = floor.id === activeId
    return <ExplodedGroup key={floor.id} baseY={elevationM} offsetY={explosion / 100 * index * EXPLODE_GAP_M}>
      {!hiddenLayers?.floor && index > 0 && slabRects(floor,
        stairs.filter(({ stair, geometry }) => stair.toFloorId === floor.id && !geometry.errors.length).map(({ geometry }) => geometry.opening)).map((r, i) =>
        <mesh key={i} position={[(r.x0 + r.x1) / 2, -floor.slabThicknessM / 2, (r.z0 + r.z1) / 2]} material={floorMaterial(floor.finishes.woodTone)} receiveShadow castShadow>
          <boxGeometry args={[r.x1 - r.x0, floor.slabThicknessM, r.z1 - r.z0]} />
        </mesh>)}
      {!hiddenLayers?.floor && (floor.rooms ?? []).filter((r) => r.material !== 'wood').flatMap((room) =>
        cutSlab(room, stairs.filter(({ stair, geometry }) => stair.toFloorId === floor.id && !geometry.errors.length).map(({ geometry }) => geometry.opening)).map((r, i) =>
          <mesh key={`${room.id}:${i}`} position={[(r.x0 + r.x1) / 2, 0.003, (r.z0 + r.z1) / 2]} material={finishMaterials[room.material === 'tile' ? 'tile' : 'concrete']} receiveShadow>
            <boxGeometry args={[r.x1 - r.x0, 0.006, r.z1 - r.z0]} />
          </mesh>))}
      {!hiddenLayers?.interior && (floor.partitions ?? []).map((p) => {
        const alongZ = p.axis === 'x'
        const span = (alongZ ? floor.dimensions.depthM : floor.dimensions.widthM) - 2 * floor.wallThicknessMm / 1000
        const height = floor.dimensions.wallHeightM
        const sections = p.door ? [
          { a: -span / 2, b: p.door.positionM - p.door.widthM / 2, bottom: 0, top: height },
          { a: p.door.positionM + p.door.widthM / 2, b: span / 2, bottom: 0, top: height },
          { a: p.door.positionM - p.door.widthM / 2, b: p.door.positionM + p.door.widthM / 2, bottom: p.door.heightM, top: height },
        ] : [{ a: -span / 2, b: span / 2, bottom: 0, top: height }]
        return <group key={p.id} userData={{ selection: { kind: 'partition', id: p.id } }}>
          {sections.filter((section) => section.b > section.a && section.top > section.bottom).map((section, i) => <mesh key={i}
            position={[alongZ ? p.positionM : (section.a + section.b) / 2, (section.top + section.bottom) / 2, alongZ ? (section.a + section.b) / 2 : p.positionM]}
            material={floorMaterial(floor.finishes.woodTone)} castShadow receiveShadow
            onClick={active && interactive ? (e) => { e.stopPropagation(); onSelect({ kind: 'partition', id: p.id }) } : undefined}>
            <boxGeometry args={[alongZ ? p.thicknessM : section.b - section.a, section.top - section.bottom, alongZ ? section.b - section.a : p.thicknessM]} />
          </mesh>)}
        </group>
      })}
      {!hiddenLayers?.interior && (floor.walls ?? []).map((w) => {
        const horizontal = wallHorizontal(w)
        const origin = wallOrigin(w)
        const at = (a: number, b: number) => (a + b) / 2
        return <group key={w.id} userData={{ selection: { kind: 'drawnWall', id: w.id } }}>
          {wallSections(w, floor.dimensions.wallHeightM).map((s, i) => {
            const cx = horizontal ? origin.x + at(s.a, s.b) : w.x0
            const cz = horizontal ? w.z0 : origin.z + at(s.a, s.b)
            return <mesh key={i} position={[cx, at(s.bottom, s.top), cz]} material={s.glass ? glassMaterial : floorMaterial(floor.finishes.woodTone)} castShadow={!s.glass} receiveShadow={!s.glass}
              onClick={active && interactive ? (e) => { e.stopPropagation(); onSelect({ kind: 'drawnWall', id: w.id }) } : undefined}>
              <boxGeometry args={horizontal ? [s.b - s.a, s.top - s.bottom, w.thicknessM] : [w.thicknessM, s.top - s.bottom, s.b - s.a]} />
            </mesh>
          })}
        </group>
      })}
      {!hiddenLayers?.furniture && (floor.furniture ?? []).map((item) => {
        const def = furnitureDefinition(item.kind)
        if (!def) return null
        const Fixture = item.kind === 'toilet' ? Toilet : item.kind === 'sink' ? Washbasin : null
        return <FurnitureTransform key={item.id} item={item} definition={def} interactive={active && interactive}
          selected={active && selection?.kind === 'furniture' && selection.id === item.id}
          select={(event) => { event.stopPropagation(); if (event.delta <= 5) onSelect({ kind: 'furniture', id: item.id }) }}>
          {Fixture ? <Fixture /> : <FurnitureModel def={def} fallback={
            <mesh position={[0, def.heightM / 2, 0]} material={furnitureMaterial(def.color)} castShadow receiveShadow>
              <boxGeometry args={[def.widthM, def.heightM, def.depthM]} />
            </mesh>} />}
        </FurnitureTransform>
      })}
      {!hiddenLayers?.interior && stairs.filter(({ stair, geometry }) => stair.fromFloorId === floor.id && !geometry.errors.length).map(({ stair, geometry }) =>
        <group key={stair.id} userData={{ selection: { kind: 'stair', id: stair.id } }} onClick={active && interactive ? (e) => { e.stopPropagation(); onSelect({ kind: 'stair', id: stair.id }) } : undefined}>
          {geometry.boxes.map((b, i) => <group key={i}>
            <mesh position={[(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2]} material={stair.material === 'wood' ? floorMaterial(floor.finishes.woodTone) : finishMaterials.steel} castShadow receiveShadow>
              <boxGeometry args={[b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0]} />
            </mesh>
            {stair.railing && <mesh position={[b.x0 + 0.03, b.y1 + 0.45, b.z0 + 0.03]} material={finishMaterials.concrete} castShadow>
              <boxGeometry args={[0.035, 0.9, 0.035]} />
            </mesh>}
          </group>)}
        </group>)}
      <CabinModel config={local} validation={validateConfiguration(local)} selection={active ? selection : null} hiddenLayers={hiddenLayers}
        showRoof={topmost && showRoof && !cutaway} cutaway={cutaway} showBase={index === 0 && !hiddenLayers?.floor} interactive={active && interactive} onSelect={onSelect} onMoveOpening={onMoveOpening} />
    </ExplodedGroup>
  })}</>
}
