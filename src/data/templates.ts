import { BAMBINI_PRODUCT_ID, createBambiniConfig } from '@/data/bambini'
import { CREMONA_PRODUCT_ID, createCremonaConfig } from '@/data/cremona'
import { NOVARA_PRODUCT_ID, createNovaraConfig } from '@/data/novara'
import { configFromSite } from '@/data/siteProduct'
import { createDefaultConfig } from '@/data/defaults'
import { presetOf } from '@/data/openingCatalog'
import { clampExtension, createDefaultExtension } from '@/domain/cabin/operations'
import type { CabinConfiguration, ExtensionType, Opening, RoofConfig, WallId } from '@/domain/cabin/types'
import { newId } from '@/lib/id'
import siteCatalog from './officialCatalog.json'

export type TemplateId = 'compact' | 'office' | 'studio' | 'garden-room' | 'terrace' | 'veranda'

export interface ProductTemplate {
  id: TemplateId
  nameKey: `tpl.${TemplateId}.name`
  descriptionKey: `tpl.${TemplateId}.body`
  image: string
  sourceUrl: string
  category: 'garden' | 'veranda'
}

export interface OfficialProduct {
  id: string
  name: string
  description?: string
  widthM: number | null
  depthM: number | null
  wallThicknessMm: CabinConfiguration['wallThicknessMm'] | null
  wallThicknessSourceMm?: number | null
  image: string
  sourceUrl: string
  category: 'garden' | 'veranda' | 'cabin' | 'garage' | 'carport' | 'kiosk' | 'woodshed' | 'accessory'
  templateId?: TemplateId
}

export const SITE_CATALOG = siteCatalog as OfficialProduct[]

interface OpeningSpec {
  variant: string
  wall: WallId
  offsetM: number
  widthM?: number
  heightM?: number
  sillHeightM?: number
}

interface TemplateSpec {
  id: TemplateId
  name: string
  widthM: number
  depthM: number
  wallHeightM: number
  wallThicknessMm: CabinConfiguration['wallThicknessMm']
  roof: Partial<RoofConfig>
  openings: OpeningSpec[]
  extension?: { type: ExtensionType; wall: WallId; offsetM: number; widthM: number; depthM: number; covered: boolean }
  finishes?: Partial<CabinConfiguration['finishes']>
}

const SPECS: TemplateSpec[] = [
  {
    id: 'compact',
    name: 'Casetta Bologna 3×3',
    widthM: 3,
    depthM: 3,
    wallHeightM: 2.2,
    wallThicknessMm: 28,
    roof: { type: 'gable', pitchDeg: 20, overhangM: 0.3, covering: 'timber' },
    openings: [
      { variant: 'door-double', wall: 'front', offsetM: 0.4, widthM: 1.22, heightM: 1.8 },
      { variant: 'window-standard', wall: 'right', offsetM: 0.8, widthM: 0.78, heightM: 1.25, sillHeightM: 0.8 },
    ],
  },
  {
    id: 'office',
    name: 'Casetta Milano 3×3',
    widthM: 3,
    depthM: 3,
    wallHeightM: 2.4,
    wallThicknessMm: 35,
    roof: { type: 'gable', pitchDeg: 22, overhangM: 0.35, covering: 'timber' },
    openings: [
      { variant: 'window-large', wall: 'front', offsetM: 0.5 },
      { variant: 'window-standard', wall: 'back', offsetM: 1.3 },
      { variant: 'door-single', wall: 'right', offsetM: 1 },
    ],
    finishes: { floorThicknessMm: 28, glazing: 'double' },
  },
  {
    id: 'studio',
    name: 'Casetta Siracusa 5×4',
    widthM: 5,
    depthM: 4,
    wallHeightM: 2.5,
    wallThicknessMm: 45,
    roof: { type: 'gable', pitchDeg: 24, overhangM: 0.4, covering: 'shingles-red' },
    openings: [
      { variant: 'door-glazed', wall: 'front', offsetM: 1.5 },
      { variant: 'window-large', wall: 'left', offsetM: 0.7 },
      { variant: 'window-large', wall: 'right', offsetM: 0.7 },
    ],
    finishes: { floorThicknessMm: 28, glazing: 'premium' },
  },
  {
    id: 'garden-room',
    name: 'Casetta Siena 10×7 (configuratore)',
    widthM: 10,
    depthM: 7,
    wallHeightM: 2.6,
    wallThicknessMm: 58,
    roof: { type: 'gable', pitchDeg: 26, overhangM: 0.5, covering: 'shingles-green' },
    openings: [
      { variant: 'door-double', wall: 'front', offsetM: 1.2 },
      { variant: 'window-large', wall: 'front', offsetM: 3.4 },
      { variant: 'window-standard', wall: 'right', offsetM: 1.5 },
    ],
    finishes: { floorThicknessMm: 28, glazing: 'premium', woodTone: 'honey' },
  },
  {
    id: 'terrace',
    name: 'Casetta Piacenza 3×2,5 + portico',
    widthM: 3,
    depthM: 2.5,
    wallHeightM: 2.4,
    wallThicknessMm: 28,
    roof: { type: 'gable', pitchDeg: 22, overhangM: 0.4, covering: 'timber' },
    openings: [
      { variant: 'door-single', wall: 'right', offsetM: 0.8 },
      { variant: 'window-standard', wall: 'left', offsetM: 0.8 },
      { variant: 'window-large', wall: 'back', offsetM: 0.8 },
    ],
    extension: { type: 'veranda', wall: 'front', offsetM: 0.25, widthM: 2.5, depthM: 2.5, covered: true },
  },
  {
    id: 'veranda',
    name: 'Casetta Roma 4×3 con veranda',
    widthM: 4,
    depthM: 3,
    wallHeightM: 2.4,
    wallThicknessMm: 35,
    roof: { type: 'gable', pitchDeg: 22, overhangM: 0.4, covering: 'shingles-red' },
    openings: [
      { variant: 'door-single', wall: 'right', offsetM: 1.5 },
      { variant: 'window-standard', wall: 'left', offsetM: 1.2 },
      { variant: 'window-large', wall: 'back', offsetM: 1.8 },
    ],
    extension: { type: 'veranda', wall: 'front', offsetM: 0.15, widthM: 3.7, depthM: 2, covered: true },
    finishes: { woodTone: 'honey', glazing: 'double' },
  },
]

// Product photos and reference pages are hosted by CasaCasette. Model data below is an
// editable approximation: where a published SKU is outside this prototype's limits,
// the closest supported dimensions are used and the product page remains linked.
const PRODUCT_MEDIA: Record<TemplateId, Pick<ProductTemplate, 'image' | 'sourceUrl' | 'category'>> = {
  compact: { image: 'https://www.casacasette.it/storage/products/casetta-bologna-3x3.jpg', sourceUrl: 'https://www.casacasette.it/casetta-bologna-3x3/', category: 'garden' },
  office: { image: 'https://www.casacasette.it/storage/products/Casetta-in-legno-Milano-3x3.jpg', sourceUrl: 'https://www.casacasette.it/casetta-milano-3x3/', category: 'garden' },
  studio: { image: 'https://www.casacasette.it/storage/products/Casetta-Siracusa-5x4-20mq.jpg', sourceUrl: 'https://www.casacasette.it/casetta-siracusa-5x4/', category: 'garden' },
  'garden-room': { image: 'https://www.casacasette.it/storage/products/Casetta-in-legno-Siena-12x7-58mm.jpg', sourceUrl: 'https://www.casacasette.it/casetta-siena-12x7/', category: 'garden' },
  terrace: { image: 'https://www.casacasette.it/storage/products/Casetta-Piacenza-3x25-+-portic.-25-colore-tortora-impregnante.jpg', sourceUrl: 'https://www.casacasette.it/casetta-piacenza-3x2-5-portic-2-5/', category: 'veranda' },
  veranda: { image: 'https://www.casacasette.it/storage/products/Casetta-Roma-4x3-tortora-veranda.jpg', sourceUrl: 'https://www.casacasette.it/casetta-roma-4x3/', category: 'veranda' },
}

export const TEMPLATES: ProductTemplate[] = SPECS.map((s) => ({
  id: s.id,
  nameKey: `tpl.${s.id}.name`,
  descriptionKey: `tpl.${s.id}.body`,
  ...PRODUCT_MEDIA[s.id],
}))

/** Featured ready-made cabin products from CasaCasette's public wooden-cabin catalog.
 * Sizes above the editor limit are capped in the loaded project and called out in the card. */
export const OFFICIAL_PRODUCTS: OfficialProduct[] = [
  ['piacenza','Casetta Piacenza 3×2,5 + portico 2,5',3,2.5,28,'https://www.casacasette.it/storage/products/Casetta-Piacenza-3x25-+-portic.-25-colore-tortora-impregnante.jpg','casetta-piacenza-3x2-5-portic-2-5','veranda','terrace'],
  ['bologna','Casetta Bologna 3×3',3,3,28,'https://www.casacasette.it/storage/products/casetta-bologna-3x3.jpg','casetta-bologna-3x3','garden','compact'],
  ['venezia','Casetta Venezia 3×3',3,3,28,'https://www.casacasette.it/storage/products/Casetta-in-legno-Venezia-3x3.jpg','casetta-venezia-3x3','garden','compact'],
  ['friuli','Casetta Friuli 2×1,5',2,2,28,'https://www.casacasette.it/storage/products/Casetta-Friuli-2x15-28mm.jpg','casetta-friuli-2x1-5','garden','compact'],
  ['cremona','Casetta Cremona 1,5×2',1.5,2,28,'https://www.casacasette.it/storage/products/Casetta-Cremona-15x2-tortora-bianca.jpg','casetta-cremona-1-5x2','garden','compact'],
  ['mantova','Casetta Mantova 3×2',3,2,28,'https://www.casacasette.it/storage/products/Casetta-Mantova-3x2-miele-impregnante.jpg','casetta-mantova-3x2','garden','compact'],
  ['milano','Casetta Milano 3×3',3,3,35,'https://www.casacasette.it/storage/products/Casetta-in-legno-Milano-3x3.jpg','casetta-milano-3x3','garden','office'],
  ['latina','Casetta Latina 3×4',3,4,35,'https://www.casacasette.it/storage/products/Casetta-in-legno-Latina-3x4.jpg','casetta-latina-3x4','garden','office'],
  ['roma','Casetta Roma 4×3',4,3,35,'https://www.casacasette.it/storage/products/Casetta-Roma-4x3-tortora-veranda.jpg','casetta-roma-4x3','veranda','veranda'],
  ['rimini','Casetta Rimini 4×3',4,3,45,'https://www.casacasette.it/storage/products/Casetta-Rimini-4x3-45mm.jpg','casetta-rimini-4x3','garden','studio'],
  ['trieste','Casetta Trieste 4×4',4,4,35,'https://www.casacasette.it/storage/products/Casetta-in-legno-Trieste-4x4-35mm.jpg','casetta-trieste-4x4','garden','studio'],
  ['pistoia','Casetta Pistoia 5×4',5,4,45,'https://www.casacasette.it/storage/products/Casetta-in-legno-Pistoia-5x4.jpg','casetta-pistoia-5x4','garden','studio'],
  ['siracusa','Casetta Siracusa 5×4',5,4,45,'https://www.casacasette.it/storage/products/Casetta-Siracusa-5x4-20mq.jpg','casetta-siracusa-5x4','garden','studio'],
  ['lucca','Casetta Lucca 6×4',6,4,58,'https://www.casacasette.it/storage/products/Casetta-in-legno-Lucca-6x4.jpg','casetta-lucca-6x4','garden','garden-room'],
  ['bolzano','Casetta Bolzano 6×6',6,6,58,'https://www.casacasette.it/storage/products/Casetta-in-legno-Bolzano-6x6.jpg','casetta-bolzano-6x6','garden','garden-room'],
  ['siena','Casetta Siena 12×7',10,7,58,'https://www.casacasette.it/storage/products/Casetta-in-legno-Siena-12x7-58mm.jpg','casetta-siena-12x7','garden','garden-room'],
].map(([id,name,widthM,depthM,wallThicknessMm,image,slug,category,templateId]) => ({
  id: id as string, name: name as string, description: 'Official CasaCasette listing. Openings and construction details are an editable prototype approximation.',
  widthM: widthM as number, depthM: depthM as number, wallThicknessMm: wallThicknessMm as CabinConfiguration['wallThicknessMm'],
  image: image as string, sourceUrl: `https://www.casacasette.it/${slug}/`, category: category as OfficialProduct['category'], templateId: templateId as TemplateId,
}))

export function instantiateOfficialProduct(id: string): CabinConfiguration {
  return { ...buildOfficialProduct(id), productId: id }
}

function buildOfficialProduct(id: string): CabinConfiguration {
  const product = SITE_CATALOG.find((item) => item.id === id)
  if (!product) throw new Error(`Unknown official product: ${id}`)
  if (id === CREMONA_PRODUCT_ID) return { ...createCremonaConfig(), id: newId('prj') }
  if (id === BAMBINI_PRODUCT_ID) return { ...createBambiniConfig(), id: newId('prj') }
  if (id === NOVARA_PRODUCT_ID) return { ...createNovaraConfig(), id: newId('prj') }
  // Everything else is built from the figures on its product page.
  const published = configFromSite(id, product.name)
  if (published) return { ...published, id: newId('prj') }
  const featured = OFFICIAL_PRODUCTS.find((item) => item.sourceUrl === product.sourceUrl)
  const match = featured ?? OFFICIAL_PRODUCTS.reduce((best, item) => {
    const w = product.widthM ?? 4, d = product.depthM ?? 3
    const score = ((item.widthM ?? 4) - w) ** 2 + ((item.depthM ?? 3) - d) ** 2 + (item.wallThicknessMm === product.wallThicknessMm ? 0 : 0.2)
    const bestScore = ((best.widthM ?? 4) - w) ** 2 + ((best.depthM ?? 3) - d) ** 2 + (best.wallThicknessMm === product.wallThicknessMm ? 0 : 0.2)
    return score < bestScore ? item : best
  })
  const cfg = instantiateTemplate(match.templateId ?? 'compact')
  cfg.name = product.name
  const widthM = Math.max(2, Math.min(10, product.widthM ?? cfg.dimensions.widthM))
  const depthM = Math.max(2, Math.min(10, product.depthM ?? cfg.dimensions.depthM))
  cfg.dimensions = { ...cfg.dimensions, widthM, depthM }
  cfg.wallThicknessMm = product.wallThicknessMm ?? cfg.wallThicknessMm
  if (cfg.extension) cfg.extension = clampExtension(cfg, cfg.extension)
  if (product.category === 'garage') cfg.openings = [{ ...cfg.openings[0]!, id: newId('op'), variant: 'door-garage', kind: 'door', wall: 'front', widthM: 2.37, heightM: 2.09, offsetM: Math.max(0.25, (widthM - 2.37) / 2), sillHeightM: 0 }]
  if (product.category === 'accessory') cfg.accessories = { ...cfg.accessories, woodTreatment: true }
  cfg.openings = cfg.openings.slice(0, widthM < 2.5 ? 1 : undefined).map((opening) => ({
    ...opening,
    offsetM: Math.max(0.25, Math.min(opening.offsetM, (opening.wall === 'front' || opening.wall === 'back' ? widthM : depthM) - opening.widthM - 0.25)),
  }))
  return cfg
}

function openingFrom(spec: OpeningSpec): Opening {
  const p = presetOf(spec.variant)
  return {
    id: newId('op'),
    kind: p.kind,
    variant: spec.variant,
    wall: spec.wall,
    widthM: spec.widthM ?? p.widthM,
    heightM: spec.heightM ?? p.heightM,
    offsetM: spec.offsetM,
    sillHeightM: spec.sillHeightM ?? p.sillHeightM,
  }
}

function buildConfig(spec: TemplateSpec): CabinConfiguration {
  const base = createDefaultConfig()
  const cfg: CabinConfiguration = {
    ...base,
    id: `tpl-${spec.id}`,
    name: spec.name,
    dimensions: { widthM: spec.widthM, depthM: spec.depthM, wallHeightM: spec.wallHeightM },
    wallThicknessMm: spec.wallThicknessMm,
    roof: { ...base.roof, ...spec.roof },
    openings: spec.openings.map(openingFrom),
    finishes: { ...base.finishes, ...spec.finishes },
  }
  if (!spec.extension) return { ...cfg, extension: undefined }
  const ext = createDefaultExtension(cfg, spec.extension.type, spec.extension.wall)
  const seeded = clampExtension(cfg, {
    ...ext,
    offsetM: spec.extension.offsetM,
    widthM: spec.extension.widthM,
    depthM: spec.extension.depthM,
    covered: spec.extension.covered,
    roofStyle: spec.extension.covered ? 'lean-to' : 'none',
    railing: { ...ext.railing, enabled: spec.extension.covered },
  })
  return { ...cfg, extension: seeded }
}

export const TEMPLATE_CONFIGS: Record<TemplateId, CabinConfiguration> = Object.fromEntries(
  SPECS.map((s) => [s.id, buildConfig(s)]),
) as Record<TemplateId, CabinConfiguration>

/** A fresh copy with a new project id, safe to load and later save alongside the original template. */
export function instantiateTemplate(id: TemplateId): CabinConfiguration {
  const cfg = structuredClone(TEMPLATE_CONFIGS[id])
  return { ...cfg, id: newId('prj'), name: cfg.name }
}
