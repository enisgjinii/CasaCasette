import { Edges } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { useThree } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { presetOf } from '@/data/openingCatalog'
import { useModel } from '@/hooks/useModel'
import type { FrameFinish, GlassTint, Opening, WoodTone } from '@/domain/cabin/types'
import type { ResolvedHole } from '@/domain/geometry/openings'
import { CottageOpening } from './CottageOpening'
import { INVALID, SELECTION, doorLeafMaterial, frameMaterial, glassMaterial, handleMaterial } from './materials'
import { finishedClones } from './modelLoader'

interface Props {
  opening: Opening
  hole: ResolvedHole
  thicknessM: number
  tone: WoodTone
  frameFinish: FrameFinish
  glassTint: GlassTint
  selected: boolean
  invalid: boolean
  interactive: boolean
  onSelect(id: string): void
  /** Drag placement: desired left edge (u) and bottom (v) of the opening in wall coordinates. */
  onDrag(id: string, u0: number, v0: number): void
}

const PROTRUDE = 0.02

/** Frame, glazing / door leaves for one opening, in the local frame of its wall. */
export function OpeningMesh({ opening, hole, thicknessM: t, tone, selected, invalid, interactive, frameFinish, glassTint, onSelect, onDrag }: Props) {
  const [hover, setHover] = useState(false)
  const root = useRef<THREE.Group>(null)
  const grab = useRef<{ du: number; dv: number } | null>(null)
  const controls = useThree((s) => s.controls) as { enabled: boolean } | null
  const spec = presetOf(opening.variant).model
  const model = useModel(spec)
  const copies = spec?.instances ?? 1
  const modelClones = useMemo(() => (model ? finishedClones(model, copies, frameFinish, glassTint) : []), [model, copies, frameFinish, glassTint])
  const w = hole.u1 - hole.u0
  const h = hole.v1 - hole.v0
  const cx = (hole.u0 + hole.u1) / 2
  const cy = (hole.v0 + hole.v1) / 2
  const zc = -t / 2
  const depth = t + PROTRUDE * 2
  const fb = Math.min(0.06, w / 4, h / 4)
  const state = invalid ? 'invalid' : selected ? 'selected' : hover && interactive ? 'hover' : 'normal'
  const frame = frameMaterial(frameFinish, state)
  const { panes, grid } = presetOf(opening.variant)
  const isDoor = opening.kind === 'door'
  const innerW = w - 2 * fb
  const innerH = h - fb * (isDoor ? 1 : 2)
  const innerCy = isDoor ? cy - fb / 2 : cy

  /** Pointer ray → wall-local (u, v) on the outer wall plane. */
  const wallPoint = (e: ThreeEvent<PointerEvent>): [number, number] | null => {
    const g = root.current
    if (!g) return null
    g.updateWorldMatrix(true, false)
    const inv = g.matrixWorld.clone().invert()
    const o = e.ray.origin.clone().applyMatrix4(inv)
    const d = e.ray.direction.clone().transformDirection(inv)
    if (Math.abs(d.z) < 1e-6) return null
    const k = -o.z / d.z
    return [o.x + k * d.x, o.y + k * d.y]
  }

  const endDrag = (e: ThreeEvent<PointerEvent>) => {
    if (!grab.current) return
    grab.current = null
    if (controls) controls.enabled = true
    ;(e.target as unknown as { releasePointerCapture?(id: number): void }).releasePointerCapture?.(e.pointerId)
    document.body.style.cursor = hover ? 'pointer' : ''
  }

  const handlers = interactive
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          if (e.delta > 5) return
          e.stopPropagation()
          onSelect(opening.id)
        },
        onPointerDown: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          const p = wallPoint(e)
          if (!p) return
          grab.current = { du: p[0] - hole.u0, dv: p[1] - hole.v0 }
          if (controls) controls.enabled = false
          ;(e.target as unknown as { setPointerCapture?(id: number): void }).setPointerCapture?.(e.pointerId)
        },
        onPointerMove: (e: ThreeEvent<PointerEvent>) => {
          if (!grab.current) return
          const p = wallPoint(e)
          if (!p) return
          document.body.style.cursor = 'grabbing'
          onSelect(opening.id)
          onDrag(opening.id, p[0] - grab.current.du, p[1] - grab.current.dv)
        },
        onPointerUp: endDrag,
        onPointerCancel: endDrag,
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          setHover(true)
          if (!grab.current) document.body.style.cursor = 'grab'
        },
        onPointerOut: () => {
          setHover(false)
          if (!grab.current) document.body.style.cursor = ''
        },
      }
    : {}

  const bar = (key: string, x: number, y: number, sx: number, sy: number, sz = depth) => (
    <mesh key={key} position={[x, y, zc]} material={frame} castShadow receiveShadow>
      <boxGeometry args={[sx, sy, sz]} />
    </mesh>
  )

  return (
    <group ref={root} {...handlers}>
      {grid && panes === 2 ? (
        // Two glazed leaves meeting in the middle, as on the product photos.
        [hole.u0, (hole.u0 + hole.u1) / 2].map((a, i) => (
          <CottageOpening key={i} isDoor={opening.kind === 'door'} grid={grid} u0={a} u1={a + (hole.u1 - hole.u0) / 2} v0={hole.v0} v1={hole.v1}
            thicknessM={t} tone={tone} finish={frameFinish} glassTint={glassTint} solidShare={0.22}
            meetingEdge={i === 0 ? 'right' : 'left'} showHandle={i === 0} />
        ))
      ) : grid ? (
        <CottageOpening isDoor={opening.kind === 'door'} grid={grid} u0={hole.u0} u1={hole.u1} v0={hole.v0} v1={hole.v1}
          thicknessM={t} tone={tone} finish={frameFinish} glassTint={glassTint} />
      ) : model && modelClones.length && spec?.fit ? (
        <group
          position={[cx, cy, 0]}
          rotation={[0, spec.rotate180 ? Math.PI : 0, 0]}
          scale={[w / (spec.fit.widthCm / 100), (spec.fit.flipY ? -1 : 1) * (h / (spec.fit.heightCm / 100)), w / (spec.fit.widthCm / 100)]}
        >
          <primitive object={modelClones[0]!} scale={0.01} />
        </group>
      ) : model && modelClones.length ? (
        modelClones.map((clone, i) => {
          const leafW = w / copies
          const mirror = i % 2 === 1 ? -1 : 1
          return (
            <group
              key={i}
              position={[hole.u0 + leafW * (i + 0.5), cy, zc]}
              rotation={[0, spec?.rotate180 ? Math.PI : 0, 0]}
              scale={[(mirror * leafW) / model.size.x, h / model.size.y, (t + PROTRUDE * 2) / model.size.z]}
            >
              <primitive object={clone} position={[-model.center.x, -model.center.y, -model.center.z]} />
            </group>
          )
        })
      ) : (
        <>
      {bar('l', hole.u0 + fb / 2, cy, fb, h)}
        {bar('r', hole.u1 - fb / 2, cy, fb, h)}
        {bar('t', cx, hole.v1 - fb / 2, w, fb)}
        {!isDoor && bar('b', cx, hole.v0 + fb / 2, w + 0.06, fb, depth + 0.04)}

        {isDoor ? (
          Array.from({ length: panes }, (_, i) => {
            const leafW = innerW / panes
            const x = hole.u0 + fb + leafW * (i + 0.5)
            return (
              <group key={i}>
                <mesh position={[x, innerCy, zc]} material={doorLeafMaterial(tone, frameFinish)} castShadow receiveShadow>
                  <boxGeometry args={[leafW - 0.012, innerH, 0.045]} />
                </mesh>
                <mesh position={[x + (i % 2 === 0 ? 1 : -1) * (leafW / 2 - 0.09), cy, zc + 0.035]} material={handleMaterial()} castShadow>
                  <boxGeometry args={[0.025, 0.14, 0.03]} />
                </mesh>
              </group>
            )
          })
        ) : (
          <>
            <mesh position={[cx, cy, zc]} material={glassMaterial(glassTint)} renderOrder={2}>
              <boxGeometry args={[innerW, innerH, 0.012]} />
            </mesh>
            {Array.from({ length: panes - 1 }, (_, i) =>
              bar(`m${i}`, hole.u0 + fb + (innerW / panes) * (i + 1), cy, 0.035, innerH, 0.05),
            )}
            {h > 0.7 && bar('tr', cx, cy, innerW, 0.03, 0.05)}
          </>
        )}
        </>
      )}

      {(selected || invalid) && (
        <mesh position={[cx, cy, zc]}>
          <boxGeometry args={[w + 0.06, h + 0.06, depth + 0.05]} />
          <meshBasicMaterial color={invalid ? INVALID : SELECTION} transparent opacity={invalid ? 0.18 : 0.05} depthWrite={false} />
          <Edges color={invalid ? INVALID : SELECTION} lineWidth={2.5} />
        </mesh>
      )}
    </group>
  )
}
