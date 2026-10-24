import type { RateGroup } from '@/data/openingCatalog'
import type {
  FloorThicknessMm,
  Glazing,
  RoofCovering,
  RoofType,
  WallThicknessMm,
} from '@/domain/cabin/types'

export const PRICING_SCHEMA_VERSION = 3

export const COST_CATEGORIES = ['walls', 'roof', 'floor', 'doors', 'windows', 'accessories', 'services', 'extension'] as const
export type CostCategory = (typeof COST_CATEGORIES)[number]

/**
 * - `on-cost`: price = cost × (1 + p)            ("ricarico sul costo")
 * - `margin-on-price`: price = cost / (1 − p)    ("margine sul prezzo di vendita")
 */
export type MarkupMethod = 'on-cost' | 'margin-on-price'

/** All monetary values are EUR (decimal, e.g. 38.5); the engine converts to integer cents internally. */
export interface PricingConfig {
  schemaVersion: typeof PRICING_SCHEMA_VERSION
  /** EUR per m² of net wall area, by wall thickness. */
  wallRatePerM2: Record<WallThicknessMm, number>
  /** EUR per m² of floor area, by floor thickness. */
  floorRatePerM2: Record<FloorThicknessMm, number>
  /** EUR per m² of roof surface (slope-corrected, overhang included), by roof construction. */
  roofStructureRatePerM2: Record<RoofType, number>
  /** EUR per m² of roof surface, by covering. */
  roofCoveringRatePerM2: Record<RoofCovering, number>
  /** Per opening family (see RATE_GROUPS): fixed EUR per piece plus EUR per m² of opening area. */
  openings: Record<RateGroup, { fixed: number; perM2: number }>
  /** Multiplier applied to the window cost by glazing quality. */
  glazingMultiplier: Record<Glazing, number>
  accessories: {
    woodTreatmentPerM2: number
    guttersPerM: number
  }
  services: {
    installationPerM2Floor: number
    transportFlat: number
  }
  extension: {
    deckRatePerM2: number
    roofRatePerM2: number
    railingRatePerM: number
    postRateEach: number
  }
  markup: {
    method: MarkupMethod
    /** Percent (0–100…) by cost category. */
    percentByCategory: Record<CostCategory, number>
  }
  vat: { enabled: boolean; percent: number }
}

export interface LineItem {
  id: string
  category: CostCategory
  /** Pre-formatted details shown next to the line (quantity × rate). */
  quantity: number
  unit: 'm²' | 'm' | 'pz' | 'forfait'
  costCents: number
  priceCents: number
}

export interface CategoryTotal {
  category: CostCategory
  costCents: number
  markupCents: number
  priceCents: number
}

export interface PricingBreakdown {
  lines: LineItem[]
  categories: CategoryTotal[]
  totalCostCents: number
  totalMarkupCents: number
  /** Selling price before VAT. */
  subtotalCents: number
  vatCents: number
  /** Indicative selling price including VAT (when enabled). */
  totalCents: number
  vatPercent: number
  vatEnabled: boolean
  markupMethod: MarkupMethod
  /** Overall margin on selling price, percent (informational). */
  effectiveMarginPercent: number
}
