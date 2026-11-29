import type { Opening, OpeningKind } from '@/domain/cabin/types'

/**
 * Prototype limits. They are NOT verified CasaCasette construction rules:
 * the manufacturer's real limits replace these values without touching any component.
 */
export const DIMENSION_LIMITS = {
  widthM: { min: 1.2, max: 10, step: 0.1 },
  depthM: { min: 1, max: 10, step: 0.1 },
  wallHeightM: { min: 1.5, max: 3.5, step: 0.05 },
} as const

export const ROOF_LIMITS = {
  pitchDeg: { min: 5, max: 35, step: 1 },
  overhangM: { min: 0, max: 1, step: 0.05 },
  /** The front canopy may reach further; past `postsFromM` the model adds two support posts (demo values). */
  frontOverhang: { maxM: 2, postsFromM: 1 },
  /** Roof slab thickness used for the 3D model only. */
  slabThicknessM: 0.06,
} as const

export const OPENING_LIMITS: Record<
  OpeningKind,
  {
    widthM: { min: number; max: number }
    heightM: { min: number; max: number }
    sillHeightM: { min: number; max: number }
  }
> = {
  door: { widthM: { min: 0.6, max: 4.5 }, heightM: { min: 1.2, max: 2.4 }, sillHeightM: { min: 0, max: 0 } },
  window: { widthM: { min: 0.4, max: 3 }, heightM: { min: 0.4, max: 2 }, sillHeightM: { min: 0.3, max: 1.6 } },
}

const FIXED_GLAZING_LIMITS = { ...OPENING_LIMITS.window, sillHeightM: { ...OPENING_LIMITS.window.sillHeightM, min: 0 } }

export function openingLimits({ kind, variant }: Pick<Opening, 'kind' | 'variant'>) {
  return kind === 'window' && variant === 'window-sidelight' ? FIXED_GLAZING_LIMITS : OPENING_LIMITS[kind]
}

/** Provisional placement rules for openings (metres). */
export const OPENING_RULES = {
  /** Minimum distance between an opening and the outer corner of the wall. */
  cornerMarginM: 0.2,
  /** Minimum clear distance between two openings on the same wall. */
  minGapM: 0.1,
  /** Minimum solid wall above an opening (header). */
  headerMarginM: 0.1,
  maxOpenings: 24,
} as const

/**
 * Placeholder compatibility thresholds for the "requires technical verification" advisory.
 * Invented for the demo — the manufacturer must supply the real rules.
 */
export const TECHNICAL_REVIEW_THRESHOLDS = {
  28: { maxSideM: 4, maxAreaM2: 14 },
  35: { maxSideM: 5, maxAreaM2: 22 },
  45: { maxSideM: 7, maxAreaM2: 40 },
  58: { maxSideM: 10, maxAreaM2: 100 },
} as const

export const MAX_NAME_LENGTH = 60

export const EXTENSION_LIMITS = {
  offsetM: { min: 0, max: 30, step: 0.05 },
  widthM: { min: 1, max: 12, step: 0.05 },
  depthM: { min: 0.7, max: 6, step: 0.05 },
  deckElevationM: { min: 0, max: 0.6, step: 0.01 },
  deckThicknessM: { min: 0.02, max: 0.25, step: 0.01 },
  roofPitchDeg: { min: 0, max: 35, step: 1 },
  railingHeightM: { min: 0.6, max: 1.2, step: 0.01 },
  postCount: { min: 2, max: 12 },
} as const
