import { createDefaultConfig } from '@/data/defaults'
import { DIMENSION_LIMITS, OPENING_LIMITS, OPENING_RULES, ROOF_LIMITS } from '@/data/limits'
import { presetOf } from '@/data/openingCatalog'
import { validateConfiguration } from '@/domain/validation/validate'
import type { CabinConfiguration, Opening, WallId, WallThicknessMm } from '@/domain/cabin/types'
import specs from './siteSpecs.generated.json'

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
  if (entry.widthM >= 1.1) return 'door-double'
  return /cieca/i.test(entry.description) ? 'door-single' : 'door-panelled'
}

/** Places listed openings on the walls, keeping the corner and gap rules; what does not fit is left out. */
function layout(config: CabinConfiguration, entries: { kind: 'door' | 'window'; entry: ListedOpening }[]): Opening[] {
  const placed: Opening[] = []
  const margin = OPENING_RULES.cornerMarginM
  let n = 0
  for (const { kind, entry } of entries) {
    for (let copy = 0; copy < entry.count; copy++) {
      const limits = OPENING_LIMITS[kind]
      const variant = kind === 'door' ? doorVariant(entry) : entry.widthM <= 0.9 ? 'window-grid' : 'window-standard'
      const widthM = round(clamp(entry.widthM, limits.widthM.min, limits.widthM.max))
      const heightM = round(clamp(Math.min(entry.heightM, config.dimensions.wallHeightM - OPENING_RULES.headerMarginM), limits.heightM.min, limits.heightM.max))
      const sillHeightM = kind === 'door' ? 0 : round(clamp(config.dimensions.wallHeightM - heightM - 0.2, limits.sillHeightM.min, 0.9))
      const walls: WallId[] = kind === 'door' ? ['front', 'right', 'left', 'back'] : ['left', 'right', 'front', 'back']
      // Spread windows over the walls instead of filling one first.
      const order = kind === 'door' ? walls : [...walls.slice(n % 3), ...walls.slice(0, n % 3)]
      n++
      for (const wall of order) {
        const length = wall === 'front' || wall === 'back' ? config.dimensions.widthM : config.dimensions.depthM
        const taken = placed.filter((o) => o.wall === wall)
        const free = (offset: number) => offset >= margin - 1e-6 && offset + widthM <= length - margin + 1e-6
          && taken.every((o) => offset + widthM + OPENING_RULES.minGapM <= o.offsetM || offset >= o.offsetM + o.widthM + OPENING_RULES.minGapM)
        const candidates = [round((length - widthM) / 2), margin, round(length - margin - widthM), ...taken.map((o) => round(o.offsetM + o.widthM + OPENING_RULES.minGapM))]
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
 * Returns null for pages the cabin model cannot represent (open structures on posts, missing sizes).
 */
export function configFromSite(id: string, name: string): CabinConfiguration | null {
  const spec = siteSpec(id)
  const footprint = parseFootprint(spec?.external)
  if (!spec || !footprint || /pali di sostegno/i.test(spec.walls ?? '')) return null
  const base = createDefaultConfig()
  const widthM = round(clamp(footprint.widthM, DIMENSION_LIMITS.widthM.min, DIMENSION_LIMITS.widthM.max))
  const depthM = round(clamp(footprint.depthM, DIMENSION_LIMITS.depthM.min, DIMENSION_LIMITS.depthM.max))
  const eave = round(clamp(parseCm(spec.minHeight) ?? 2.1, DIMENSION_LIMITS.wallHeightM.min, DIMENSION_LIMITS.wallHeightM.max))
  const ridge = parseCm(spec.maxHeight) ?? eave + 0.3
  const pitchDeg = clamp(Math.atan2(Math.max(0, ridge - eave), widthM / 2) * 180 / Math.PI, ROOF_LIMITS.pitchDeg.min, ROOF_LIMITS.pitchDeg.max)
  const overhang = parseOverhang(spec.overhang)
  const overhangM = round(clamp(overhang.sideM ?? 0.2, ROOF_LIMITS.overhangM.min, ROOF_LIMITS.overhangM.max))
  const config: CabinConfiguration = {
    ...base,
    id,
    name: name.slice(0, 60),
    dimensions: { widthM, depthM, wallHeightM: eave },
    wallThicknessMm: wallThickness(spec.walls),
    cornerJoint: 'protruding',
    roof: { ...base.roof, type: 'gable', pitchDeg, overhangM, covering: 'timber',
      frontOverhangM: round(clamp(overhang.frontM ?? overhangM, 0, ROOF_LIMITS.frontOverhang.maxM)) },
    openings: [],
  }
  config.openings = layout(config, [
    ...parseOpenings(spec.doors).map((entry) => ({ kind: 'door' as const, entry })),
    ...parseOpenings(spec.windows).map((entry) => ({ kind: 'window' as const, entry })),
  ])
  return config
}
