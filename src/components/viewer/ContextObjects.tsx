import { yawOf } from './yaw'
import { useThree } from '@react-three/fiber'
import { useProjectStore, type Selection } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'
import { t } from '@/lib/i18n'
import { Edges, TransformControls, useGLTF } from '@react-three/drei'
import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { canPlaceContext, CONTEXT_ASSETS, contextInstances, type ContextPlacement } from '@/domain/context/context'
import { GROUND_Y } from './Ground'
import { normalizeHeading } from '@/domain/geometry/rotation'

/** A missing or broken file leaves the object out; the cabin keeps rendering. */
class Optional extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function Model({ item, interactive, selected, onSelect }: {
  item: ContextPlacement
  interactive: boolean
  selected: boolean
  onSelect(selection: Selection): void
}) {
  const root = useRef<THREE.Group>(null!)
  const tool = useViewerStore((state) => state.viewportTool)
  const snap = useViewerStore((state) => Number(state.rotationSnap))
  const grid = useViewerStore((state) => Number(state.translationSnap) / 100)
  const controls = useThree((state) => state.controls) as { enabled: boolean } | null
  const invalidate = useThree((state) => state.invalidate)
  const active = selected && interactive && (tool === 'move' || tool === 'rotate')
  const moving = useRef(false)
  const [invalid, setInvalid] = useState(false)
  const y = item.surface === 'floor' ? 0 : GROUND_Y
  const asset = CONTEXT_ASSETS[item.asset]
  // No Draco (it would fetch a decoder from a CDN); meshopt's decoder is bundled.
  const { scene } = useGLTF(asset.path, false, true)
  const model = useMemo(() => {
    const object = scene.clone(true)
    object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) child.castShadow = child.receiveShadow = true
    })
    const { min, max } = asset.bounds
    object.position.set(-(min[0]! + max[0]!) / 2, -min[1]!, -(min[2]! + max[2]!) / 2)
    const holder = new THREE.Group()
    holder.add(object)
    holder.scale.setScalar(asset.scale)
    return holder
  }, [scene, asset])
  const readTransform = () => {
    const current = contextInstances(useProjectStore.getState().config).find((value) => value.id === item.id)
    if (!current || !root.current) return null
    const { x, z } = root.current.position
    const degrees = yawOf(root.current) * 180 / Math.PI - asset.rotationDeg
    return { ...current, x, z, facing: normalizeHeading(degrees) }
  }

  useEffect(() => {
    if (!active) return
    const cancel = (event?: KeyboardEvent) => {
      if ((event && event.key !== 'Escape') || !moving.current) return
      moving.current = false
      root.current?.position.set(item.x, y, item.z)
      if (root.current) root.current.rotation.set(0, item.rotationY, 0)
      if (controls) controls.enabled = true
      setInvalid(false)
      invalidate()
    }
    window.addEventListener('keydown', cancel)
    return () => {
      window.removeEventListener('keydown', cancel)
      cancel()
    }
  }, [active, tool, item.x, item.z, item.rotationY, y, controls, invalidate])

  const width = (asset.bounds.max[0]! - asset.bounds.min[0]!) * asset.scale
  const depth = (asset.bounds.max[2]! - asset.bounds.min[2]!) * asset.scale
  return <>
    <group ref={root} name={`context:${item.asset}`} userData={{ selection: { kind: 'context', id: item.id } }}
      position={[item.x, y, item.z]} rotation={[0, item.rotationY, 0]} dispose={null}
      onClick={interactive ? (event) => { if (event.delta <= 5) { event.stopPropagation(); onSelect({ kind: 'context', id: item.id }) } } : undefined}>
      <primitive object={model} />
      {selected && <mesh position={[0, item.height / 2, 0]} raycast={() => null}>
        <boxGeometry args={[width, item.height, depth]} />
        <meshBasicMaterial color="#a84c39" transparent opacity={invalid ? 0.14 : 0} depthWrite={false} />
        <Edges color={invalid ? '#a84c39' : '#708f37'} />
      </mesh>}
    </group>
    {active && <TransformControls
      object={root}
      mode={tool === 'rotate' ? 'rotate' : 'translate'}
      showX={tool === 'move'} showY={tool === 'rotate'} showZ={tool === 'move'}
      size={0.65} translationSnap={grid || null} rotationSnap={snap * Math.PI / 180 || null}
      onMouseDown={() => { moving.current = true }}
      onObjectChange={() => {
        root.current.position.y = y
        const value = readTransform()
        if (value) setInvalid(!canPlaceContext(useProjectStore.getState().config, value))
      }}
      onMouseUp={() => {
        if (!moving.current) return
        moving.current = false
        const value = readTransform()
        if (value && !useProjectStore.getState().updateContext(item.id, { x: value.x, z: value.z, facing: value.facing })) {
          useViewerStore.getState().setToast(t('viewtool.invalidContext'))
        }
        root.current.position.set(item.x, y, item.z)
        root.current.rotation.set(0, item.rotationY, 0)
        setInvalid(false)
      }}
    />}
  </>
}

export function ContextObjects({ items, interactive, selection, onSelect }: {
  items: ContextPlacement[]
  interactive: boolean
  selection: Selection
  onSelect(selection: Selection): void
}) {
  return <>{items.map((item) => (
    <Optional key={`${item.id}:${item.asset}`}>
      <Suspense fallback={null}>
        <Model item={item} interactive={interactive} selected={selection?.kind === 'context' && selection.id === item.id} onSelect={onSelect} />
      </Suspense>
    </Optional>
  ))}</>
}
