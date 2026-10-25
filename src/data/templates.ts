import { createBuildingTemplate } from './buildingTemplates'
import { createDefaultConfig } from '@/data/defaults'
import { presetOf } from '@/data/openingCatalog'
import { clampExtension, createDefaultExtension } from '@/domain/cabin/operations'
import type { CabinConfiguration, ExtensionType, Opening, RoofConfig, WallId } from '@/domain/cabin/types'
import { newId } from '@/lib/id'

export type TemplateId = 'compact' | 'office' | 'studio' | 'garden-room' | 'terrace' | 'veranda' | 'family-two' | 'office-two' | 'concept-three'

export interface ProductTemplate {
  id: TemplateId
  nameKey: `tpl.${TemplateId}.name`
  descriptionKey: `tpl.${TemplateId}.body`
}

interface OpeningSpec {
  variant: string
  wall: WallId
  offsetM: number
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
    name: 'Casetta compatta',
    widthM: 3,
    depthM: 2.6,
    wallHeightM: 2.2,
    wallThicknessMm: 28,
    roof: { type: 'gable', pitchDeg: 20, overhangM: 0.3, covering: 'timber' },
    openings: [
      { variant: 'door-single', wall: 'front', offsetM: 0.4 },
      { variant: 'window-standard', wall: 'right', offsetM: 0.8 },
    ],
  },
  {
    id: 'office',
    name: 'Ufficio in giardino',
    widthM: 3.6,
    depthM: 3,
    wallHeightM: 2.4,
    wallThicknessMm: 35,
    roof: { type: 'gable', pitchDeg: 22, overhangM: 0.35, covering: 'timber' },
    openings: [
      { variant: 'window-large', wall: 'front', offsetM: 0.5 },
      { variant: 'window-standard', wall: 'front', offsetM: 2.3 },
      { variant: 'door-single', wall: 'right', offsetM: 1 },
    ],
    finishes: { floorThicknessMm: 28, glazing: 'double' },
  },
  {
    id: 'studio',
    name: 'Studio da giardino',
    widthM: 4,
    depthM: 3.2,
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
    name: 'Sala da giardino',
    widthM: 6,
    depthM: 4.5,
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
    name: 'Casetta con terrazza',
    widthM: 5,
    depthM: 4,
    wallHeightM: 2.4,
    wallThicknessMm: 45,
    roof: { type: 'gable', pitchDeg: 22, overhangM: 0.4, covering: 'timber' },
    openings: [
      { variant: 'door-single', wall: 'right', offsetM: 1.4 },
      { variant: 'window-standard', wall: 'left', offsetM: 1.2 },
      { variant: 'window-large', wall: 'back', offsetM: 1.6 },
    ],
    extension: { type: 'terrace', wall: 'front', offsetM: 0.8, widthM: 3.4, depthM: 2.2, covered: false },
  },
  {
    id: 'veranda',
    name: 'Casetta con veranda',
    widthM: 5.5,
    depthM: 4,
    wallHeightM: 2.4,
    wallThicknessMm: 45,
    roof: { type: 'gable', pitchDeg: 22, overhangM: 0.4, covering: 'shingles-red' },
    openings: [
      { variant: 'door-single', wall: 'right', offsetM: 1.5 },
      { variant: 'window-standard', wall: 'left', offsetM: 1.2 },
      { variant: 'window-large', wall: 'back', offsetM: 1.8 },
    ],
    extension: { type: 'veranda', wall: 'front', offsetM: 0.9, widthM: 3.7, depthM: 2, covered: true },
    finishes: { woodTone: 'honey', glazing: 'double' },
  },
]

export const TEMPLATES: ProductTemplate[] = SPECS.map((s) => ({
  id: s.id,
  nameKey: `tpl.${s.id}.name`,
  descriptionKey: `tpl.${s.id}.body`,
}))

function openingFrom(spec: OpeningSpec): Opening {
  const p = presetOf(spec.variant)
  return {
    id: newId('op'),
    kind: p.kind,
    variant: spec.variant,
    wall: spec.wall,
    widthM: p.widthM,
    heightM: p.heightM,
    offsetM: spec.offsetM,
    sillHeightM: p.sillHeightM,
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
  [...SPECS.map((s) => [s.id, buildConfig(s)]),
    ['family-two', createBuildingTemplate(2, 'Casa famiglia su due piani')],
    ['office-two', createBuildingTemplate(2, 'Ufficio su due piani')],
    ['concept-three', createBuildingTemplate(3, 'Concept su tre piani')]],
) as Record<TemplateId, CabinConfiguration>

for (const id of ['family-two', 'office-two', 'concept-three'] as const) TEMPLATES.push({ id, nameKey: `tpl.${id}.name`, descriptionKey: `tpl.${id}.body` })

/** A fresh copy with a new project id, safe to load and later save alongside the original template. */
export function instantiateTemplate(id: TemplateId): CabinConfiguration {
  const cfg = structuredClone(TEMPLATE_CONFIGS[id])
  return { ...cfg, id: newId('prj'), name: cfg.name }
}
