import { create } from 'zustand'
import { createDefaultConfig } from '@/data/defaults'
import { presetOf } from '@/data/openingCatalog'
import { newId } from '@/lib/id'
import { MAX_NAME_LENGTH } from '@/data/limits'
import {
  addOpening,
  autoFixOpenings,
  replaceVariant,
  resetOpeningToModel,
  clampDimension,
  clampOpening,
  clampOverhang,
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
import { readJson, writeJson } from '@/lib/storage'
import type { TranslationKey } from '@/lib/i18n'

export const PROJECT_STORAGE_KEY = 'casacasette:project:v1'

export type Selection = { kind: 'opening'; id: string } | { kind: 'wall'; wall: WallId } | { kind: 'extension' } | null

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
  undo(): void
  redo(): void
  save(): void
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
  updateExtension(patch: Partial<ExtensionConfig>): void
  removeExtension(): void
  addOpening(variant: OpeningVariant): void
  updateOpening(id: string, patch: Partial<Pick<Opening, 'widthM' | 'heightM' | 'offsetM' | 'sillHeightM'>>): void
  /** Drag placement: snaps to the nearest free slot on the opening's wall; windows also follow the pointer vertically. */
  moveOpening(id: string, offsetM: number, sillHeightM?: number, wall?: WallId): void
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
  return config.extension ? { ...config, extension: clampExtension(config, config.extension) } : config
}

/** Reads the last saved project; falls back to the default for missing, old or corrupted data. */
export function loadPersistedProject(): CabinConfiguration {
  const stored = readJson(PROJECT_STORAGE_KEY)
  if (stored !== null) {
    const parsed = parseCabinConfig(stored)
    if (parsed.ok) return normalizeExtension(parsed.value)
  }
  return createDefaultConfig()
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
    const now = Date.now()
    const merge = key !== '' && key === lastKey && now - lastAt < COALESCE_MS
    lastKey = key
    lastAt = now
    set({ config: next, past: merge ? past : [...past, config].slice(-HISTORY_LIMIT), future: [], ...extra })
  }
  const patch = (key: string, fn: (c: CabinConfiguration) => CabinConfiguration) => commit(fn(get().config), key)

  const keepSelection = (config: CabinConfiguration, sel: Selection): Selection =>
    sel?.kind === 'opening' && !config.openings.some((o) => o.id === sel.id) ? null :
    sel?.kind === 'extension' && !config.extension ? null : sel

  return {
    config: loadPersistedProject(),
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
      writeJson(PROJECT_STORAGE_KEY, get().config)
      set({ lastSaved: Date.now() })
    },

    setName: (name) => patch('name', (c) => ({ ...c, name: name.slice(0, MAX_NAME_LENGTH) })),
    setDimension: (field, value) =>
      patch(`dim:${field}`, (c) => ({ ...c, dimensions: { ...c.dimensions, [field]: clampDimension(field, value) } })),
    setWallThickness: (mm) => patch('thickness', (c) => ({ ...c, wallThicknessMm: mm })),
    setCornerJoint: (cornerJoint) => patch('cornerJoint', (c) => ({ ...c, cornerJoint })),
    setRoof: (p) =>
      patch(`roof:${Object.keys(p).join(',')}`, (c) => {
        const roof = { ...c.roof, ...p }
        roof.pitchDeg = clampPitch(roof.pitchDeg)
        roof.overhangM = clampOverhang(roof.overhangM)
        return { ...c, roof }
      }),
    setRidgeHeight: (totalHeightM) =>
      patch('roof:pitchDeg', (c) => ({ ...c, roof: { ...c.roof, pitchDeg: pitchForTotalHeight(c, totalHeightM) } })),
    setFinishes: (p) => patch(`fin:${Object.keys(p).join(',')}`, (c) => ({ ...c, finishes: { ...c.finishes, ...p } })),
    setAccessories: (p) => patch(`acc:${Object.keys(p).join(',')}`, (c) => ({ ...c, accessories: { ...c.accessories, ...p } })),

    addOpening: (variant) => {
      const { config, selection } = get()
      const preferred = selection?.kind === 'wall' ? selection.wall : undefined
      const res = addOpening(config, variant, preferred)
      if (res.ok) commit(res.config, '', { selection: { kind: 'opening', id: res.opening.id }, notice: null })
      else set({ notice: notice('op.noSpace') })
    },
    addOpeningAt: (variant, wall, offsetM) => {
      const { config } = get()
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
    moveOpening: (id, offsetM, sillHeightM, wall) =>
      patch(`move:${id}`, (c) => {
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
    updateExtension: (p) => patch('extension', (c) => {
      if (!c.extension) return c
      return { ...c, extension: clampExtension(c, { ...c.extension, ...p }) }
    }),
    removeExtension: () => {
      patch('', (c) => ({ ...c, extension: undefined }))
      const sel = get().selection
      if (sel?.kind === 'extension') set({ selection: null })
    },
    reset: () => commit(createDefaultConfig(), '', { selection: null, notice: null }),
    load: (config) => commit(normalizeExtension(config), '', { selection: null, notice: null }),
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
      writeJson(PROJECT_STORAGE_KEY, state.config)
      useProjectStore.setState({ lastSaved: Date.now() })
    }, 150)
  })
  window.addEventListener('storage', (e) => {
    if (e.key !== PROJECT_STORAGE_KEY) return
    const parsed = parseCabinConfig(readJson(PROJECT_STORAGE_KEY))
    if (parsed.ok) useProjectStore.setState({ config: parsed.value })
  })
}
