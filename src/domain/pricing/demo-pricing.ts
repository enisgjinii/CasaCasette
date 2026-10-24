import { PRICING_SCHEMA_VERSION, type PricingConfig } from './types'

/**
 * ⚠ DEMONSTRATION DATA ONLY.
 * Every number below is invented to exercise the engine. None of it is a CasaCasette cost,
 * price or formula, and none is derived from the public catalogue. It is replaced by the
 * manufacturer's own rates (and ultimately its Excel quotation logic) before any real use.
 */
export const DEMO_PRICING: PricingConfig = {
  schemaVersion: PRICING_SCHEMA_VERSION,
  wallRatePerM2: { 28: 38, 35: 46, 45: 58, 58: 74 },
  floorRatePerM2: { 19: 24, 28: 31 },
  roofStructureRatePerM2: { gable: 42, mono: 36 },
  roofCoveringRatePerM2: { timber: 28, 'shingles-red': 22, 'shingles-green': 22, 'steel-moro': 34 },
  openings: {
    'door-single': { fixed: 90, perM2: 110 },
    'door-double': { fixed: 140, perM2: 120 },
    'door-wide': { fixed: 200, perM2: 130 },
    'door-garage': { fixed: 508.62, perM2: 0 },
    'door-sliding': { fixed: 260, perM2: 210 },
    'door-glazed': { fixed: 120, perM2: 150 },
    'window-standard': { fixed: 40, perM2: 95 },
    'window-large': { fixed: 55, perM2: 105 },
    'window-strip': { fixed: 30, perM2: 90 },
    'window-kiosk': { fixed: 150, perM2: 180 },
  },
  glazingMultiplier: { single: 0.8, double: 1, premium: 1.35 },
  accessories: { woodTreatmentPerM2: 4.2, guttersPerM: 18 },
  services: { installationPerM2Floor: 120, transportFlat: 250 },
  extension: { deckRatePerM2: 85, roofRatePerM2: 60, railingRatePerM: 45, postRateEach: 35 },
  markup: {
    method: 'on-cost',
    percentByCategory: { walls: 35, roof: 30, floor: 30, doors: 40, windows: 40, accessories: 35, services: 20, extension: 35 },
  },
  vat: { enabled: true, percent: 22 },
}

export const cloneDemoPricing = (): PricingConfig => structuredClone(DEMO_PRICING)
