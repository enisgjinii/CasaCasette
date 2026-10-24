/**
 * Excel integration readiness — documentation as code.
 *
 * The CasaCasette quotation workbook has NOT been supplied. Nothing here reads or emulates it.
 * This file records what we expect to map once it arrives, so that the translation work
 * (spreadsheet formula → `PricingRule`) is mechanical and verifiable against test fixtures.
 *
 * Strategy (see PRICING_ENGINE.md):
 *  1. Catalogue every input cell and every formula in the workbook.
 *  2. Express each formula as a `PricingRule` (src/domain/pricing/rules.ts) over `CabinQuantities`.
 *  3. Add a fixture per spreadsheet scenario (inputs + expected total) and assert equality in tests.
 *  4. Move rates and rules to a protected server-side API; the browser only receives results.
 */

export interface ExpectedExcelInput {
  /** Application-side source of the value. */
  appField: string
  label: string
  unit: string
  note?: string
}

export const EXPECTED_EXCEL_INPUTS: ExpectedExcelInput[] = [
  { appField: 'dimensions.widthM', label: 'Larghezza', unit: 'm' },
  { appField: 'dimensions.depthM', label: 'Profondità', unit: 'm' },
  { appField: 'dimensions.wallHeightM', label: 'Altezza minima / di gronda', unit: 'm', note: 'Confirm which height the sheet uses' },
  { appField: 'wallThicknessMm', label: 'Spessore pareti', unit: 'mm', note: 'Their site also lists 70 mm' },
  { appField: 'finishes.floorThicknessMm', label: 'Spessore pavimento', unit: 'mm', note: 'Including "no floor" option' },
  { appField: 'roof.type', label: 'Conformazione tetto', unit: 'enum' },
  { appField: 'roof.covering', label: 'Tipo di copertura', unit: 'enum' },
  { appField: 'roof.pitchDeg', label: 'Pendenza tetto', unit: '°' },
  { appField: 'roof.overhangM', label: 'Sporgenza tetto', unit: 'm' },
  { appField: 'finishes.glazing', label: 'Qualità serramenti', unit: 'enum' },
  { appField: 'openings[]', label: 'Porte e finestre (tipo, dimensioni)', unit: 'pz / m²' },
  { appField: 'accessories.woodTreatment', label: 'Impregnante', unit: 'bool' },
  { appField: 'accessories.gutters', label: 'Grondaie e scossaline', unit: 'bool' },
  { appField: 'accessories.installation', label: 'Montaggio', unit: 'bool' },
]

/** Questions to put to CasaCasette before real formulas can be implemented. */
export const OPEN_PRICING_QUESTIONS: string[] = [
  'Is cost computed from wall area, wall volume (m³ of timber), linear metres of boards, or a price table by size?',
  'Are there fixed cost bands or lookup tables by width × depth, or is everything continuous?',
  'How is roof cost derived: surface area, rafter/purlin count, or per plan m²? Which waste factor applies?',
  'How are door/window costs defined: price list per SKU, per m², or both? What are the available sizes?',
  'Which markups exist (global, per category, per customer tier) and is it markup on cost or margin on price?',
  'Which rounding rules apply (per line, per total, to 5/10 €)? Are totals rounded to a "nice" price?',
  'Which surcharges exist: transport by distance, oversized/out-of-gauge, urgency, regional?',
  'How are VAT and any construction-bonus incentives presented to consumers vs. business customers?',
  'Which wall thickness / span combinations are not allowed or need engineering sign-off?',
  'What is the minimum / maximum height and does the roof pitch change the wall height used in pricing?',
  'Are floor, roof insulation and foundation work priced inside the cabin price or as separate items?',
  'Who maintains the workbook, and how often do rates change (to design the admin workflow)?',
]
