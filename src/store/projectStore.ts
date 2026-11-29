import { canPlaceContext, contextInstances, type ContextInstance } from '@/domain/context/context'
import { shelterPitchMin } from '@/domain/geometry/shelter'
import { normalizeHeading } from '@/domain/geometry/rotation'
import { ROOF_LIMITS } from '@/data/limits'
import { stairGeometry } from '@/domain/building/stairs'
import { levelsOf } from '@/domain/building/levels'
import type { DrawnWall, InteriorWall, WallOpening, Room, Staircase } from '@/domain/cabin/types'
import { removeFloor, switchFloor, syncActiveFloor, updateFloor, projectFloor, singleFloor } from '@/domain/building/levels'
import type { BuildingFloor } from '@/domain/cabin/types'
import { create } from 'zustand'
import { createDefaultConfig } from '@/data/defaults'
import { presetOf } from '@/data/openingCatalog'
import { newId } from '@/lib/id'
import { MAX_NAME_LENGTH } from '@/data/limits'
import {
  addOpening,
  duplicateOpening,
  autoFixOpenings,
  replaceVariant,
  resetOpeningToModel,
  clampDimension,
  clampOpening,
  clampFrontOverhang,
  clampOverhang,
  createCanopyExtension,
  createDefaultExtension,
  clampExtension,
  clampPitch,
  moveOpeningToWall,
  pitchForTotalHeight,
  roundTo,
} from '@/domain/cabin/operations'
import { parseCabinConfig } from '@/domain/cabin/schema'
import type {
  Accessories,
  CabinConfiguration,
  Dimensions,
  Finishes,
  Opening,
  OpeningVariant,
  RoofConfig,
  WallId,
  WallThicknessMm,
  CornerJoint,
} from '@/domain/cabin/types'
import type { ExtensionConfig } from '@/domain/cabin/types'
import { findFreeOffset, offsetRange } from '@/domain/geometry/openings'
import { validateOpening } from '@/domain/validation/validate'
import { asFloor, createWall, findOpeningOffset, WALL_OPENING_DEFAULTS, resizeWall, translateWall, wallErrors, type Point, type WallError } from '@/domain/building/drawnWalls'
import { applyFootprint } from '@/domain/footprint/operations'
import { fitFootprint, polygonContainsRect, type FootprintSpec } from '@/domain/footprint/footprint'
import { cabinFootprint } from '@/domain/footprint/segments'
import { clampToFloor, createFurniture, duplicateFurniture, footprintHalf, MAX_FURNITURE_PER_FLOOR, rotateFurniture } from '@/domain/furniture/furniture'
import { readJson, writeJson } from '@/lib/storage'
import type { TranslationKey } from '@/lib/i18n'

export const PROJECT_STORAGE_KEY = 'casacasette:project:v1'

export type Selection = { kind: 'opening'; id: string } | { kind: 'wall'; wall: WallId } | { kind: 'extension' } | { kind: 'partition' | 'room' | 'stair' | 'furniture' | 'drawnWall' | 'wallOpening' | 'context'; id: string } | null

export interface Notice {
  id: number
  key: TranslationKey
}

interface ProjectState {
  config: CabinConfiguration
  selection: Selection
  notice: Notice | null
  past: CabinConfiguration[]
  future: CabinConfiguration[]
  /** Epoch ms of the last write to browser storage, null until the first save. */
  lastSaved: number | null
  addFloor(duplicate?: boolean): void
  removeFloor(id: string): void
  switchFloor(id: string): void
  updateFloor(id: string, patch: Partial<Pick<BuildingFloor, 'name' | 'visible' | 'slabThicknessM'>>): void
  undo(): void
  redo(): void
  addPartition(axis: 'x' | 'z', positionM: number): void
  updatePartition(id: string, patch: Partial<Pick<InteriorWall, 'positionM' | 'thicknessM' | 'door'>>): void
  removePartition(id: string): void
  updateRoom(id: string, patch: Partial<Pick<Room, 'name' | 'material'>>): void
  /** Adds a drawn wall; returns the error codes (and adds nothing) when the geometry is invalid. */
  addWall(from: Point, to: Point): WallError[]
  updateWall(id: string, patch: { lengthM?: number; thicknessM?: number; dx?: number; dz?: number }): void
  removeWall(id: string): void
  /** Adds a door or window to a drawn wall near `offsetM`; returns false when there is no room for it. */
  addWallOpening(wallId: string, kind: WallOpening['kind'], offsetM?: number): boolean
  updateWallOpening(id: string, patch: Partial<Pick<WallOpening, 'offsetM' | 'widthM' | 'heightM' | 'sillM'>>): void
  removeWallOpening(id: string): void
  /** Sets the footprint of all floors (`null` = rectangle). Refused with a notice when it cannot be applied safely. */
  setFootprint(spec: FootprintSpec | null): void
  addFurniture(kind: string): void
  updateContext(id: string, changes: Partial<Pick<ContextInstance, 'x' | 'z' | 'facing' | 'asset' | 'hidden'>>): boolean
  duplicateContext(id: string): void
  removeContext(id: string): void
  resetContext(): void
  moveFurniture(id: string, xM: number, zM: number, separateStep?: boolean): void
  rotateFurniture(id: string, rotation?: number): void
  duplicateFurniture(id: string): void
  removeFurniture(id: string): void
  addStair(type: Staircase['type']): void
  updateStair(id: string, patch: Partial<Omit<Staircase, 'id' | 'fromFloorId'>>): void
  removeStair(id: string): void
  recoveryRequired: boolean
  save(): boolean
  setRidgeHeight(totalHeightM: number): void
  addOpeningAt(variant: OpeningVariant, wall: WallId, offsetM: number): void
  setName(name: string): void
  setDimension(field: keyof Dimensions, value: number): void
  setWallThickness(mm: WallThicknessMm): void
  setCornerJoint(joint: CornerJoint): void
  setRoof(patch: Partial<RoofConfig>): void
  setFinishes(patch: Partial<Finishes>): void
  setAccessories(patch: Partial<Accessories>): void
  addExtension(type?: ExtensionConfig['type']): void
  addCanopy(): void
  updateExtension(patch: Partial<ExtensionConfig>): void
  removeExtension(): void
  addOpening(variant: OpeningVariant): void
  duplicateOpening(id: string): void
  updateOpening(id: string, patch: Partial<Pick<Opening, 'widthM' | 'heightM' | 'offsetM' | 'sillHeightM'>>): void
  /** Drag placement: snaps to the nearest free slot on the opening's wall; windows also follow the pointer vertically. */
  moveOpening(id: string, offsetM: number, sillHeightM?: number, wall?: WallId, separateStep?: boolean): void
  setOpeningWall(id: string, wall: WallId): void
  /** Replaces the model of an opening, keeping wall and centre; flags (never removes) the opening if the result is invalid. */
  setOpeningVariant(id: string, variant: OpeningVariant): void
  resetOpeningSize(id: string): void
  removeOpening(id: string): void
  fixOpenings(): void
  select(selection: Selection): void
  reset(): void
  load(config: CabinConfiguration): void
  dismissNotice(): void
}

/** Re-applies the current extension rules (derived pitch, limits) to loaded data. */
function normalizeExtension(config: CabinConfiguration): CabinConfiguration {
  return config.extension ? syncActiveFloor({ ...config, extension: clampExtension(config, config.extension) }) : config
}

let recoveryRequired = false
/** Reads the last saved project; falls back to the default for missing, old or corrupted data. */
export function loadPersistedProject(): CabinConfiguration {
  recoveryRequired = false
  let raw: string | null = null
  try { raw = window.localStorage.getItem(PROJECT_STORAGE_KEY) } catch { /* unavailable storage */ }
  const stored = readJson(PROJECT_STORAGE_KEY)
  if (raw !== null) {
    const parsed = parseCabinConfig(stored)
    if (parsed.ok) return singleFloor(normalizeExtension(parsed.value))
    // Preserve the exact bytes and block automatic writes until an explicit reset/import.
    recoveryRequired = true
    try { window.localStorage.setItem(`${PROJECT_STORAGE_KEY}:recovery`, raw) } catch { /* original remains untouched */ }
  }
  return projectFloor(createDefaultConfig())
}

let noticeSeq = 0
const notice = (key: TranslationKey): Notice => ({ id: ++noticeSeq, key })

const HISTORY_LIMIT = 100
const COALESCE_MS = 700

export const useProjectStore = create<ProjectState>((set, get) => {
  let lastKey = ''
  let lastAt = 0

  /** Applies a change and records history; rapid successive changes with the same key (slider drags) form one undo step. */
  const commit = (next: CabinConfiguration, key: string, extra: Partial<ProjectState> = {}) => {
    const { config, past } = get()
    if (next === config) return
    next = syncActiveFloor(next)
    const now = Date.now()
    const merge = key !== '' && key === lastKey && now - lastAt < COALESCE_MS
    lastKey = key
    lastAt = now
    set({ config: next, past: merge ? past : [...past, config].slice(-HISTORY_LIMIT), future: [], ...extra })
  }
  const patch = (key: string, fn: (c: CabinConfiguration) => CabinConfiguration) => commit(fn(get().config), key)

  const keepSelection = (config: CabinConfiguration, sel: Selection): Selection =>
    sel?.kind === 'opening' && !config.openings.some((o) => o.id === sel.id) ? null :
    sel?.kind === 'extension' && !config.extension ? null :
    sel?.kind === 'context' && !contextInstances(config).some((item) => item.id === sel.id) ? null :
    sel?.kind === 'partition' && !config.partitions?.some((p) => p.id === sel.id) ? null :
    sel?.kind === 'wallOpening' && !config.walls?.some((w) => w.openings?.some((o) => o.id === sel.id)) ? null :
    sel?.kind === 'drawnWall' && !config.walls?.some((w) => w.id === sel.id) ? null :
    sel?.kind === 'furniture' && !config.furniture?.some((f) => f.id === sel.id) ? null :
    sel?.kind === 'room' && !config.rooms?.some((r) => r.id === sel.id) ? null :
    sel?.kind === 'stair' && !config.building?.stairs?.some((s) => s.id === sel.id) ? null : sel

  return {
    addPartition: (axis, positionM) => {
      const c = get().config
      const partitions = c.partitions ?? []
      if (partitions.length >= 12) return
      const span = axis === 'x' ? c.dimensions.widthM : c.dimensions.depthM
      const position = Math.round(positionM * 10) / 10
      if (!Number.isFinite(position) || Math.abs(position) > span / 2 - 0.5 || partitions.some((p) => p.axis === axis && Math.abs(p.positionM - position) < 0.5)) return
      const partition: InteriorWall = { id: newId('partition'), axis, positionM: position, thicknessM: 0.1 }
      commit({ ...c, partitions: [...partitions, partition] }, '', { selection: { kind: 'partition', id: partition.id } })
    },
    updatePartition: (id, p) => patch(`partition:${id}`, (c) => {
      const wall = c.partitions?.find((w) => w.id === id)
      if (!wall) return c
      const next = { ...wall, ...p }
      if (next.door) {
        const doorSpan = wall.axis === 'x' ? c.dimensions.depthM : c.dimensions.widthM
        if (!Number.isFinite(next.door.positionM) || next.door.widthM < 0.6 || next.door.widthM > 1.2 || next.door.heightM < 1.8 || next.door.heightM > c.dimensions.wallHeightM - 0.1 || Math.abs(next.door.positionM) + next.door.widthM / 2 > doorSpan / 2 - 0.15) return c
      }
      const span = wall.axis === 'x' ? c.dimensions.widthM : c.dimensions.depthM
      if (!Number.isFinite(next.positionM) || !Number.isFinite(next.thicknessM) || next.thicknessM < 0.04 || next.thicknessM > 0.3 || Math.abs(next.positionM) + next.thicknessM / 2 > span / 2 - 0.3) return c
      if (c.partitions?.some((w) => w.id !== id && w.axis === wall.axis && Math.abs(w.positionM - next.positionM) < (w.thicknessM + next.thicknessM) / 2 + 0.1)) return c
      return { ...c, partitions: c.partitions?.map((w) => w.id === id ? next : w) }
    }),
    removePartition: (id) => patch('', (c) => ({ ...c, partitions: c.partitions?.filter((p) => p.id !== id), rooms: (c.partitions?.length ?? 0) === 1 ? [] : c.rooms })),
    updateRoom: (id, p) => patch(`room:${id}`, (c) => ({ ...c, rooms: c.rooms?.map((r) => r.id === id ? { ...r, ...p, name: (p.name ?? r.name).slice(0, 80) } : r) })),
    addWall: (from, to) => {
      const c = get().config
      const result = createWall(asFloor(c), c, from, to)
      if ('errors' in result) return result.errors
      commit({ ...c, walls: [...(c.walls ?? []), result.wall] }, '', { selection: { kind: 'drawnWall', id: result.wall.id } })
      return []
    },
    updateWall: (id, p) => patch(`wall:${id}:${Object.keys(p).join(',')}`, (c) => {
      const wall = c.walls?.find((w) => w.id === id)
      if (!wall) return c
      let next: DrawnWall | null = wall
      if (p.thicknessM !== undefined) next = { ...next, thicknessM: p.thicknessM }
      if (next && p.lengthM !== undefined) next = resizeWall(asFloor(c), c, next, p.lengthM)
      if (next && (p.dx || p.dz)) next = translateWall(asFloor(c), c, next, p.dx ?? 0, p.dz ?? 0)
      if (!next || (p.thicknessM !== undefined && wallErrors(c, asFloor(c), next).length)) return c
      return { ...c, walls: c.walls!.map((w) => w.id === id ? next! : w) }
    }),
    addWallOpening: (wallId, kind, offsetM) => {
      const c = get().config
      const wall = c.walls?.find((w) => w.id === wallId)
      if (!wall) return false
      const offset = findOpeningOffset(wall, kind, c.dimensions.wallHeightM, offsetM)
      if (offset === null) return false
      const opening: WallOpening = { id: newId('wall-opening'), kind, offsetM: offset, ...WALL_OPENING_DEFAULTS[kind] }
      commit({ ...c, walls: c.walls!.map((w) => w.id === wallId ? { ...w, openings: [...(w.openings ?? []), opening] } : w) }, '', { selection: { kind: 'wallOpening', id: opening.id } })
      return true
    },
    updateWallOpening: (id, p) => patch(`wall-opening:${id}:${Object.keys(p).join(',')}`, (c) => {
      const wall = c.walls?.find((w) => w.openings?.some((o) => o.id === id))
      if (!wall) return c
      const next = { ...wall, openings: wall.openings!.map((o) => {
        if (o.id !== id) return o
        const merged = { ...o, ...p }
        return o.kind === 'door' ? { ...merged, sillM: 0 } : merged
      }) }
      return wallErrors(c, asFloor(c), next).length ? c : { ...c, walls: c.walls!.map((w) => w.id === wall.id ? next : w) }
    }),
    removeWallOpening: (id) => { const c = get().config; commit({ ...c, walls: c.walls?.map((w) => ({ ...w, openings: w.openings?.filter((o) => o.id !== id) })) }, '', { selection: null }) },
    removeWall: (id) => { const c = get().config; commit({ ...c, walls: c.walls?.filter((w) => w.id !== id) }, '', { selection: null }) },
    setFootprint: (spec) => {
      const c = get().config
      const result = applyFootprint(c, spec ?? undefined)
      if ('error' in result) { set({ notice: notice(`footprint.blocked.${result.error}`) }); return }
      commit(result.config, '', { notice: result.roofChanged ? notice('footprint.roofChanged') : null })
    },
    addFurniture: (kind) => {
      const c = get().config
      const item = createFurniture(c, kind)
      if (!item) return
      commit({ ...c, furniture: [...(c.furniture ?? []), item] }, '', { selection: { kind: 'furniture', id: item.id } })
    },
    updateContext: (id, changes) => {
      const { config } = get()
      const items = contextInstances(config)
      const item = items.find((candidate) => candidate.id === id)
      if (!item) return false
      const next = { ...item, ...changes }
      if (!Number.isFinite(next.facing)) return false
      if (changes.facing !== undefined) next.facing = normalizeHeading(changes.facing)
      if (!next.hidden && !canPlaceContext(config, next)) return false
      if (Object.keys(changes).every((key) => next[key as keyof ContextInstance] === item[key as keyof ContextInstance])) return true
      commit({ ...config, contextObjects: items.map((candidate) => candidate.id === id ? next : candidate) }, '')
      return true
    },
    duplicateContext: (id) => {
      const { config } = get()
      const items = contextInstances(config)
      const item = items.find((candidate) => candidate.id === id)
      if (!item || items.length >= 32) return
      const copy = { ...item, id: newId('context'), hidden: false }
      for (const distance of [0.75, 1.5, 2.5, 4, 6]) {
        for (const [dx, dz] of [[distance, 0], [-distance, 0], [0, distance], [0, -distance]]) {
          const candidate = { ...copy, x: item.x + dx!, z: item.z + dz! }
          if (!canPlaceContext(config, candidate)) continue
          commit({ ...config, contextObjects: [...items, candidate] }, '', { selection: { kind: 'context', id: copy.id } })
          return
        }
      }
      set({ notice: notice('viewtool.invalidContext') })
    },
    removeContext: (id) => {
      const { config } = get()
      commit({ ...config, contextObjects: contextInstances(config).filter((item) => item.id !== id) }, '', { selection: null })
    },
    resetContext: () => {
      const { config } = get()
      if (config.contextObjects) commit({ ...config, contextObjects: undefined }, '', { selection: null })
    },
    moveFurniture: (id, xM, zM, separateStep) => patch(separateStep ? '' : `furniture:${id}`, (c) => {
      const item = c.furniture?.find((f) => f.id === id)
      if (!item || !Number.isFinite(xM) || !Number.isFinite(zM)) return c
      // Deliberate placements (3D gizmo, typed position) keep centimetres; plan dragging snaps to 5 cm.
      const moved = clampToFloor(c, { ...item, xM, zM }, separateStep ? 0.01 : 0.05)
      return moved.xM === item.xM && moved.zM === item.zM ? c : { ...c, furniture: c.furniture!.map((f) => f.id === id ? moved : f) }
    }),
    rotateFurniture: (id, rotation) => patch('', (c) => {
      const item = c.furniture?.find((f) => f.id === id)
      if (!item || (rotation !== undefined && !Number.isFinite(rotation))) return c
      const next = clampToFloor(c, rotation === undefined ? rotateFurniture(item) : { ...item, rotation: normalizeHeading(rotation) })
      if (next.rotation === item.rotation) return c
      const [hx, hz] = footprintHalf(next)
      const rect = { x0: next.xM - hx, x1: next.xM + hx, z0: next.zM - hz, z1: next.zM + hz }
      const footprint = cabinFootprint(c)
      if ((footprint && !polygonContainsRect(footprint.polygon, rect)) ||
          hx * 2 > c.dimensions.widthM - c.wallThicknessMm / 500 || hz * 2 > c.dimensions.depthM - c.wallThicknessMm / 500) {
        set({ notice: notice('viewtool.invalidContext') })
        return c
      }
      return { ...c, furniture: c.furniture!.map((f) => f.id === id ? next : f) }
    }),
    duplicateFurniture: (id) => {
      const c = get().config
      const item = c.furniture?.find((f) => f.id === id)
      if (!item || (c.furniture?.length ?? 0) >= MAX_FURNITURE_PER_FLOOR) return
      const copy = duplicateFurniture(c, item)
      commit({ ...c, furniture: [...c.furniture!, copy] }, '', { selection: { kind: 'furniture', id: copy.id } })
    },
    removeFurniture: (id) => { const c = get().config; commit({ ...c, furniture: c.furniture?.filter((f) => f.id !== id) }, '', { selection: null }) },
    addStair: (type) => {
      const c = get().config
      const building = levelsOf(c)
      const index = building.floors.findIndex((f) => f.id === building.activeFloorId)
      const to = building.floors[index + 1]
      if (!to || (building.stairs?.length ?? 0) >= 6) return
      const stair: Staircase = { id: newId('stair'), fromFloorId: building.activeFloorId, toFloorId: to.id,
        type, xM: 0, zM: 0, rotation: 0, widthM: 0.9, treadM: 0.26, steps: 16, landingM: 0.9, railing: true, material: 'wood' }
      // Find a valid initial placement; failed placements never create invisible/stale entities.
      const w = Math.min(c.dimensions.widthM, to.dimensions.widthM)
      const d = Math.min(c.dimensions.depthM, to.dimensions.depthM)
      for (const rotation of [0, 90, 180, 270] as const) for (let x = -w / 2 + 0.2; x < w / 2; x += 0.2) for (let z = -d / 2 + 0.2; z < d / 2; z += 0.2) {
        const candidate = { ...stair, rotation, xM: roundTo(x), zM: roundTo(z) }
        if (!stairGeometry(c, candidate).errors.length && !(building.stairs ?? []).some((s) => s.fromFloorId === candidate.fromFloorId || s.toFloorId === candidate.toFloorId)) {
          commit({ ...c, building: { ...building, stairs: [...(building.stairs ?? []), candidate] } }, '', { selection: { kind: 'stair', id: candidate.id }, notice: null })
          return
        }
      }
      set({ notice: notice('arch.noSpace') })
    },
    updateStair: (id, p) => patch(`stair:${id}`, (c) => {
      const building = levelsOf(c)
      return { ...c, building: { ...building, stairs: building.stairs?.map((s) => {
        if (s.id !== id) return s
        const next = { ...s, ...p }
        if (![next.xM, next.zM, next.widthM, next.treadM, next.steps, next.landingM].every(Number.isFinite) || next.widthM < 0.6 || next.widthM > 1.5 || next.treadM < 0.2 || next.treadM > 0.4 || !Number.isInteger(next.steps) || next.steps < 8 || next.steps > 30 || next.landingM < 0.6 || next.landingM > 2) return s
        return next
      }) } }
    }),
    removeStair: (id) => patch('', (c) => ({ ...c, building: { ...levelsOf(c), stairs: levelsOf(c).stairs?.filter((s) => s.id !== id) } })),
    config: loadPersistedProject(),
    recoveryRequired,
    // The supported editor scope is one floor; keep the legacy domain operation for migrations only.
    addFloor: () => {},
    removeFloor: (id) => commit(removeFloor(get().config, id), '', { selection: null }),
    switchFloor: (id) => {
      lastKey = ''
      set({ config: switchFloor(get().config, id), selection: null })
    },
    updateFloor: (id, p) => commit(updateFloor(get().config, id, p), `floor:${id}:${Object.keys(p).join(',')}`),
    selection: null,
    notice: null,
    past: [],
    future: [],
    lastSaved: null,

    undo: () => {
      const { past, future, config, selection } = get()
      const prev = past[past.length - 1]
      if (!prev) return
      lastKey = ''
      set({ config: prev, past: past.slice(0, -1), future: [config, ...future], selection: keepSelection(prev, selection) })
    },
    redo: () => {
      const { past, future, config, selection } = get()
      const next = future[0]
      if (!next) return
      lastKey = ''
      set({ config: next, past: [...past, config], future: future.slice(1), selection: keepSelection(next, selection) })
    },
    save: () => {
      if (get().recoveryRequired) return false
      const saved = writeJson(PROJECT_STORAGE_KEY, get().config)
      if (saved) set({ lastSaved: Date.now() })
      return saved
    },

    setName: (name) => patch('name', (c) => ({ ...c, name: name.slice(0, MAX_NAME_LENGTH) })),
    setDimension: (field, value) =>
      patch(`dim:${field}`, (c) => {
        const next = clampDimension(field, value)
        if (!Number.isFinite(next)) return c
        if (field === 'widthM' || field === 'depthM') {
          const axis = field === 'widthM' ? 'x' : 'z'
          if (c.partitions?.some((p) => p.axis === axis && Math.abs(p.positionM) + p.thicknessM / 2 >= next / 2 - c.wallThicknessMm / 1000)) {
            set({ notice: notice('arch.resizeBlocked') })
            return c
          }
          // Keep doorway bounds valid while preserving the wall and its metadata.
          if (c.partitions?.some((p) => p.axis !== axis && p.door && Math.abs(p.door.positionM) + p.door.widthM / 2 >= next / 2 - 0.15)) {
            set({ notice: notice('arch.resizeBlocked') })
            return c
          }
        }
        let resized = { ...c, dimensions: { ...c.dimensions, [field]: next } }
        if (c.footprint) {
          // Keep the removed part inside the allowed range for the new box size.
          const fitted = fitFootprint(c.footprint, resized.dimensions.widthM, resized.dimensions.depthM)
          if (!fitted) { set({ notice: notice('arch.resizeBlocked') }); return c }
          resized = { ...resized, footprint: fitted }
        }
        if (c.walls?.some((w) => wallErrors(resized, asFloor(resized), w).some((e) => e === 'bounds'))) {
          set({ notice: notice('arch.resizeBlocked') })
          return c
        }
        return resized
      }),
    setWallThickness: (mm) => patch('thickness', (c) => {
      const next = { ...c, wallThicknessMm: mm }
      if (c.walls?.some((w) => wallErrors(next, asFloor(next), w).includes('bounds'))) { set({ notice: notice('arch.resizeBlocked') }); return c }
      return next
    }),
    setCornerJoint: (cornerJoint) => patch('cornerJoint', (c) => ({ ...c, cornerJoint })),
    setRoof: (p) =>
      patch(`roof:${Object.keys(p).join(',')}`, (c) => {
        const roof = { ...c.roof, ...p }
        if (p.pitchDeg !== undefined) roof.pitchDeg = clampPitch(p.pitchDeg, shelterPitchMin(c, ROOF_LIMITS.pitchDeg.min))
        // Leaving a roof the side porch can hang from also leaves its shallower pitch allowance.
        roof.pitchDeg = Math.max(roof.pitchDeg, shelterPitchMin({ ...c, roof }, ROOF_LIMITS.pitchDeg.min))
        roof.overhangM = clampOverhang(roof.overhangM)
        if (roof.frontOverhangM !== undefined) roof.frontOverhangM = clampFrontOverhang(roof.frontOverhangM)
        return { ...c, roof }
      }),
    setRidgeHeight: (totalHeightM) =>
      patch('roof:pitchDeg', (c) => ({ ...c, roof: { ...c.roof, pitchDeg: pitchForTotalHeight(c, totalHeightM) } })),
    setFinishes: (p) => patch(`fin:${Object.keys(p).join(',')}`, (c) => ({ ...c, finishes: { ...c.finishes, ...p } })),
    setAccessories: (p) => patch(`acc:${Object.keys(p).join(',')}`, (c) => ({ ...c, accessories: { ...c.accessories, ...p } })),

    addOpening: (variant) => {
      const { config, selection } = get()
      if (config.carport) return
      const preferred = selection?.kind === 'wall' ? selection.wall : undefined
      const res = addOpening(config, variant, preferred)
      if (res.ok) commit(res.config, '', { selection: { kind: 'opening', id: res.opening.id }, notice: null })
      else set({ notice: notice('op.noSpace') })
    },
    duplicateOpening: (id) => {
      const result = duplicateOpening(get().config, id)
      if (result.ok) commit(result.config, '', { selection: { kind: 'opening', id: result.opening.id }, notice: null })
      else set({ notice: notice('op.noSpace') })
    },
    addOpeningAt: (variant, wall, offsetM) => {
      const { config } = get()
      if (config.carport) return
      const preset = presetOf(variant)
      const range = offsetRange(config, wall, preset.widthM)
      const free = range ? findFreeOffset(config, wall, preset.widthM, Math.min(range.max, Math.max(range.min, offsetM))) : null
      if (free === null) return set({ notice: notice('op.noSpace') })
      const opening: Opening = {
        id: newId('op'),
        kind: preset.kind,
        variant,
        wall,
        widthM: preset.widthM,
        heightM: preset.heightM,
        offsetM: roundTo(free),
        sillHeightM: preset.sillHeightM,
      }
      const next = clampOpening({ ...config, openings: [] }, opening)
      commit({ ...config, openings: [...config.openings, next] }, '', { selection: { kind: 'opening', id: next.id }, notice: null })
    },
    updateOpening: (id, p) =>
      patch(`op:${id}`, (c) => ({ ...c, openings: c.openings.map((o) => (o.id === id ? clampOpening(c, { ...o, ...p }) : o)) })),
    moveOpening: (id, offsetM, sillHeightM, wall, separateStep) =>
      patch(separateStep ? '' : `move:${id}`, (c) => {
        const o = c.openings.find((x) => x.id === id)
        if (!o) return c
        const target = wall ?? o.wall
        const range = offsetRange(c, target, o.widthM)
        if (!range) return c
        const wanted = Math.min(range.max, Math.max(range.min, offsetM))
        const free = findFreeOffset(c, target, o.widthM, wanted, id)
        if (free === null) return c
        const moved = clampOpening(c, {
          ...o,
          wall: target,
          offsetM: free,
          sillHeightM: o.kind === 'window' && sillHeightM !== undefined ? sillHeightM : o.sillHeightM,
        })
        if (moved.wall === o.wall && moved.offsetM === o.offsetM && moved.sillHeightM === o.sillHeightM) return c
        return { ...c, openings: c.openings.map((x) => (x.id === id ? moved : x)) }
      }),
    setOpeningWall: (id, wall) => patch('', (c) => ({ ...c, openings: moveOpeningToWall(c, id, wall) })),
    setOpeningVariant: (id, variant) => {
      patch('', (c) => ({ ...c, openings: replaceVariant(c, id, variant) }))
      const { config } = get()
      const o = config.openings.find((x) => x.id === id)
      if (o && validateOpening(config, o).length) set({ notice: notice('cat.replacedInvalid') })
      else set({ notice: null })
    },
    resetOpeningSize: (id) => patch('', (c) => ({ ...c, openings: resetOpeningToModel(c, id) })),
    removeOpening: (id) => {
      patch('', (c) => ({ ...c, openings: c.openings.filter((o) => o.id !== id) }))
      const sel = get().selection
      if (sel?.kind === 'opening' && sel.id === id) set({ selection: null })
    },
    fixOpenings: () => {
      patch('', autoFixOpenings)
      set({ notice: notice('op.fixed') })
    },

    addExtension: (type = 'veranda') => {
      const { config } = get()
      const ext = clampExtension(config, createDefaultExtension(config, type, 'front'))
      commit({ ...config, extension: ext }, '', { selection: { kind: 'extension' }, notice: null })
    },
    addCanopy: () => {
      const { config } = get()
      commit({ ...config, extension: clampExtension(config, createCanopyExtension(config)) }, '', { notice: null })
    },
    updateExtension: (p) => patch('extension', (c) => {
      if (!c.extension) return c
      return { ...c, extension: clampExtension(c, { ...c.extension, ...p }) }
    }),
    removeExtension: () => {
      patch('', (c) => ({ ...c, extension: undefined }))
      const sel = get().selection
      if (sel?.kind === 'extension') set({ selection: null })
    },
    reset: () => commit(createDefaultConfig(), '', { selection: null, notice: null, recoveryRequired: false }),
    load: (config) => commit(singleFloor(normalizeExtension(config)), '', { selection: null, notice: null, recoveryRequired: false }),
    select: (selection) => set({ selection }),
    dismissNotice: () => set({ notice: null }),
  }
})

// Autosave (debounced) + keep other tabs in sync.
let saveTimer: ReturnType<typeof setTimeout> | undefined
if (typeof window !== 'undefined') {
  useProjectStore.subscribe((state, prev) => {
    if (state.config === prev.config) return
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      if (state.recoveryRequired) return
      if (writeJson(PROJECT_STORAGE_KEY, state.config)) useProjectStore.setState({ lastSaved: Date.now() })
    }, 150)
  })
  window.addEventListener('storage', (e) => {
    if (e.key !== PROJECT_STORAGE_KEY) return
    const parsed = parseCabinConfig(readJson(PROJECT_STORAGE_KEY))
    if (parsed.ok) useProjectStore.setState({ config: parsed.value, selection: null, past: [], future: [], recoveryRequired: false })
  })
}
