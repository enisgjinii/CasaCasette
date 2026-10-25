import { furnitureDefinition } from '@/domain/furniture/catalog'
import { asFloor, createWall, snapPoint, wallHorizontal, wallOrigin, wallLength as drawnLength, type Point, type Snap as WallSnap, type WallError } from '@/domain/building/drawnWalls'
import { cabinFootprint } from '@/domain/footprint/segments'
import { footprintCutouts, offsetPolygon } from '@/domain/footprint/footprint'
import { footprintOverhang } from '@/domain/geometry/roofs'
import { levelsOf } from '@/domain/building/levels'
import { roomDeckArea, roomLabelPoint, stairGeometry } from '@/domain/building/stairs'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { DIMENSION_LIMITS } from '@/data/limits'
import { isKnownVariant, openingLabel, presetOf } from '@/data/openingCatalog'
import { WALL_IDS, type ExtensionConfig, type OpeningVariant, type WallId } from '@/domain/cabin/types'
import { snapOffset, type Snap } from '@/domain/cabin/operations'
import { editExtension, type ExtensionEditMode } from '@/domain/cabin/extensionEdit'
import { cornerLogEnds, cornerPlanRects, cornerProjectionM } from '@/domain/geometry/corners'
import { extensionPlanPoints } from '@/domain/geometry/extension'
import { findFreeOffset } from '@/domain/geometry/openings'
import { nearestWall, planPoint, planToWallLocal } from '@/domain/geometry/plan'
import { wallFrame, wallLength } from '@/domain/geometry/walls'
import { useElementSize } from '@/hooks/useElementSize'
import { useEstimate } from '@/hooks/useEstimate'
import { formatNumber, parseDecimal } from '@/lib/format'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore, type PlanViewport } from '@/store/viewerStore'
import { OpeningSymbol } from './planSymbols'

export const VARIANT_DRAG_TYPE = 'application/x-casacasette-variant'

const CM = 100
const WALL = '#d4d4d1'
const WALL_EDGE = '#a9a9a5'
const POST = '#bbbbb7'
const SELECT = '#6f8700'
const INVALID = '#fa1776'
const ROOF = '#2a3bf0'
const MIN_SCALE = 0.05
const MAX_SCALE = 6

type Side = 'left' | 'right' | 'top' | 'bottom'

type Drag =
  | { type: 'pan'; sx: number; sy: number; vp: PlanViewport; moved: boolean }
  | { type: 'pinch'; dist: number; vp: PlanViewport }
  | { type: 'edge'; side: Side; sx: number; sy: number; vp: PlanViewport; w0: number; d0: number }
  | { type: 'stair'; id: string; dx: number; dz: number }
  | { type: 'partition'; id: string; axis: 'x' | 'z'; delta: number }
  | { type: 'furniture'; id: string; dx: number; dz: number }
  | { type: 'wallOpening'; id: string; grab: number }
  | { type: 'drawnWall'; id: string; gx: number; gz: number; ax: number; az: number }
  | { type: 'opening'; id: string; grabU: number }
  | { type: 'extension'; mode: ExtensionEditMode; startU: number; startD: number; ext: ExtensionConfig }

interface Editing {
  key: 'widthM' | 'depthM'
  sx: number
  sy: number
  value: string
  error: string | null
}

type Feedback =
  | { kind: 'reject'; x: number; y: number }
  | { kind: 'guide'; wall: WallId; to: Snap['to']; offsetM: number; widthM: number }

const wallErrorsFor = (cfg: ReturnType<typeof useProjectStore.getState>['config'], from: Point, to: Point): WallError[] => {
  const r = createWall(asFloor(cfg), cfg, from, to)
  return 'errors' in r ? r.errors : []
}

const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s))

/** 2D floor-plan editor: resize by dragging the edges or editing the dimensions, drag openings along (and between) walls. */
export function PlanView() {
  const { config, validation } = useEstimate()
  const selection = useProjectStore((s) => s.selection)
  const { addWall, updateWall, addWallOpening, updateWallOpening, select, setDimension, moveOpening, addOpeningAt, updateExtension, addPartition, updateStair, updatePartition, moveFurniture } = useProjectStore()
  const { planViewport: stored, setPlanViewport, zoom, showGrid, showDimensions, planTool } = useViewerStore()

  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const size = useElementSize(wrapRef)
  const drag = useRef<Drag | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const [editing, setEditing] = useState<Editing | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  /** Wall-drawing session: the fixed start of the segment being drawn and the live snapped cursor. */
  const [wallStart, setWallStart] = useState<Point | null>(null)
  const [wallHover, setWallHover] = useState<(WallSnap & { errors: WallError[] }) | null>(null)
  useEffect(() => { setWallStart(null); setWallHover(null) }, [planTool, config.building?.activeFloorId])

  const W = config.dimensions.widthM * CM
  const D = config.dimensions.depthM * CM
  const wallCm = config.wallThicknessMm / 10
  const vt = Math.max(wallCm, 9) // schematic wall thickness in the plan
  const o = config.roof.overhangM * CM

  /** Everything that must stay in view: cabin, roof outline and the optional extension. */
  const planBounds = useMemo(() => {
    let minX = -o
    let maxX = W + o
    let minY = -o
    let maxY = D + o
    if (config.extension) {
      for (const [x, y] of extensionPlanPoints(config, config.extension)) {
        minX = Math.min(minX, x * CM)
        maxX = Math.max(maxX, x * CM)
        minY = Math.min(minY, y * CM)
        maxY = Math.max(maxY, y * CM)
      }
    }
    return { minX, minY, width: maxX - minX, height: maxY - minY }
  }, [config, W, D, o])

  const fit = useCallback((): PlanViewport => {
    const padX = 120
    const padY = 100
    const s = clampScale(Math.min(size.w / (planBounds.width + 2 * padX), size.h / (planBounds.height + 2 * padY)))
    return {
      s,
      x: (size.w - planBounds.width * s) / 2 - planBounds.minX * s,
      y: (size.h - planBounds.height * s) / 2 - planBounds.minY * s,
    }
  }, [size.w, size.h, planBounds])

  const vp = stored ?? fit()

  // Fit on first display; react to toolbar zoom commands.
  useLayoutEffect(() => {
    if (!stored && size.w > 0 && size.h > 0) setPlanViewport(fit())
  }, [stored, size.w, size.h, fit, setPlanViewport])

  const lastZoom = useRef(zoom.nonce)
  useEffect(() => {
    if (zoom.nonce === lastZoom.current || size.w === 0) return
    lastZoom.current = zoom.nonce
    if (zoom.kind === 'fit') return setPlanViewport(fit())
    scaleAbout(zoom.kind === 'in' ? 1.25 : 0.8, size.w / 2, size.h / 2)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom])

  // Re-frame when another project is opened or an extension appears/disappears: its footprint can
  // be much larger than the cabin, and the stored viewport belongs to the previous design.
  const fittedKey = useRef('')
  useEffect(() => {
    const key = `${config.id}:${config.building?.activeFloorId}:${config.extension ? 'ext' : 'plain'}:${size.w}x${size.h}`
    if (fittedKey.current === key || size.w === 0) return
    fittedKey.current = key
    setPlanViewport(fit())
  }, [config.id, config.building?.activeFloorId, config.extension, fit, setPlanViewport, size.w, size.h])

  const current = useRef(vp)
  current.current = vp

  function scaleAbout(factor: number, cx: number, cy: number) {
    const v = current.current
    const s = clampScale(v.s * factor)
    const k = s / v.s
    setPlanViewport({ s, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k })
  }

  // Wheel / trackpad pinch zoom needs a non-passive listener to prevent page scroll.
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      scaleAbout(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - rect.left, e.clientY - rect.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Client coordinates → plan metres (origin at the cabin's top-left corner). */
  const toPlan = (clientX: number, clientY: number): [number, number] => {
    const rect = wrapRef.current!.getBoundingClientRect()
    const v = current.current
    return [(clientX - rect.left - v.x) / v.s / CM, (clientY - rect.top - v.y) / v.s / CM]
  }

  const capture = (e: React.PointerEvent) => svgRef.current?.setPointerCapture(e.pointerId)

  /** Raw pointer → snapped wall point (metres from the floor centre) plus validity of the segment so far. */
  const wallPoint = (clientX: number, clientY: number, start: Point | null) => {
    const [x, z] = toPlan(clientX, clientY)
    const cfg = useProjectStore.getState().config
    const floor = asFloor(cfg)
    const snap = snapPoint(floor, { x: x - cfg.dimensions.widthM / 2, z: z - cfg.dimensions.depthM / 2 }, { from: start ?? undefined, tolerance: Math.max(0.12, 10 / current.current.s / CM) })
    return snap
  }

  const onBackgroundDown = (e: React.PointerEvent) => {
    if (planTool === 'wall') {
      if (e.button !== 0) return
      const snap = wallPoint(e.clientX, e.clientY, wallStart)
      if (!wallStart) { setWallStart({ x: snap.x, z: snap.z }); return }
      if (snap.x === wallStart.x && snap.z === wallStart.z) return
      const errors = addWall(wallStart, { x: snap.x, z: snap.z })
      if (errors.length) { setWallHover({ ...snap, errors }); return }
      // Continue the chain from the end of the wall just created.
      setWallStart({ x: snap.x, z: snap.z })
      setWallHover(null)
      return
    }
    if (planTool === 'wall-door' || planTool === 'wall-window') return
    if (planTool !== 'select') {
      const [x, z] = toPlan(e.clientX, e.clientY)
      addPartition(planTool === 'partition-x' ? 'x' : 'z', planTool === 'partition-x' ? x - config.dimensions.widthM / 2 : z - config.dimensions.depthM / 2)
      return
    }
    capture(e)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }]
      drag.current = { type: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), vp: current.current }
    } else {
      drag.current = { type: 'pan', sx: e.clientX, sy: e.clientY, vp: current.current, moved: false }
    }
  }

  const onMove = (e: React.PointerEvent) => {
    if (planTool === 'wall') {
      const snap = wallPoint(e.clientX, e.clientY, wallStart)
      const cfg = useProjectStore.getState().config
      const errors = wallStart && (snap.x !== wallStart.x || snap.z !== wallStart.z)
        ? wallErrorsFor(cfg, wallStart, snap) : []
      setWallHover({ ...snap, errors })
      return
    }
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const d = drag.current
    if (!d) return
    if (d.type === 'pan') {
      const dx = e.clientX - d.sx
      const dy = e.clientY - d.sy
      if (!d.moved && Math.hypot(dx, dy) < 4) return
      d.moved = true
      setPlanViewport({ ...d.vp, x: d.vp.x + dx, y: d.vp.y + dy })
    } else if (d.type === 'pinch' && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      const rect = wrapRef.current!.getBoundingClientRect()
      const s = clampScale(d.vp.s * (dist / d.dist))
      const k = s / d.vp.s
      const cx = (a.x + b.x) / 2 - rect.left
      const cy = (a.y + b.y) / 2 - rect.top
      setPlanViewport({ s, x: cx - (cx - d.vp.x) * k, y: cy - (cy - d.vp.y) * k })
    } else if (d.type === 'edge') {
      const dx = (e.clientX - d.sx) / d.vp.s / CM
      const dy = (e.clientY - d.sy) / d.vp.s / CM
      if (d.side === 'right' || d.side === 'left') {
        setDimension('widthM', d.w0 + (d.side === 'right' ? dx : -dx))
        if (d.side === 'left') {
          const applied = useProjectStore.getState().config.dimensions.widthM
          setPlanViewport({ ...d.vp, x: d.vp.x + (d.w0 - applied) * CM * d.vp.s })
        }
      } else {
        setDimension('depthM', d.d0 + (d.side === 'bottom' ? dy : -dy))
        if (d.side === 'top') {
          const applied = useProjectStore.getState().config.dimensions.depthM
          setPlanViewport({ ...d.vp, y: d.vp.y + (d.d0 - applied) * CM * d.vp.s })
        }
      }
    } else if (d.type === 'wallOpening') {
      const [px, pz] = toPlan(e.clientX, e.clientY)
      const cfg = useProjectStore.getState().config
      const wall = cfg.walls?.find((w) => w.openings?.some((o) => o.id === d.id))
      if (!wall) return
      const origin = wallOrigin(wall)
      const along = wallHorizontal(wall) ? px - cfg.dimensions.widthM / 2 - origin.x : pz - cfg.dimensions.depthM / 2 - origin.z
      updateWallOpening(d.id, { offsetM: Math.round((along - d.grab) * 20) / 20 })
    } else if (d.type === 'drawnWall') {
      const [px, pz] = toPlan(e.clientX, e.clientY)
      const cfg = useProjectStore.getState().config
      const wall = cfg.walls?.find((w) => w.id === d.id)
      if (!wall) return
      const horizontal = Math.abs(wall.z1 - wall.z0) < 1e-6
      // Walls slide perpendicular to themselves.
      const ox = horizontal ? 0 : px - cfg.dimensions.widthM / 2 - d.gx
      const oz = horizontal ? pz - cfg.dimensions.depthM / 2 - d.gz : 0
      const sx = Math.round(ox * 10) / 10, sz = Math.round(oz * 10) / 10
      if (sx === d.ax && sz === d.az) return
      updateWall(d.id, { dx: sx - d.ax, dz: sz - d.az })
      const after = useProjectStore.getState().config.walls?.find((w) => w.id === d.id)
      if (after && (after.x0 !== wall.x0 || after.z0 !== wall.z0)) { d.ax = sx; d.az = sz }
    } else if (d.type === 'furniture') {
      const [px, pz] = toPlan(e.clientX, e.clientY)
      moveFurniture(d.id, px - config.dimensions.widthM / 2 - d.dx, pz - config.dimensions.depthM / 2 - d.dz)
    } else if (d.type === 'stair' || d.type === 'partition') {
      const [px, pz] = toPlan(e.clientX, e.clientY)
      const x = px - config.dimensions.widthM / 2, z = pz - config.dimensions.depthM / 2
      if (d.type === 'stair') updateStair(d.id, { xM: Math.round((x - d.dx) * 10) / 10, zM: Math.round((z - d.dz) * 10) / 10 })
      else updatePartition(d.id, { positionM: Math.round(((d.axis === 'x' ? x : z) - d.delta) * 10) / 10 })
    } else if (d.type === 'extension') {
      const cfg = useProjectStore.getState().config
      const [x, y] = toPlan(e.clientX, e.clientY)
      const local = planToWallLocal(cfg, d.ext.wall, x, y)
      updateExtension(editExtension(cfg, d.ext, d.mode, local.u - d.startU, local.dOut - d.startD))
    } else if (d.type === 'opening') {
      const [x, y] = toPlan(e.clientX, e.clientY)
      const cfg = useProjectStore.getState().config
      const hit = nearestWall(cfg, x, y)
      const op = cfg.openings.find((o) => o.id === d.id)
      if (!op) return
      const snap = snapOffset(cfg, d.id, hit.wall, hit.u - d.grabU, op.widthM, Math.max(0.03, 8 / current.current.s / CM))
      if (findFreeOffset(cfg, hit.wall, op.widthM, snap.offsetM, d.id) === null) {
        // Nothing fits there: leave the opening where it is and explain why.
        setFeedback({ kind: 'reject', x: e.clientX, y: e.clientY })
        return
      }
      setFeedback({ kind: 'guide', wall: hit.wall, to: snap.to, offsetM: snap.offsetM, widthM: op.widthM })
      moveOpening(d.id, snap.offsetM, undefined, hit.wall)
    }
  }

  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    const d = drag.current
    if (d?.type === 'pan' && !d.moved) select(null)
    if (d?.type === 'pinch' && pointers.current.size === 1) {
      const [p] = [...pointers.current.values()] as [{ x: number; y: number }]
      drag.current = { type: 'pan', sx: p.x, sy: p.y, vp: current.current, moved: true }
      return
    }
    drag.current = null
    setFeedback(null)
  }

  const startEdge = (side: Side) => (e: React.PointerEvent) => {
    e.stopPropagation()
    capture(e)
    drag.current = { type: 'edge', side, sx: e.clientX, sy: e.clientY, vp: current.current, w0: config.dimensions.widthM, d0: config.dimensions.depthM }
  }

  const startOpeningDrag = (id: string, wall: WallId, offsetM: number) => (e: React.PointerEvent) => {
    e.stopPropagation()
    capture(e)
    select({ kind: 'opening', id })
    const [x, y] = toPlan(e.clientX, e.clientY)
    const hit = nearestWall(config, x, y)
    drag.current = { type: 'opening', id, grabU: hit.wall === wall ? hit.u - offsetM : 0 }
  }

  const startExtensionDrag = (mode: ExtensionEditMode) => (e: React.PointerEvent) => {
    const ext = config.extension
    if (!ext) return
    e.stopPropagation()
    capture(e)
    select({ kind: 'extension' })
    const [x, y] = toPlan(e.clientX, e.clientY)
    const local = planToWallLocal(config, ext.wall, x, y)
    drag.current = { type: 'extension', mode, startU: local.u, startD: local.dOut, ext }
  }

  const onDrop = (e: React.DragEvent) => {
    const variant = e.dataTransfer.getData(VARIANT_DRAG_TYPE) as OpeningVariant
    if (!isKnownVariant(variant)) return
    e.preventDefault()
    const [x, y] = toPlan(e.clientX, e.clientY)
    const hit = nearestWall(config, x, y)
    addOpeningAt(variant, hit.wall, hit.u - presetOf(variant).widthM / 2)
  }

  // ---- inline editing of dimension labels -------------------------------------------------
  const startEdit = (key: Editing['key'], cx: number, cy: number) => {
    const meters = key === 'widthM' ? config.dimensions.widthM : config.dimensions.depthM
    setEditing({ key, sx: vp.x + cx * vp.s, sy: vp.y + cy * vp.s, value: String(Math.round(meters * CM)), error: null })
  }
  const changeEdit = (value: string) => {
    if (!editing) return
    const lim = DIMENSION_LIMITS[editing.key]
    const n = parseDecimal(value) / CM
    const bad = Number.isNaN(n) || n < lim.min - 1e-9 || n > lim.max + 1e-9
    setEditing({
      ...editing,
      value,
      error: bad ? t('dim.range', { min: formatNumber(lim.min * CM, 0), max: formatNumber(lim.max * CM, 0), unit: 'cm' }) : null,
    })
    if (!bad) setDimension(editing.key, n)
  }

  // ---- drawing helpers ----------------------------------------------------------------------
  const px = (n: number) => n / vp.s
  const stroke = { vectorEffect: 'non-scaling-stroke' as const }
  const issues = validation.openingIssues
  const footprint = cabinFootprint(config)
  const areaM2 = footprint?.areaM2 ?? config.dimensions.widthM * config.dimensions.depthM
  const interiorW = W - 2 * wallCm
  const interiorD = D - 2 * wallCm

  const dimLabel = (text: string, cx: number, cy: number, opts: { rotate?: boolean; edit?: Editing['key']; color?: string } = {}) => {
    const fs = px(14)
    const boxW = px(9 * text.length + 10)
    const boxH = px(16)
    return (
      <g
        transform={`translate(${cx} ${cy})${opts.rotate ? ' rotate(-90)' : ''}`}
        style={{ cursor: opts.edit ? 'text' : 'default' }}
        onPointerDown={opts.edit ? (e) => e.stopPropagation() : undefined}
        onClick={opts.edit ? () => startEdit(opts.edit!, cx, cy) : undefined}
      >
        <title>{opts.edit ? t('plan.editDim') : text}</title>
        <rect x={-boxW / 2} y={-boxH / 2} width={boxW} height={boxH} fill="#fff" />
        <text textAnchor="middle" dominantBaseline="central" fontSize={fs} fill={opts.color ?? '#333'} fontWeight={400} style={{ fontVariantNumeric: 'tabular-nums' }}>
          {text}
        </text>
      </g>
    )
  }

  const arrowH = (x1: number, x2: number, y: number) => {
    const a = px(7)
    const c = '#6b6b6b'
    return (
      <g stroke={c} fill="none" {...stroke} strokeWidth={1}>
        <line x1={x1} x2={x2} y1={y} y2={y} {...stroke} />
        <polyline points={`${x1 + a},${y - a / 2} ${x1},${y} ${x1 + a},${y + a / 2}`} {...stroke} />
        <polyline points={`${x2 - a},${y - a / 2} ${x2},${y} ${x2 - a},${y + a / 2}`} {...stroke} />
      </g>
    )
  }
  const arrowV = (y1: number, y2: number, x: number) => {
    const a = px(7)
    return (
      <g stroke="#6b6b6b" fill="none" strokeWidth={1}>
        <line x1={x} x2={x} y1={y1} y2={y2} {...stroke} />
        <polyline points={`${x - a / 2},${y1 + a} ${x},${y1} ${x + a / 2},${y1 + a}`} {...stroke} />
        <polyline points={`${x - a / 2},${y2 - a} ${x},${y2} ${x + a / 2},${y2 - a}`} {...stroke} />
      </g>
    )
  }

  const g = px(22) // gap from the roof outline to the outer dimension line
  const handle = px(10)

  const post = vt * 1.7
  const cornerRects = useMemo(() => cornerPlanRects(cornerLogEnds(config)), [config])
  const projCm = cornerProjectionM(config) * CM
  const ext = Math.max(o, projCm) // outermost thing around the walls: roof overhang or projecting log ends
  const wallRects: Record<WallId, { x: number; y: number; w: number; h: number }> = {
    back: { x: 0, y: 0, w: W, h: vt },
    front: { x: 0, y: D - vt, w: W, h: vt },
    left: { x: 0, y: vt, w: vt, h: D - 2 * vt },
    right: { x: W - vt, y: vt, w: vt, h: D - 2 * vt },
  }

  const openings = useMemo(
    () =>
      config.openings.map((op) => {
        const [ox, oy] = planPoint(config, op.wall, 0)
        const th = wallFrame(op.wall, config.dimensions.widthM, config.dimensions.depthM).rotationY
        return { op, matrix: `matrix(${Math.cos(th)} ${-Math.sin(th)} ${Math.sin(th)} ${Math.cos(th)} ${ox * CM} ${oy * CM})` }
      }),
    [config],
  )

  const gridStyle: React.CSSProperties =
    showGrid && vp.s * 10 > 4
      ? {
          backgroundImage: 'radial-gradient(circle, #c8c8c8 0.9px, transparent 1.1px)',
          backgroundSize: `${vp.s * 10}px ${vp.s * 10}px`,
          backgroundPosition: `${vp.x}px ${vp.y}px`,
        }
      : {}

  return (
    <div
      ref={wrapRef}
      className="relative h-full w-full overflow-hidden"
      style={gridStyle}
      onDragOver={(e) => e.dataTransfer.types.includes(VARIANT_DRAG_TYPE) && e.preventDefault()}
      onDrop={onDrop}
    >
      <svg
        ref={svgRef}
        role="img"
        aria-label={t('plan.label')}
        width={size.w}
        height={size.h}
        className="block touch-none select-none"
        style={{ cursor: drag.current?.type === 'pan' ? 'grabbing' : 'default' }}
        onPointerDown={onBackgroundDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => { if (planTool === 'wall') { e.preventDefault(); setWallStart(null); setWallHover(null) } }}
        onDoubleClick={() => { if (planTool === 'wall') { setWallStart(null); setWallHover(null) } }}
      >
        <defs>
          <pattern id="void" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="#f4f4f2" />
            <line x1="0" x2="0" y1="0" y2="8" stroke="#cfcfca" strokeWidth="1" />
          </pattern>
          <pattern id="planks" width="10" height="60" patternUnits="userSpaceOnUse">
            <rect width="10" height="60" fill="#dcb987" />
            <line x1="0" x2="0" y1="0" y2="60" stroke="#8c5a2b" strokeWidth="0.9" strokeOpacity="0.75" />
            <line x1="5" x2="5" y1="0" y2="60" stroke="#b98a52" strokeWidth="0.4" strokeOpacity="0.5" />
          </pattern>
        </defs>
        <g transform={`translate(${vp.x} ${vp.y}) scale(${vp.s})`}>
          {/* roof outline with overhang */}
          {footprint
            ? <polygon points={offsetPolygon(footprint.polygon, footprintOverhang(config, footprint)).map((p) => `${(p.x + W / 200) * CM},${(p.z + D / 200) * CM}`).join(' ')} fill="none" stroke={ROOF} strokeDasharray="7 5" {...stroke} strokeWidth={1.2} />
            : <rect x={-o} y={-o} width={W + 2 * o} height={D + 2 * o} fill="none" stroke={ROOF} strokeDasharray="7 5" {...stroke} strokeWidth={1.2} />}
          {[
            { x: -o, y: -o, text: `${formatNumber(o, 0)}▵`, anchor: 'end' as const, dx: -px(3), dy: -px(3) },
            { x: W + o, y: -o, text: `${formatNumber(o, 0)}▹`, anchor: 'start' as const, dx: px(3), dy: -px(3) },
            { x: -o, y: D + o, text: `◃${formatNumber(o, 0)}`, anchor: 'end' as const, dx: -px(3), dy: px(11) },
            { x: W + o, y: D + o, text: `${formatNumber(o, 0)}▿`, anchor: 'start' as const, dx: px(3), dy: px(11) },
          ].map((c) => (
            <text key={c.text + c.x} x={c.x + c.dx} y={c.y + c.dy} textAnchor={c.anchor} fontSize={px(9)} fill={ROOF} fontWeight={600}>
              {c.text}
            </text>
          ))}

          {/* floor */}
          <rect x={vt} y={vt} width={W - 2 * vt} height={D - 2 * vt} fill="url(#planks)" />
          {[1 / 3, 2 / 3].map((k) => (
            <line key={k} x1={vt} x2={W - vt} y1={D * k} y2={D * k} stroke="#6b4a24" strokeOpacity={0.55} strokeDasharray="9 7" {...stroke} strokeWidth={0.8} />
          ))}
          <line x1={-o} x2={W + o} y1={D / 2} y2={D / 2} stroke={ROOF} strokeDasharray="7 5" strokeOpacity={0.8} {...stroke} strokeWidth={1} pointerEvents="none" />
          <g textAnchor="middle" pointerEvents="none">
            <text x={W / 2} y={D / 2 - px(8)} fontSize={px(16)} fontWeight={700} fill="#222">
              {formatNumber(areaM2)} m²
            </text>
            <text x={W / 2} y={D / 2 + px(8)} fontSize={px(10)} fill="#333">
              {t('plan.floorNote', { mm: config.finishes.floorThicknessMm })}
            </text>
          </g>

          <g transform={`translate(${W / 2} ${D / 2}) scale(100)`}>
            {(config.rooms ?? []).map((r, i) => <g key={r.id} onPointerDown={(e) => { if (planTool !== 'select') return; e.stopPropagation(); select({ kind: 'room', id: r.id }) }}>
              <rect x={r.x0} y={r.z0} width={Math.max(0, r.x1 - r.x0)} height={Math.max(0, r.z1 - r.z0)} fill={r.material === 'tile' ? '#d8d6cf' : r.material === 'concrete' ? '#aaa9a3' : '#e5c89b'} fillOpacity={0.85} />
              <text x={roomLabelPoint(config, levelsOf(config).activeFloorId, r)[0]} y={roomLabelPoint(config, levelsOf(config).activeFloorId, r)[1]} fontSize={0.13} textAnchor="middle" fill="#333" pointerEvents="none">{r.name || `${t('arch.room')} ${i + 1}`} · {roomDeckArea(config, levelsOf(config).activeFloorId, r).toFixed(2)} m²</text>
            </g>)}
            {(config.partitions ?? []).map((p) => <line key={p.id}
              x1={p.axis === 'x' ? p.positionM : -W / 200 + wallCm / 100} x2={p.axis === 'x' ? p.positionM : W / 200 - wallCm / 100}
              y1={p.axis === 'z' ? p.positionM : -D / 200 + wallCm / 100} y2={p.axis === 'z' ? p.positionM : D / 200 - wallCm / 100}
              stroke={selection?.kind === 'partition' && selection.id === p.id ? SELECT : '#777'} strokeWidth={p.thicknessM}
              onPointerDown={(e) => { if (planTool !== 'select') return; e.stopPropagation(); capture(e); select({ kind: 'partition', id: p.id }); const [x, z] = toPlan(e.clientX, e.clientY); drag.current = { type: 'partition', id: p.id, axis: p.axis, delta: (p.axis === 'x' ? x - W / 200 : z - D / 200) - p.positionM } }} />)}
            {(config.partitions ?? []).filter((p) => p.door).map((p) => {
              const door = p.door!
              return <g key={`${p.id}:door`} transform={`translate(${p.axis === 'x' ? p.positionM : door.positionM} ${p.axis === 'x' ? door.positionM : p.positionM}) rotate(${p.axis === 'x' ? 90 : 0})`} pointerEvents="none">
                <rect x={-door.widthM / 2} y={-p.thicknessM / 2 - 0.01} width={door.widthM} height={p.thicknessM + 0.02} fill="#eee6d7" />
                <path d={`M ${-door.widthM / 2} 0 v ${door.widthM} M ${-door.widthM / 2} ${door.widthM} A ${door.widthM} ${door.widthM} 0 0 0 ${door.widthM / 2} 0`} fill="none" stroke="#555" strokeWidth={0.015} />
              </g>
            })}
            {(config.furniture ?? []).map((item) => {
              const def = furnitureDefinition(item.kind)
              if (!def) return null
              const on = selection?.kind === 'furniture' && selection.id === item.id
              return <g key={item.id} transform={`translate(${item.xM} ${item.zM}) rotate(${item.rotation})`}
                onPointerDown={(e) => { if (planTool !== 'select') return; e.stopPropagation(); capture(e); select({ kind: 'furniture', id: item.id }); const [x, z] = toPlan(e.clientX, e.clientY); drag.current = { type: 'furniture', id: item.id, dx: x - W / 200 - item.xM, dz: z - D / 200 - item.zM } }}>
                <rect x={-def.widthM / 2} y={-def.depthM / 2} width={def.widthM} height={def.depthM} rx={0.03} fill={def.color} fillOpacity={0.9} stroke={on ? SELECT : '#555'} strokeWidth={on ? 0.04 : 0.012} />
                <text y={0.04} fontSize={0.12} textAnchor="middle" fill="#222" pointerEvents="none" transform={`rotate(${-item.rotation})`}>{t(`furniture.${item.kind}` as never)}</text>
              </g>
            })}
            {(config.walls ?? []).map((w) => {
              const on = selection?.kind === 'drawnWall' && selection.id === w.id
              const len = drawnLength(w)
              return <g key={w.id}>
                <line x1={w.x0} y1={w.z0} x2={w.x1} y2={w.z1} stroke={on ? SELECT : '#777'} strokeWidth={w.thicknessM} strokeLinecap="square"
                  onPointerDown={(e) => {
                    if (planTool === 'wall-door' || planTool === 'wall-window') {
                      e.stopPropagation()
                      const [x, z] = toPlan(e.clientX, e.clientY)
                      const origin = wallOrigin(w)
                      const along = wallHorizontal(w) ? x - W / 200 - origin.x : z - D / 200 - origin.z
                      if (!addWallOpening(w.id, planTool === 'wall-door' ? 'door' : 'window', Math.round(along * 20) / 20)) setFeedback({ kind: 'reject', x: e.clientX, y: e.clientY })
                      return
                    }
                    if (planTool !== 'select') return; e.stopPropagation(); capture(e); select({ kind: 'drawnWall', id: w.id }); const [x, z] = toPlan(e.clientX, e.clientY); drag.current = { type: 'drawnWall', id: w.id, gx: x - W / 200, gz: z - D / 200, ax: 0, az: 0 } }} />
                <g transform={`translate(${wallOrigin(w).x} ${wallOrigin(w).z}) rotate(${wallHorizontal(w) ? 0 : 90})`}>
                  {(w.openings ?? []).map((o) => {
                    const sel = selection?.kind === 'wallOpening' && selection.id === o.id
                    const ink = sel ? SELECT : o.kind === 'door' ? '#555' : '#2b7fa8'
                    return <g key={o.id} onPointerDown={(e) => {
                      if (planTool !== 'select') return
                      e.stopPropagation(); capture(e); select({ kind: 'wallOpening', id: o.id })
                      const [x, z] = toPlan(e.clientX, e.clientY)
                      const origin = wallOrigin(w)
                      drag.current = { type: 'wallOpening', id: o.id, grab: (wallHorizontal(w) ? x - W / 200 - origin.x : z - D / 200 - origin.z) - o.offsetM }
                    }} style={{ cursor: 'ew-resize' }}>
                      <rect x={o.offsetM - o.widthM / 2} y={-w.thicknessM / 2 - 0.01} width={o.widthM} height={w.thicknessM + 0.02} fill={o.kind === 'door' ? '#eee6d7' : '#dff0f8'} stroke={sel ? SELECT : 'none'} strokeWidth={0.015} />
                      {o.kind === 'door'
                        ? <path d={`M ${o.offsetM - o.widthM / 2} 0 v ${o.widthM} M ${o.offsetM - o.widthM / 2} ${o.widthM} A ${o.widthM} ${o.widthM} 0 0 0 ${o.offsetM + o.widthM / 2} 0`} fill="none" stroke={ink} strokeWidth={0.015} />
                        : <path d={`M ${o.offsetM - o.widthM / 2} 0 H ${o.offsetM + o.widthM / 2}`} stroke={ink} strokeWidth={0.025} />}
                    </g>
                  })}
                </g>
                {showDimensions && <text x={(w.x0 + w.x1) / 2} y={(w.z0 + w.z1) / 2 - w.thicknessM - 0.04} fontSize={0.11} textAnchor="middle" fill="#333" pointerEvents="none">{formatNumber(len * 100, 0)}</text>}
              </g>
            })}
            {planTool === 'wall' && wallHover && <g pointerEvents="none">
              {wallHover.guideX !== undefined && <line x1={wallHover.guideX} x2={wallHover.guideX} y1={-D / 200} y2={D / 200} stroke={ROOF} strokeDasharray="0.1 0.06" strokeWidth={0.012} />}
              {wallHover.guideZ !== undefined && <line y1={wallHover.guideZ} y2={wallHover.guideZ} x1={-W / 200} x2={W / 200} stroke={ROOF} strokeDasharray="0.1 0.06" strokeWidth={0.012} />}
              {wallStart && <line x1={wallStart.x} y1={wallStart.z} x2={wallHover.x} y2={wallHover.z} stroke={wallHover.errors.length ? INVALID : SELECT} strokeWidth={0.1} strokeOpacity={0.55} strokeLinecap="square" />}
              {wallStart && <circle cx={wallStart.x} cy={wallStart.z} r={0.07} fill={SELECT} />}
              <circle cx={wallHover.x} cy={wallHover.z} r={wallHover.kind === 'endpoint' ? 0.11 : 0.06} fill={wallHover.errors.length ? INVALID : wallHover.kind === 'endpoint' ? SELECT : 'white'} stroke={wallHover.errors.length ? INVALID : SELECT} strokeWidth={0.02} />
              {wallStart && <text x={(wallStart.x + wallHover.x) / 2} y={(wallStart.z + wallHover.z) / 2 - 0.12} fontSize={0.13} fontWeight={700} textAnchor="middle" fill={wallHover.errors.length ? INVALID : '#222'}>{formatNumber(Math.hypot(wallHover.x - wallStart.x, wallHover.z - wallStart.z) * 100, 0)} cm</text>}
            </g>}
            {(levelsOf(config).stairs ?? []).filter((s) => s.fromFloorId === levelsOf(config).activeFloorId || s.toFloorId === levelsOf(config).activeFloorId).map((stair) => {
              const geometry = stairGeometry(config, stair)
              return <g key={stair.id} onPointerDown={(e) => { e.stopPropagation(); capture(e); select({ kind: 'stair', id: stair.id }); const [x, z] = toPlan(e.clientX, e.clientY); drag.current = { type: 'stair', id: stair.id, dx: x - W / 200 - stair.xM, dz: z - D / 200 - stair.zM } }}>
                <rect x={geometry.opening.x0} y={geometry.opening.z0} width={geometry.opening.x1 - geometry.opening.x0} height={geometry.opening.z1 - geometry.opening.z0} fill="white" fillOpacity={0.8} stroke={geometry.errors.length ? INVALID : SELECT} strokeWidth={0.02} strokeDasharray="0.08 0.05" />
                {geometry.boxes.map((b, i) => <rect key={i} x={b.x0} y={b.z0} width={b.x1 - b.x0} height={b.z1 - b.z0} fill="#b99a70" fillOpacity={0.65} stroke="#555" strokeWidth={0.012} />)}
              </g>
            })}
          </g>

          {/* walls */}
          {WALL_IDS.map((wall) => {
            const r = wallRects[wall]
            const on = selection?.kind === 'wall' && selection.wall === wall
            return (
              <rect
                key={wall}
                x={r.x}
                y={r.y}
                width={r.w}
                height={r.h}
                fill={on ? '#cfe07a' : WALL}
                stroke={on ? SELECT : WALL_EDGE}
                {...stroke}
                strokeWidth={on ? 1.6 : 0.8}
                style={{ cursor: 'pointer' }}
                onPointerDown={(e) => {
                  e.stopPropagation()
                  select({ kind: 'wall', wall })
                }}
              />
            )
          })}

          {/* footprint: hatch the removed part over the bounding-box drawing and outline the real walls */}
          {footprint && (
            <g pointerEvents="none">
              {footprintCutouts(footprint.spec, W / CM, D / CM).map((c, i) => (
                <rect key={i} x={(c.x0 + W / 200) * CM - 1} y={(c.z0 + D / 200) * CM - 1} width={(c.x1 - c.x0) * CM + 2} height={(c.z1 - c.z0) * CM + 2} fill="url(#void)" />
              ))}
              {[
                { d: 0, stroke: WALL_EDGE, w: 0.8, fill: 'none' },
                { d: -vt / 200, stroke: WALL, w: vt * vp.s, fill: 'none' },
                { d: -vt / 100, stroke: WALL_EDGE, w: 0.8, fill: 'none' },
              ].map((layer, i) => (
                <polygon key={i} points={offsetPolygon(footprint.polygon, layer.d).map((p) => `${(p.x + W / 200) * CM},${(p.z + D / 200) * CM}`).join(' ')}
                  fill={layer.fill} stroke={layer.stroke} strokeWidth={layer.w} {...stroke} strokeLinejoin="miter" />
              ))}
            </g>
          )}

          {/* corner joints: log ends from the shared definition used by the 3D scene (or plain posts when flush) */}
          {cornerRects.length > 0
            ? cornerRects.map((r) => (
                <rect
                  key={`${r.corner}:${r.axis}`}
                  x={(r.x0 + W / CM / 2) * CM}
                  y={(r.z0 + D / CM / 2) * CM}
                  width={(r.x1 - r.x0) * CM}
                  height={(r.z1 - r.z0) * CM}
                  fill={r.axis === 'x' ? WALL : '#c6c6c2'}
                  stroke={WALL_EDGE}
                  {...stroke}
                  strokeWidth={0.9}
                  pointerEvents="none"
                />
              ))
            : [[0, 0], [W - post, 0], [0, D - post], [W - post, D - post]].map(([x, y], i) => (
                <rect key={i} x={x} y={y} width={post} height={post} fill={POST} stroke={WALL_EDGE} {...stroke} strokeWidth={0.8} pointerEvents="none" />
              ))}

          {/* extension outline, drag handles and dimensions */}
          {config.extension && (() => {
            const ext = config.extension!
            const selected = selection?.kind === 'extension'
            const [ax, ay] = planPoint(config, ext.wall, 0, 0)
            const th = wallFrame(ext.wall, config.dimensions.widthM, config.dimensions.depthM).rotationY
            const cos = Math.cos(th)
            const sin = Math.sin(th)
            const matrix = `matrix(${cos} ${-sin} ${sin} ${cos} ${ax * CM} ${ay * CM})`
            const u0 = ext.offsetM * CM
            const u1 = (ext.offsetM + ext.widthM) * CM
            const dep = ext.depthM * CM
            const poly = [
              planPoint(config, ext.wall, ext.offsetM, 0),
              planPoint(config, ext.wall, ext.offsetM + ext.widthM, 0),
              planPoint(config, ext.wall, ext.offsetM + ext.widthM, ext.depthM),
              planPoint(config, ext.wall, ext.offsetM, ext.depthM),
            ].map(([x, y]) => `${x * CM},${y * CM}`).join(' ')
            const horizontal = ext.wall === 'front' || ext.wall === 'back'
            const handles: Array<{ key: string; mode: ExtensionEditMode; x: number; y: number; cursor: string }> = [
              { key: 'left', mode: 'left', x: u0, y: dep / 2, cursor: horizontal ? 'ew-resize' : 'ns-resize' },
              { key: 'right', mode: 'right', x: u1, y: dep / 2, cursor: horizontal ? 'ew-resize' : 'ns-resize' },
              { key: 'far', mode: 'far', x: (u0 + u1) / 2, y: dep, cursor: horizontal ? 'ns-resize' : 'ew-resize' },
              { key: 'left-far', mode: 'left-far', x: u0, y: dep, cursor: horizontal ? 'nesw-resize' : 'nwse-resize' },
              { key: 'right-far', mode: 'right-far', x: u1, y: dep, cursor: horizontal ? 'nwse-resize' : 'nesw-resize' },
            ]
            return (
              <g>
                <polygon
                  points={poly}
                  fill={selected ? '#cfe07a55' : '#b7d98a33'}
                  stroke={selected ? SELECT : '#6f8700'}
                  strokeDasharray="6 4"
                  {...stroke}
                  strokeWidth={1.4}
                  style={{ cursor: selected ? 'move' : 'pointer' }}
                  onPointerDown={startExtensionDrag('move')}
                >
                  <title>{t('ext.group')}</title>
                </polygon>
                {showDimensions && (
                  <g transform={matrix} pointerEvents="none">
                    <text
                      x={(u0 + u1) / 2}
                      y={dep / 2}
                      fontSize={px(11)}
                      fill="#333"
                      textAnchor="middle"
                      dominantBaseline="central"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatNumber(ext.widthM * ext.depthM, 2)} m²
                    </text>
                    {ext.offsetM > 0.05 && (
                      <>
                        {arrowH(0, u0, -px(13))}
                        {dimLabel(formatNumber(ext.offsetM * CM, 0), u0 / 2, -px(13), { color: SELECT })}
                      </>
                    )}
                    {arrowH(u0, u1, dep + px(15))}
                    {dimLabel(formatNumber(ext.widthM * CM, 0), (u0 + u1) / 2, dep + px(15), { color: SELECT })}
                    {arrowV(0, dep, u1 + px(17))}
                    {dimLabel(formatNumber(ext.depthM * CM, 0), u1 + px(17), dep / 2, { rotate: true, color: SELECT })}
                  </g>
                )}
                {selected && (
                  <g transform={matrix}>
                    <rect x={u0} y={0} width={u1 - u0} height={dep} fill="none" stroke={SELECT} strokeDasharray="6 4" {...stroke} strokeWidth={1.2} pointerEvents="none" />
                    {handles.map((h) => (
                      <rect
                        key={h.key}
                        x={h.x - handle / 2}
                        y={h.y - handle / 2}
                        width={handle}
                        height={handle}
                        rx={px(2)}
                        fill="#fff"
                        stroke={SELECT}
                        {...stroke}
                        strokeWidth={1.5}
                        style={{ cursor: h.cursor }}
                        onPointerDown={startExtensionDrag(h.mode)}
                      >
                        <title>{t('plan.resize')}</title>
                      </rect>
                    ))}
                  </g>
                )}
              </g>
            )
          })()}

          {/* openings */}
          {openings.map(({ op, matrix }) => {
            const on = selection?.kind === 'opening' && selection.id === op.id
            const bad = Boolean(issues[op.id])
            const col = bad ? INVALID : on ? SELECT : '#3a3a38'
            const u0 = op.offsetM * CM
            const w = op.widthM * CM
            return (
              <g key={op.id} transform={matrix}>
                <rect x={u0} y={-vt - 0.6} width={w} height={vt + 1.2} fill="#fff" pointerEvents="none" />
                <OpeningSymbol opening={op} vt={vt} stroke={col} />
                {(on || bad) && <rect x={u0 - 2} y={-vt - 2} width={w + 4} height={vt + 4} fill={col} fillOpacity={0.12} stroke={col} {...stroke} strokeWidth={1.4} pointerEvents="none" />}
                <rect
                  x={u0}
                  y={-vt - (op.kind === 'door' ? w : 0) - px(9)}
                  width={w}
                  height={vt + (op.kind === 'door' ? w : 0) + px(18)}
                  fill="transparent"
                  style={{ cursor: 'grab' }}
                  onPointerDown={startOpeningDrag(op.id, op.wall, op.offsetM)}
                >
                  <title>{openingLabel(op.variant)}</title>
                </rect>
              </g>
            )
          })}

          {/* distances from the selected opening to the wall ends */}
          {(() => {
            const op = selection?.kind === 'opening' ? config.openings.find((o) => o.id === selection.id) : undefined
            if (!op) return null
            const L = wallLength(config, op.wall)
            const out = px(16) / CM
            const spots = [
              { u: op.offsetM / 2, v: op.offsetM },
              { u: op.offsetM + op.widthM + (L - op.offsetM - op.widthM) / 2, v: L - op.offsetM - op.widthM },
            ]
            return spots.map((s, i) => {
              const [x, y] = planPoint(config, op.wall, s.u, out)
              return (
                <text key={i} x={x * CM} y={y * CM} fontSize={px(10.5)} fill={SELECT} fontWeight={700} textAnchor="middle" dominantBaseline="central" pointerEvents="none" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(s.v * CM, 0)}
                </text>
              )
            })
          })()}

          {/* alignment guide while dragging */}
          {feedback?.kind === 'guide' && feedback.to && feedback.to !== 'grid' && (() => {
            const xs = feedback.to === 'center' ? [feedback.offsetM + feedback.widthM / 2] : [feedback.offsetM, feedback.offsetM + feedback.widthM]
            return xs.map((u, i) => {
              const [x1, y1] = planPoint(config, feedback.wall, u, px(24) / CM)
              const [x2, y2] = planPoint(config, feedback.wall, u, -(feedback.wall === 'front' || feedback.wall === 'back' ? D : W) / CM)
              return <line key={i} x1={x1 * CM} y1={y1 * CM} x2={x2 * CM} y2={y2 * CM} stroke={SELECT} strokeDasharray="5 4" {...stroke} strokeWidth={1.2} pointerEvents="none" />
            })
          })()}

          {/* dimensions */}
          {showDimensions && (
            <g>
              {arrowH(0, W, -ext - g)}
              {dimLabel(formatNumber(W, 0), W / 2, -ext - g, { edit: 'widthM' })}
              {arrowH(0, W, D + ext + g)}
              {dimLabel(formatNumber(W, 0), W / 2, D + ext + g, { edit: 'widthM' })}
              {arrowV(0, D, -ext - g)}
              {dimLabel(formatNumber(D, 0), -ext - g, D / 2, { rotate: true, edit: 'depthM' })}
              {arrowV(0, D, W + ext + g)}
              {dimLabel(formatNumber(D, 0), W + ext + g, D / 2, { rotate: true, edit: 'depthM' })}
              {arrowH(wallCm, W - wallCm, D - vt - px(14))}
              {dimLabel(formatNumber(interiorW, 0), W / 2, D - vt - px(14))}
              {arrowV(wallCm, D - wallCm, W - vt - px(14))}
              {dimLabel(formatNumber(interiorD, 0), W - vt - px(14), D / 2, { rotate: true })}
            </g>
          )}

          {/* resize handles */}
          {(
            [
              ['left', -px(17), D / 2, 'ew-resize'],
              ['right', W + px(17), D / 2, 'ew-resize'],
              ['top', W / 2, -px(17), 'ns-resize'],
              ['bottom', W / 2, D + px(17), 'ns-resize'],
            ] as const
          ).map(([side, x, y, cursor]) => (
            <rect
              key={side}
              x={x - handle / 2}
              y={y - handle / 2}
              width={handle}
              height={handle}
              fill="#fff"
              stroke={SELECT}
              {...stroke}
              strokeWidth={1.5}
              style={{ cursor }}
              onPointerDown={startEdge(side)}
            >
              <title>{t('plan.resize')}</title>
            </rect>
          ))}
        </g>
      </svg>

      {planTool !== 'select' && <p role="status" className="glass pointer-events-none absolute left-3 top-3 rounded-xl px-3 py-2 text-xs">{planTool === 'wall' ? t(wallStart ? 'arch.wallNext' : 'arch.wallFirst') : planTool === 'wall-door' || planTool === 'wall-window' ? t('arch.wallOpeningTool') : t('arch.planTool')}
        {planTool === 'wall' && wallHover?.errors.map((code) => <span key={code} className="ml-2 font-semibold text-danger">{t(`arch.wallError.${code}` as never)}</span>)}</p>}
      <p className="pointer-events-none absolute bottom-6 right-[76px] text-[11px] text-faint">{t('plan.unit')}</p>

      {feedback?.kind === 'reject' && (
        <p
          role="status"
          className="pointer-events-none fixed z-30 rounded-full bg-danger px-3 py-1 text-xs font-bold text-white shadow-lift"
          style={{ left: feedback.x + 14, top: feedback.y + 14 }}
        >
          {t('plan.noSpace')}
        </p>
      )}
      {editing && (
        <div className="absolute z-20" style={{ left: editing.sx - 32, top: editing.sy - 14 }}>
          <input
            autoFocus
            aria-label={t('plan.editDim')}
            aria-invalid={editing.error ? true : undefined}
            value={editing.value}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => changeEdit(e.target.value)}
            onBlur={() => setEditing(null)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') setEditing(null)
            }}
            className={`h-7 w-16 rounded-[8px] border-2 bg-white px-1 text-center text-[13px] font-bold outline-none ${editing.error ? 'border-danger' : 'border-primary'}`}
          />
          {editing.error && (
            <p role="alert" className="absolute left-0 top-8 z-30 w-52 rounded-[8px] bg-danger px-2 py-1 text-[11px] leading-snug text-white">
              {editing.error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
