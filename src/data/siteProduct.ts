import { clampExtension, createDefaultExtension } from '@/domain/cabin/operations'
import { wallSegments } from '@/domain/footprint/segments'
import { wallLength } from '@/domain/geometry/walls'
import { shelterPitchMin } from '@/domain/geometry/shelter'
import { createDefaultConfig } from '@/data/defaults'
import { DIMENSION_LIMITS, openingLimits, OPENING_RULES, ROOF_LIMITS } from '@/data/limits'
import { isKnownVariant, presetOf } from '@/data/openingCatalog'
import { validateConfiguration } from '@/domain/validation/validate'
import type { CabinConfiguration, Opening, WallId, WallThicknessMm } from '@/domain/cabin/types'
import specs from './siteSpecs.generated.json'
import looks from './siteLook.generated.json'

/** One product's spec table as printed on casacasette.it (see scripts/import-site-specs.py). */
export interface SiteSpec {
  external?: string
  minHeight?: string
  maxHeight?: string
  walls?: string
  doors?: string
  windows?: string
  overhang?: string
  roof?: string
  floor?: string
  internal?: string
  roofArea?: string
  area?: string
  images: string[]
  /** Every label/value row of the characteristics table, in page order (Italian, as published). */
  table: string[][]
  /** Technical-sheet PDFs hosted by CasaCasette (copyrighted: linked, never copied). */
  sheets: string[]
}

export const SITE_SPECS_READ_AT: string = specs.readAt
const PRODUCTS = specs.products as Record<string, SiteSpec>
export const siteSpec = (id: string): SiteSpec | undefined => PRODUCTS[id]

const num = (v: string) => Number(v.replace(',', '.'))
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const round = (v: number) => Math.round(v * 100) / 100

/** "400x340 cm" or "1020 x 700 cm (…) + veranda di 150 cm" → metres, front width first. */
export function parseFootprint(text = ''): { widthM: number; depthM: number } | null {
  const m = /(\d+(?:[.,]\d+)?)\s*(?:cm)?\s*x\s*(\d+(?:[.,]\d+)?)/i.exec(text)
  return m ? { widthM: num(m[1]!) / 100, depthM: num(m[2]!) / 100 } : null
}

const parseCm = (text = '') => {
  const m = /(\d+(?:[.,]\d+)?)\s*cm/i.exec(text)
  return m ? num(m[1]!) / 100 : null
}

export function parseOverhang(text = ''): { frontM: number | null; sideM: number | null } {
  const front = /(\d+)\s*cm\s*frontal/i.exec(text)
  const side = /(\d+)\s*cm\s*(?:ai\s*)?lat/i.exec(text)
  return { frontM: front ? num(front[1]!) / 100 : null, sideM: side ? num(side[1]!) / 100 : null }
}

export interface ListedOpening { count: number; heightM: number; widthM: number; description: string }

/** "N.1 Porta doppia h177x131 cm + N.2 …" → height × width per entry. Internal doors are skipped. */
export function parseOpenings(text = ''): ListedOpening[] {
  // Where a page lists alternative versions, only the first one is used.
  const first = text.split('---')[0]!
  return first.split('+').flatMap((part) => {
    if (/intern[ae]\b/i.test(part) && !/ingresso/i.test(part)) return []
    const size = /h?\.?\s*(\d{2,3})\s*(?:cm)?\s*x\s*(\d{2,3})/i.exec(part)
    if (!size) return []
    const count = /N\.\s*(\d+)/i.exec(part)
    return [{ count: count ? Number(count[1]) : 1, heightM: Number(size[1]) / 100, widthM: Number(size[2]) / 100, description: part }]
  })
}

function wallThickness(text = ''): WallThicknessMm {
  const mm = Number(/spessore\s*(\d+)\s*mm/i.exec(text)?.[1] ?? 28)
  return ([28, 35, 45, 58] as const).reduce((best, v) => (Math.abs(v - mm) < Math.abs(best - mm) ? v : best))
}

function doorVariant(entry: ListedOpening): string {
  if (/portone|carrabile|garage/i.test(entry.description) || entry.widthM >= 2.2) return 'door-garage-wood'
  if (entry.widthM >= 1.1) return /vetr/i.test(entry.description) ? 'door-double-glazed' : 'door-double'
  return /cieca/i.test(entry.description) ? 'door-single' : 'door-panelled'
}

const CORNER_PRODUCTS: Record<string, Partial<CabinConfiguration['finishes']>> = {
  'casetta-venezia-3x3': { woodTone: 'red', frame: 'white' },
  'casetta-padova-2-4x2-4': {},
}

/** What the product photos show, reviewed per product (scripts cannot read this from the spec table). */
interface SiteLook {
  confidence: string
  look: { roofType: string; highSide?: string; covering: string; woodTone: string; frame: string; openFront: boolean; porchDepthM?: number }
  openings: { kind: string; wall: string; variant: string; widthM: number; heightM: number; position: string; offsetM?: number }[]
}
const LOOKS = looks as unknown as Record<string, SiteLook>
// Estimated from the catalogue photo, measured from the start of the front wall in metres.
const PESCARA_FRONT_OFFSETS = [0.45, 2.57, 3.79, 5.01]

/** Puts the openings seen in the photos on their walls; anything that breaks a placement rule is left out. */
function layoutObserved(config: CabinConfiguration, seen: SiteLook['openings']): Opening[] {
  const placed: Opening[] = []
  for (const item of seen) {
    const wall = item.wall as WallId
    const variant = item.variant === 'door-double' ? 'door-double-glazed' : item.variant
    if (!isKnownVariant(variant) || (wall === 'corner') !== (config.footprint?.shape === 'corner' && item.wall === 'corner')) continue
    if (config.openFront && wall === 'front') continue
    const preset = presetOf(variant)
    const { kind } = preset
    const run = config.footprint ? wallSegments(config).find((r) => r.wall === wall) : undefined
    const start = run?.uOffset ?? 0
    const end = start + (run?.length ?? wallLength(config, wall))
    const margin = OPENING_RULES.cornerMarginM
    const limits = openingLimits({ kind, variant })
    const widthM = round(clamp(Math.min(item.widthM, Math.floor((end - start - 2 * margin) * 100) / 100), limits.widthM.min, limits.widthM.max))
    const heightM = round(clamp(Math.min(item.heightM, config.dimensions.wallHeightM - OPENING_RULES.headerMarginM), limits.heightM.min, limits.heightM.max))
    const sillHeightM = kind === 'door' || variant === 'window-sidelight' ? preset.sillHeightM
      : round(clamp(config.dimensions.wallHeightM - heightM - 0.2, limits.sillHeightM.min, 0.9))
    const spots = { start: start + margin, centre: (start + end - widthM) / 2, end: end - margin - widthM }
    const preferred = item.offsetM ?? spots[item.position as keyof typeof spots] ?? spots.centre
    for (const offset of [preferred, spots.centre, spots.start, spots.end]) {
      const opening: Opening = { id: `site-op-${placed.length}`, kind, variant, wall, widthM, heightM, offsetM: round(offset), sillHeightM }
      if (validateConfiguration({ ...config, openings: [...placed, opening] }).openingIssues[opening.id]) continue
      placed.push(opening)
      break
    }
  }
  return placed
}

/** Roof, colours, open front and porch as photographed. Unsupported shapes keep the published-figure defaults. */
function applyLook(config: CabinConfiguration, { look }: SiteLook, ridge: number, eave: number): CabinConfiguration {
  const corner = config.footprint?.shape === 'corner'
  const finishes = { ...config.finishes, woodTone: look.woodTone as CabinConfiguration['finishes']['woodTone'], frame: look.frame as CabinConfiguration['finishes']['frame'] }
  let roof = { ...config.roof, covering: look.covering as CabinConfiguration['roof']['covering'] }
  if (!corner && (look.roofType === 'mono' || look.roofType === 'flat')) {
    const highSide = (['front', 'back', 'left', 'right'] as const).find((side) => side === look.highSide) ?? 'front'
    const run = highSide === 'left' || highSide === 'right' ? config.dimensions.widthM : config.dimensions.depthM
    // A flat roof is drawn at the smallest pitch the model supports.
    const slope = look.roofType === 'flat' ? ROOF_LIMITS.pitchDeg.min
      : clamp(Math.atan2(Math.max(0, ridge - eave), run) * 180 / Math.PI, ROOF_LIMITS.pitchDeg.min, ROOF_LIMITS.pitchDeg.max)
    roof = { ...roof, type: 'mono', highSide, pitchDeg: slope }
  }
  return { ...config, roof, finishes, openFront: !corner && look.openFront ? true : undefined }
}

function withPorch(config: CabinConfiguration, depthM = 0): CabinConfiguration {
  if (depthM <= 0 || config.footprint) return config
  const base = createDefaultExtension(config, 'veranda', 'front')
  const extension = clampExtension(config, { ...base, offsetM: 0, widthM: config.dimensions.widthM, depthM, covered: true, roofCovering: config.roof.covering })
  const next = { ...config, extension }
  return validateConfiguration(next).issues.some((i) => i.severity === 'error' && i.code.startsWith('extension')) ? config : next
}

/** Places listed openings on the walls, keeping the corner and gap rules; what does not fit is left out. */
function layout(config: CabinConfiguration, entries: { kind: 'door' | 'window'; entry: ListedOpening }[]): Opening[] {
  const placed: Opening[] = []
  const margin = OPENING_RULES.cornerMarginM
  let n = 0
  for (const { kind, entry } of entries) {
    for (let copy = 0; copy < entry.count; copy++) {
      const variant = kind === 'door' ? doorVariant(entry) : entry.widthM <= 0.9 ? 'window-grid' : 'window-standard'
      const limits = openingLimits({ kind, variant })
      const face = kind === 'door' && config.footprint?.shape === 'corner' ? Math.floor((wallLength(config, 'corner') - 2 * margin) * 100) / 100 : Infinity
      const widthM = round(clamp(Math.min(entry.widthM, face), limits.widthM.min, limits.widthM.max))
      const heightM = round(clamp(Math.min(entry.heightM, config.dimensions.wallHeightM - OPENING_RULES.headerMarginM), limits.heightM.min, limits.heightM.max))
      const sillHeightM = kind === 'door' ? 0 : round(clamp(config.dimensions.wallHeightM - heightM - 0.2, limits.sillHeightM.min, 0.9))
      const walls: WallId[] = kind === 'door' ? ['front', 'right', 'left', 'back'] : ['left', 'right', 'front', 'back']
      // Spread windows over the walls instead of filling one first.
      // A corner cabin has its door on the angled face and one window either side of it.
      if (config.footprint?.shape === 'corner') walls.splice(0, walls.length, ...(kind === 'door' ? (['corner'] as const) : (['front', 'right', 'left', 'back'] as const)))
      const order = kind === 'door' || config.footprint?.shape === 'corner' ? (config.footprint?.shape === 'corner' && kind === 'window' ? [walls[copy % walls.length]!, ...walls] : walls) : [...walls.slice(n % 3), ...walls.slice(0, n % 3)]
      n++
      for (const wall of order) {
        const run = config.footprint ? wallSegments(config).find((r) => r.wall === wall) : undefined
        const start = run?.uOffset ?? 0
        const length = start + (run?.length ?? (wall === 'front' || wall === 'back' ? config.dimensions.widthM : config.dimensions.depthM))
        const taken = placed.filter((o) => o.wall === wall)
        const free = (offset: number) => offset >= start + margin - 1e-6 && offset + widthM <= length - margin + 1e-6
          && taken.every((o) => offset + widthM + OPENING_RULES.minGapM <= o.offsetM || offset >= o.offsetM + o.widthM + OPENING_RULES.minGapM)
        const candidates = [round((start + length - widthM) / 2), round(start + margin), round(length - margin - widthM), ...taken.map((o) => round(o.offsetM + o.widthM + OPENING_RULES.minGapM))]
        const offsetM = candidates.find(free)
        if (offsetM === undefined) continue
        const opening: Opening = { id: `site-op-${placed.length}`, kind: presetOf(variant).kind, variant, wall, widthM, heightM, offsetM, sillHeightM }
        const report = validateConfiguration({ ...config, openings: [...placed, opening] })
        if (report.openingIssues[opening.id]) continue
        placed.push(opening)
        break
      }
    }
  }
  return placed
}

/**
 * Builds an editable cabin from a product's published figures. Sizes outside the editor limits are
 * capped; opening positions and anything the page does not state are this prototype's own choices.
 * Returns null for pages without usable footprint dimensions.
 */
export function configFromSite(id: string, name: string): CabinConfiguration | null {
  const spec = siteSpec(id)
  const footprint = parseFootprint(spec?.external)
  if (!spec || !footprint) return null
  const base = createDefaultConfig()
  const widthM = round(clamp(footprint.widthM, DIMENSION_LIMITS.widthM.min, DIMENSION_LIMITS.widthM.max))
  const depthM = round(clamp(footprint.depthM, DIMENSION_LIMITS.depthM.min, DIMENSION_LIMITS.depthM.max))
  const eave = round(clamp(parseCm(spec.minHeight) ?? 2.1, DIMENSION_LIMITS.wallHeightM.min, DIMENSION_LIMITS.wallHeightM.max))
  const ridge = parseCm(spec.maxHeight) ?? eave + 0.3
  const pitchDeg = clamp(Math.atan2(Math.max(0, ridge - eave), widthM / 2) * 180 / Math.PI, ROOF_LIMITS.pitchDeg.min, ROOF_LIMITS.pitchDeg.max)
  const overhang = parseOverhang(spec.overhang)
  const overhangM = round(clamp(overhang.sideM ?? 0.2, ROOF_LIMITS.overhangM.min, ROOF_LIMITS.overhangM.max))
  const listedRoofBoardMm = Number(/spessore\s*(\d+)\s*mm/i.exec(spec.roof ?? '')?.[1])
  const boardThicknessM = listedRoofBoardMm >= 10 && listedRoofBoardMm <= 100 ? listedRoofBoardMm / 1000 : undefined
  let config: CabinConfiguration = {
    ...base,
    id,
    name: name.slice(0, 60),
    dimensions: { widthM, depthM, wallHeightM: eave },
    wallThicknessMm: wallThickness(spec.walls),
    cornerJoint: 'protruding',
    roof: { ...base.roof, type: 'gable', pitchDeg, overhangM, covering: 'timber', ...boardThicknessM && { boardThicknessM },
      frontOverhangM: round(clamp(overhang.frontM ?? overhangM, 0, ROOF_LIMITS.frontOverhang.maxM)) },
    openings: [],
  }
  const post = id.startsWith('tettoia-carport-') ? /pali di sostegno da (\d+) mm/i.exec(spec.walls ?? '') : null
  if (post) {
    const slope = clamp(Math.atan2(Math.max(0, ridge - eave), depthM) * 180 / Math.PI, 1, ROOF_LIMITS.pitchDeg.max)
    return {
      ...config,
      cornerJoint: 'flush',
      carport: { postSizeM: Number(post[1]) / 1000 },
      roof: { ...config.roof, type: 'mono', highSide: 'front', pitchDeg: slope, overhangM: 0.06, frontOverhangM: undefined, boardThicknessM: 0.02 },
    }
  }
  // Corner cabins: five sides under a pyramid roof. Walls and trim colours follow the product photos.
  const cornerShape = CORNER_PRODUCTS[id]
  if (cornerShape) {
    const side = Math.min(widthM, depthM)
    // The Venezia plan shows 1.90 m straight runs along both sides of the 3.00 m outline.
    const cut = id === 'casetta-venezia-3x3' ? 1.1 : round(Math.min(1.3, side - 1.2))
    config.footprint = { shape: 'corner', at: 'se', notchXM: cut, notchZM: cut }
    config.cornerJoint = 'flush'
    config.roof = { ...config.roof, covering: 'shingles-red', frontOverhangM: undefined,
      pitchDeg: clamp(Math.atan2(Math.max(0, ridge - eave), side / 2) * 180 / Math.PI, ROOF_LIMITS.pitchDeg.min, ROOF_LIMITS.pitchDeg.max) }
    config.finishes = { ...config.finishes, ...cornerShape }
  }
  const photo = LOOKS[id]
  let observed = photo
  if (photo && id === 'casetta-pescara-6x4') {
    observed = { ...photo, openings: photo.openings.map((opening, index) => ({ ...opening, offsetM: PESCARA_FRONT_OFFSETS[index] })) }
  }
  if (photo && id === 'casetta-bologna-3x3') observed = { ...photo, look: { ...photo.look, woodTone: 'whitewash' } }
  if (photo && id === 'casetta-piacenza-3x2-5-portic-2-5') {
    observed = { ...photo, openings: photo.openings.map((opening) => opening.kind === 'door'
      ? { ...opening, variant: 'door-double-clear' } : opening) }
  }
  // This page lists "7100 cm" overall; its own text and photo give a 3 × 3.7 m room beside a 4 m open porch.
  const porchRoom = id === 'casetta-3x3-70-portico-4'
  if (photo && porchRoom) {
    const [door, front, side] = photo.openings
    // Door and window face into the porch (the left wall); the second window is on the front.
    observed = { ...photo, look: { ...photo.look, porchDepthM: 0, highSide: 'front' }, openings: [
      { ...door!, wall: 'left', position: 'start' }, { ...front!, wall: 'left', position: 'end' }, { ...side!, wall: 'front', position: 'centre' }] }
    config.dimensions = { ...config.dimensions, widthM: 3, depthM: 3.7 }
    config.leftPorchM = 4
  }
  if (observed) config = applyLook(config, observed, ridge, eave)
  if (porchRoom) {
    config.roof.pitchDeg = clamp(Math.atan2(ridge - eave, config.dimensions.depthM) * 180 / Math.PI,
      shelterPitchMin(config, ROOF_LIMITS.pitchDeg.min), ROOF_LIMITS.pitchDeg.max)
  }
  if (id === 'casetta-piacenza-3x2-5-portic-2-5') {
    // The catalogue lists the cabin dimensions separately from its open side porch.
    config.leftPorchM = 2.5
    config.roof.pitchDeg = clamp(Math.atan2(ridge - eave, depthM) * 180 / Math.PI,
      shelterPitchMin(config, ROOF_LIMITS.pitchDeg.min), ROOF_LIMITS.pitchDeg.max)
  }
  if (id === 'preingresso-roulotte-470x320') {
    // The plan sheet shows the 4.70 m dimension along both modules.
    config = {
      ...config, dimensions: { widthM: depthM, depthM: widthM, wallHeightM: eave },
      caravanBay: { widthM: 2.5 },
      roof: { ...config.roof, type: 'mono', highSide: 'right', pitchDeg: Math.atan2(ridge - eave, depthM) * 180 / Math.PI,
        overhangM: 0.12, frontOverhangM: undefined, boardThicknessM: 0.02 },
    }
  }
  if (id === 'box-cavalli-7x3') {
    config = { ...config, bareFloor: true,
      partitions: [{ id: 'stall-divider', axis: 'x', positionM: 0, thicknessM: 0.045 }] }
  }

  // Woodsheds: open front under a single slope that falls from the front to the back.
  if (id.startsWith('legnaia')) {
    const slope = clamp(Math.atan2(Math.max(0, ridge - eave), depthM) * 180 / Math.PI, ROOF_LIMITS.pitchDeg.min, ROOF_LIMITS.pitchDeg.max)
    return { ...config, openFront: true, roof: { ...config.roof, type: 'mono', highSide: 'front', pitchDeg: slope, frontOverhangM: undefined } }
  }
  // A low-confidence reading only fills in where the page lists nothing usable.
  const seen = observed && observed.confidence !== 'low' ? layoutObserved(config, observed.openings) : []
  config.openings = seen.length ? seen : layout(config, [
    ...parseOpenings(spec.doors).map((entry) => ({ kind: 'door' as const, entry })),
    ...parseOpenings(spec.windows).map((entry) => ({ kind: 'window' as const, entry })),
  ])
  if (id === 'box-cavalli-7x3') {
    config.openings = config.openings.map((opening) => opening.kind === 'door' ? { ...opening, variant: 'door-stable' } : opening)
  }
  return withPorch(config, observed?.look.porchDepthM)
}
