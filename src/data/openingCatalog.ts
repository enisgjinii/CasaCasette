import catalogMeta from './catalogMeta.generated.json'
import library from './modelLibrary.generated.json'
import type { ModelSpec } from './modelCatalog'
import type { OpeningKind, OpeningVariant } from '@/domain/cabin/types'
import { t } from '@/lib/i18n'

/** Pricing / grouping family of an opening. Rates are set per family in the (demo) price list. */
export const RATE_GROUPS = [
  'door-single',
  'door-double',
  'door-wide',
  'door-garage',
  'door-sliding',
  'door-glazed',
  'window-standard',
  'window-large',
  'window-strip',
  'window-kiosk',
] as const
export type RateGroup = (typeof RATE_GROUPS)[number]

/** How the opening is drawn in the 2D plan. */
export type PlanSymbol = 'single' | 'double' | 'garage' | 'sliding' | 'window'

export interface OpeningPreset {
  variant: OpeningVariant
  kind: OpeningKind
  widthM: number
  heightM: number
  sillHeightM: number
  /** Number of glazed panes / door leaves, used only by the built-in procedural meshes. */
  panes: number
  /** Glazing bars of the built-in cottage door and window: panes across and down. */
  grid?: { cols: number; rows: number }
  group: RateGroup
  plan: PlanSymbol
  model?: ModelSpec
  /** Short model code from the source library (e.g. "D3", "W11"), shown next to the size. */
  code?: string
  builtIn: boolean
  /** Product preview from the archived source catalogue, only when it matches this model unambiguously. */
  thumb?: string
  /** Every live catalogue row of this geometry was deleted at the source: kept for saved projects, hidden from browsing. */
  archived: boolean
  /** Nominal opening size in the source catalogue (cm); the model's outer frame is larger. */
  nominal?: { widthCm: number; heightCm: number }
  /** Glazing options listed for this geometry in the source catalogue (informational; they do not change the geometry). */
  glazings: string[]
  sourceIdent?: string
}

type Meta = {
  thumb: string | null
  archived: boolean
  sourceIdent: string | null
  nominalWidthCm: number | null
  nominalHeightCm: number | null
  glazings: string[]
}
const META = catalogMeta as Record<string, Meta>

/** Catalogue metadata for a runtime model id (built-ins reuse the metadata of the model they are made from). */
function metaFor(modelId: string | undefined): Pick<OpeningPreset, 'thumb' | 'archived' | 'nominal' | 'glazings' | 'sourceIdent'> {
  const m = modelId ? META[modelId] : undefined
  return {
    thumb: m?.thumb ?? undefined,
    archived: m?.archived ?? false,
    nominal: m?.nominalWidthCm && m.nominalHeightCm ? { widthCm: m.nominalWidthCm, heightCm: m.nominalHeightCm } : undefined,
    glazings: m?.glazings ?? [],
    sourceIdent: m?.sourceIdent ?? undefined,
  }
}

const PLAN_OF: Record<RateGroup, PlanSymbol> = {
  'door-single': 'single',
  'door-double': 'double',
  'door-wide': 'double',
  'door-garage': 'garage',
  'door-sliding': 'sliding',
  'door-glazed': 'double',
  'window-standard': 'window',
  'window-large': 'window',
  'window-strip': 'window',
  'window-kiosk': 'window',
}

type Entry = (typeof library)[number]

function lib(id: string): ModelSpec {
  const e = library.find((x) => x.id === id)
  if (!e) throw new Error(`Model "${id}" is missing from the library manifest`)
  return { obj: e.obj, mtl: e.mtl, flipDepth: e.flipDepth }
}

/** Hand-tuned presets that existed before the library was imported (ids are stable: saved projects use them). */
const BUILT_IN: OpeningPreset[] = [
  { variant: 'door-single', kind: 'door', widthM: 0.9, heightM: 2, sillHeightM: 0, panes: 1, group: 'door-single', plan: 'single', builtIn: true, model: lib('d2-850x1980-50'), ...metaFor('d2-850x1980-50') },
  { variant: 'door-double', kind: 'door', widthM: 1.5, heightM: 2, sillHeightM: 0, panes: 2, group: 'door-double', plan: 'double', builtIn: true, model: { ...lib('d2-850x1980-50'), instances: 2 }, ...metaFor('d2-850x1980-50') },
  { variant: 'door-garage', kind: 'door', widthM: 2.37, heightM: 2.09, sillHeightM: 0, panes: 1, group: 'door-garage', plan: 'garage', builtIn: true, model: { ...lib('22'), rotateMaps: true, rotate180: true }, ...metaFor('22') },
  {
    variant: 'door-garage-wood',
    kind: 'door',
    widthM: 2.38,
    heightM: 2.09,
    sillHeightM: 0,
    panes: 1,
    group: 'door-garage',
    plan: 'garage',
    builtIn: true,
    model: { ...lib('24'), wood: { url: '/models/textures/bump_tex_wall.png', rotate: false, tint: '#6e4f3c' } },
    ...metaFor('24'),
  },
  { variant: 'door-panelled', kind: 'door', widthM: 0.77, heightM: 1.77, sillHeightM: 0, panes: 1, grid: { cols: 2, rows: 4 }, group: 'door-single', plan: 'single', builtIn: true, ...metaFor(undefined) },
  { variant: 'door-double-glazed', kind: 'door', widthM: 1.31, heightM: 1.77, sillHeightM: 0, panes: 2, grid: { cols: 2, rows: 5 }, group: 'door-double', plan: 'double', builtIn: true, ...metaFor(undefined) },
  { variant: 'door-double-clear', kind: 'door', widthM: 1.44, heightM: 1.8, sillHeightM: 0, panes: 2, grid: { cols: 1, rows: 1 }, group: 'door-double', plan: 'double', builtIn: true, ...metaFor(undefined) },
  { variant: 'door-stable', kind: 'door', widthM: 1.3, heightM: 2.36, sillHeightM: 0, panes: 1, group: 'door-single', plan: 'single', builtIn: true, ...metaFor(undefined) },
  { variant: 'door-playhouse', kind: 'door', widthM: 0.6, heightM: 1.24, sillHeightM: 0, panes: 1, grid: { cols: 2, rows: 2 }, group: 'door-single', plan: 'single', builtIn: true, ...metaFor(undefined) },
  { variant: 'window-sidelight', kind: 'window', widthM: 0.45, heightM: 1.8, sillHeightM: 0.05, panes: 1, grid: { cols: 2, rows: 5 }, group: 'window-standard', plan: 'window', builtIn: true, ...metaFor(undefined) },
  { variant: 'window-playhouse', kind: 'window', widthM: 0.48, heightM: 0.48, sillHeightM: 0.7, panes: 1, grid: { cols: 2, rows: 2 }, group: 'window-standard', plan: 'window', builtIn: true, ...metaFor(undefined) },
  { variant: 'window-grid', kind: 'window', widthM: 0.6, heightM: 0.8, sillHeightM: 0.95, panes: 1, grid: { cols: 2, rows: 3 }, group: 'window-standard', plan: 'window', builtIn: true, ...metaFor(undefined) },
  { variant: 'window-double-grid', kind: 'window', widthM: 1.25, heightM: 0.78, sillHeightM: 0.9, panes: 2, grid: { cols: 2, rows: 3 }, group: 'window-standard', plan: 'window', builtIn: true, ...metaFor(undefined) },
  { variant: 'window-standard', kind: 'window', widthM: 0.9, heightM: 1, sillHeightM: 0.9, panes: 2, group: 'window-standard', plan: 'window', builtIn: true, ...metaFor(undefined) },
  { variant: 'window-large', kind: 'window', widthM: 1.5, heightM: 1.2, sillHeightM: 0.8, panes: 3, group: 'window-large', plan: 'window', builtIn: true, ...metaFor(undefined) },
]

/** Library entries that are not openings (stairs, ladder) or duplicates (136 is geometrically identical to 96). */
export const NON_OPENING_MODELS = /^(115|119|120|121|122|stairs-.*|136)$/

/** Kiosk hatches: a hole in the wall with a flap that folds down into a counter. The model also contains the flap, so only its frame sets the size. */
const KIOSK_FRAME_CM: Record<string, { widthCm: number; heightCm: number; flipY: boolean }> = {
  '135': { widthCm: 140, heightCm: 101.3, flipY: true },
  '96': { widthCm: 95.8, heightCm: 101.3, flipY: true },
}

/** Models already exposed as built-in presets. */
const BUILT_IN_MODEL_IDS = new Set(['d2-850x1980-50', '22', '24'])

const cmToM = (cm: number) => Math.round(cm) / 100

function classify(e: Entry): { kind: OpeningKind; group: RateGroup; sill: number } {
  const w = e.widthCm / 100
  const h = e.heightCm / 100
  const id = e.id
  const door = (group: RateGroup) => ({ kind: 'door' as const, group, sill: 0 })
  if (/^(alu|sliding|naujas-5)/.test(id)) return door('door-sliding')
  if (id === '23') return door('door-garage')
  if (/^d\d+/.test(id)) return door(w >= 2.5 ? 'door-wide' : w >= 1.4 ? 'door-double' : 'door-single')
  if (/^door-18/.test(id)) return door(w >= 2.2 ? 'door-wide' : 'door-double')
  if (/^(79|81|83)$/.test(id)) return door('door-double')
  if (/^(12|76|77|78|84|85|134)$/.test(id)) return door('door-single')
  if (h >= 1.9) return door('door-glazed') // floor-to-ceiling glazing (w5, w7, w11–w13)
  if (id in KIOSK_FRAME_CM) return { kind: 'window', group: 'window-kiosk', sill: 1 }
  if (/^w6/.test(id)) return { kind: 'window', group: 'window-strip', sill: 1.6 }
  const group: RateGroup = w * h < 1.3 ? 'window-standard' : 'window-large'
  return { kind: 'window', group, sill: h <= 1.1 ? 0.9 : h <= 1.6 ? 0.6 : 0.3 }
}

function codeOf(source: string): string {
  const name = source.replace(/\.obj$/i, '').trim()
  const n = /^naujas - (\d+)/i.exec(name)
  if (n) return `N${n[1]}`
  const d = /^door (\d+)x\d+\s*(\S*)/i.exec(name)
  if (d) return `DOOR-${d[1]}${d[2] ? `/${d[2]}` : ''}`
  const sl = /^sliding(?: door.*?(\d{4})x\d+| (\d+))/i.exec(name)
  if (sl) return `SLID-${sl[1] ?? sl[2]}`
  if (/^alu/i.test(name)) return `ALU-${/(\d+)\.?$/.exec(name.replace(/x\d+$/, ''))?.[1] ?? ''}${/x(\d+)$/i.exec(name)?.[1] ?? ''}`
  return name.split(/\s+/)[0]!.toUpperCase().replace(/_218$/, '')
}

const LIBRARY_PRESETS: OpeningPreset[] = library
  .filter((e) => !NON_OPENING_MODELS.test(e.id) && !BUILT_IN_MODEL_IDS.has(e.id))
  .map((e) => {
    const c = classify(e)
    const kiosk = KIOSK_FRAME_CM[e.id]
    return {
      variant: e.id,
      kind: c.kind,
      widthM: cmToM(kiosk?.widthCm ?? e.widthCm),
      heightM: cmToM(kiosk?.heightCm ?? e.heightCm),
      sillHeightM: c.sill,
      panes: 1,
      group: c.group,
      plan: PLAN_OF[c.group],
      model: { obj: e.obj, mtl: e.mtl, flipDepth: e.flipDepth, ...(kiosk ? { fit: kiosk } : {}) },
      code: codeOf(e.source),
      builtIn: false,
      ...metaFor(e.id),
    }
  })

const ALL = [...BUILT_IN, ...LIBRARY_PRESETS]

/** Every known opening (including archived ones, so saved projects keep rendering), keyed by its stable id. */
export const OPENING_CATALOG: Record<OpeningVariant, OpeningPreset> = Object.fromEntries(ALL.map((p) => [p.variant, p]))
export const OPENING_IDS: OpeningVariant[] = ALL.map((p) => p.variant)

/** Preset for an id; unknown ids (e.g. from an old file) fall back to the standard window so geometry never breaks. */
export const presetOf = (variant: OpeningVariant): OpeningPreset => OPENING_CATALOG[variant] ?? ALL[ALL.findIndex((p) => p.variant === 'window-standard')]!

export const isKnownVariant = (v: string): boolean => Object.hasOwn(OPENING_CATALOG, v)

/** Models users may pick: archived entries and the two procedural placeholder windows stay renderable (saved projects, default cabin) but are not offered. */
const HIDDEN_BUILT_INS = new Set<string>(['window-standard', 'window-large'])
export const SELECTABLE_PRESETS: OpeningPreset[] = ALL.filter((p) => !p.archived && !HIDDEN_BUILT_INS.has(p.variant))

/** Catalogue sections in display order, with their selectable items sorted by width then height. */
export function catalogByGroup(): { group: RateGroup; items: OpeningPreset[] }[] {
  return RATE_GROUPS.map((group) => ({
    group,
    items: SELECTABLE_PRESETS.filter((p) => p.group === group).sort((a, b) => a.widthM - b.widthM || a.heightM - b.heightM),
  })).filter((s) => s.items.length > 0)
}

/** Human-readable name: built-ins have translated names, library models get "Type W×H · CODE". */
export function openingLabel(variant: OpeningVariant): string {
  const p = OPENING_CATALOG[variant]
  if (!p) return variant
  if (p.builtIn) return t(`op.${variant}` as Parameters<typeof t>[0])
  return `${t(`grp.${p.group}`)} ${Math.round(p.widthM * 100)}×${Math.round(p.heightM * 100)} · ${p.code}`
}
