import { yawOf } from './yaw'
import { Edges, TransformControls } from '@react-three/drei'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useRef, type ReactNode } from 'react'
import type { Group } from 'three'
import type { FurnitureItem } from '@/domain/cabin/types'
import type { FurnitureDefinition } from '@/domain/furniture/catalog'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'

export function FurnitureTransform({ item, definition, interactive, selected, select, children }: {
  item: FurnitureItem
  definition: FurnitureDefinition
  interactive: boolean
  selected: boolean
  select(event: ThreeEvent<MouseEvent>): void
  children: ReactNode
}) {
  const tool = useViewerStore((state) => state.viewportTool)
  const snap = useViewerStore((state) => Number(state.rotationSnap))
  const grid = useViewerStore((state) => Number(state.translationSnap) / 100)
  const controls = useThree((state) => state.controls) as { enabled: boolean } | null
  const invalidate = useThree((state) => state.invalidate)
  const root = useRef<Group>(null!)
  const dragging = useRef(false)
  const active = selected && interactive && (tool === 'move' || tool === 'rotate')
  const angle = -item.rotation * Math.PI / 180

  useEffect(() => {
    if (!active) return
    const cancel = (event?: KeyboardEvent) => {
      if (event && event.key !== 'Escape') return
      if (!dragging.current || !root.current) return
      dragging.current = false
      root.current.position.set(item.xM, 0, item.zM)
      root.current.rotation.set(0, angle, 0)
      if (controls) controls.enabled = true
      invalidate()
    }
    window.addEventListener('keydown', cancel)
    return () => {
      window.removeEventListener('keydown', cancel)
      cancel()
    }
  }, [active, tool, controls, item.xM, item.zM, angle, invalidate])

  return <>
    <group ref={root} position={[item.xM, 0, item.zM]} rotation={[0, angle, 0]}
      userData={{ selection: { kind: 'furniture', id: item.id } }} onClick={interactive ? select : undefined}>
      {children}
      {selected && <mesh position={[0, definition.heightM / 2, 0]} raycast={() => null}>
        <boxGeometry args={[definition.widthM, definition.heightM, definition.depthM]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        <Edges color="#708f37" />
      </mesh>}
    </group>
    {active && <TransformControls
      object={root}
      mode={tool === 'rotate' ? 'rotate' : 'translate'}
      size={0.6}
      showX={tool === 'move'}
      showY={tool === 'rotate'}
      showZ={tool === 'move'}
      translationSnap={grid || null}
      rotationSnap={snap * Math.PI / 180 || null}
      onMouseDown={() => { dragging.current = true }}
      onObjectChange={() => { if (root.current) root.current.position.y = 0 }}
      onMouseUp={() => {
        const object = root.current
        if (!dragging.current || !object) return
        dragging.current = false
        const store = useProjectStore.getState()
        if (tool === 'move') store.moveFurniture(item.id, object.position.x, object.position.z, true)
        else store.rotateFurniture(item.id, -yawOf(object) * 180 / Math.PI)
        // Reset the preview even when the allowed transform resolves to the previous position.
        object.position.set(item.xM, 0, item.zM)
        object.rotation.set(0, angle, 0)
      }}
    />}
  </>
}
