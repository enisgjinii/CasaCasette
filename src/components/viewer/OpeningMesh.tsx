import { Edges, Html } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { presetOf } from '@/data/openingCatalog'
import { useViewerStore } from '@/store/viewerStore'
import { t as translate } from '@/lib/i18n'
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
  canPlace(u0: number, v0: number): boolean
}

const PROTRUDE = 0.02

/** Frame, glazing / door leaves for one opening, in the local frame of its wall. */
export function OpeningMesh({ opening, hole, thicknessM: t, tone, selected, invalid, interactive, frameFinish, glassTint, onSelect, onDrag, canPlace }: Props) {
  const [hover, setHover] = useState(false)
  const root = useRef<THREE.Group>(null)
  const moveTool = useViewerStore((s) => s.viewportTool === 'move')
  const [preview, setPreview] = useState<{ u: number; v: number; valid: boolean } | null>(null)
  const grab = useRef<{
    du: number; dv: number; pointerId: number
    target: { releasePointerCapture?(id: number): void }
    next?: { u: number; v: number; valid: boolean }
  } | null>(null)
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

  const cancelDrag = () => {
    const current = grab.current
    if (!current) return
    grab.current = null
    if (controls) controls.enabled = true
    current.target.releasePointerCapture?.(current.pointerId)
    setPreview(null)
  }

  useEffect(() => {
    if (!moveTool || !interactive || !selected) return
    const cancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancelDrag()
    }
    window.addEventListener('keydown', cancel)
    return () => {
      window.removeEventListener('keydown', cancel)
      cancelDrag()
    }
    // The active pointer is owned by this selected opening in Move mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moveTool, interactive, selected, controls])

  const handlers = interactive
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          if (e.delta > 5) return
          e.stopPropagation()
          onSelect(opening.id)
        },
        onPointerDown: (e: ThreeEvent<PointerEvent>) => {
          if (!selected || !moveTool || e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey) return
          e.stopPropagation()
          const p = wallPoint(e)
          if (!p) return
          grab.current = { du: p[0] - hole.u0, dv: p[1] - hole.v0, pointerId: e.pointerId, target: e.target as unknown as NonNullable<typeof grab.current>['target'] }
          if (controls) controls.enabled = false
          ;(e.target as unknown as { setPointerCapture?(id: number): void }).setPointerCapture?.(e.pointerId)
        },
        onPointerMove: (e: ThreeEvent<PointerEvent>) => {
          if (!grab.current) return
          const p = wallPoint(e)
          if (!p) return
          e.stopPropagation()
          const step = e.altKey ? 100 : 20
          const u = Math.round((p[0] - grab.current.du) * step) / step
          const v = isDoor ? 0 : Math.round((p[1] - grab.current.dv) * step) / step
          const next = { u, v, valid: canPlace(u, v) }
          grab.current.next = next
          setPreview(next)
        },
        onPointerUp: (event: ThreeEvent<PointerEvent>) => {
          if (!grab.current) return
          event.stopPropagation()
          const next = grab.current.next
          cancelDrag()
          if (next?.valid) onDrag(opening.id, next.u, next.v)
        },
        onPointerCancel: cancelDrag,
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          setHover(true)
        },
        onPointerOut: () => {
          setHover(false)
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
        // A narrow reveal separates the two leaves at the meeting stile.
        [hole.u0, (hole.u0 + hole.u1) / 2].map((a, i) => (
          <CottageOpening key={i} isDoor={opening.kind === 'door'} grid={grid} u0={a + (i === 1 ? 0.003 : 0)} u1={a + w / 2 - (i === 0 ? 0.003 : 0)} v0={hole.v0} v1={hole.v1}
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
            const stable = opening.variant === 'door-stable'
            const leaf = doorLeafMaterial(tone, frameFinish)
            return (
              <group key={i}>
                {stable ? [-1, 1].map((side) => (
                  <mesh key={side} position={[x, innerCy + side * innerH / 4, zc]} material={leaf} castShadow receiveShadow>
                    <boxGeometry args={[leafW - 0.012, innerH / 2 - 0.014, 0.045]} />
                  </mesh>
                )) : <mesh position={[x, innerCy, zc]} material={leaf} castShadow receiveShadow>
                  <boxGeometry args={[leafW - 0.012, innerH, 0.045]} />
                </mesh>}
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

      {preview && <group position={[preview.u + w / 2, preview.v + h / 2, 0.06]}>
        <mesh raycast={() => null}>
          <boxGeometry args={[w, h, 0.02]} />
          <meshBasicMaterial color={preview.valid ? SELECTION : INVALID} transparent opacity={0.24} depthWrite={false} />
          <Edges color={preview.valid ? SELECTION : INVALID} />
        </mesh>
        <Html center className="pointer-events-none whitespace-nowrap rounded-md bg-paper px-2 py-1 text-xs font-bold text-ink">
          {preview.valid ? `${Math.round(preview.u * 100)} × ${Math.round(preview.v * 100)} cm` : translate('viewtool.invalidOpening')}
        </Html>
      </group>}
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
