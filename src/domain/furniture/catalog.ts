export type FurnitureCategory = 'living' | 'bedroom' | 'kitchen' | 'bathroom'

export interface FurnitureDefinition {
  kind: string
  category: FurnitureCategory
  /** Footprint (m) at rotation 0: width along plan x, depth along plan z. */
  widthM: number
  depthM: number
  heightM: number
  color: string
}

/**
 * Plan footprints sized after common real-world furniture. The 3D viewer uses CC0 models where one
 * exists (see ./models.ts) and simple blocks otherwise.
 */
export const FURNITURE_CATALOG = [
  { kind: 'sofa', category: 'living', widthM: 2.0, depthM: 0.9, heightM: 0.85, color: '#8a8f94' },
  { kind: 'coffee-table', category: 'living', widthM: 1.1, depthM: 0.6, heightM: 0.42, color: '#b08d62' },
  { kind: 'tv-unit', category: 'living', widthM: 1.6, depthM: 0.4, heightM: 0.5, color: '#6b5a48' },
  { kind: 'shelves', category: 'living', widthM: 0.9, depthM: 0.35, heightM: 1.9, color: '#a88860' },
  { kind: 'bed-single', category: 'bedroom', widthM: 0.9, depthM: 2.0, heightM: 0.5, color: '#d9d4c8' },
  { kind: 'bed-double', category: 'bedroom', widthM: 1.6, depthM: 2.0, heightM: 0.5, color: '#d9d4c8' },
  { kind: 'wardrobe', category: 'bedroom', widthM: 1.5, depthM: 0.6, heightM: 2.1, color: '#a88860' },
  { kind: 'nightstand', category: 'bedroom', widthM: 0.45, depthM: 0.4, heightM: 0.5, color: '#b08d62' },
  { kind: 'kitchen-cabinet', category: 'kitchen', widthM: 0.6, depthM: 0.6, heightM: 0.9, color: '#e4e1da' },
  { kind: 'countertop', category: 'kitchen', widthM: 1.8, depthM: 0.6, heightM: 0.92, color: '#c9c6bf' },
  { kind: 'dining-table', category: 'kitchen', widthM: 1.6, depthM: 0.9, heightM: 0.75, color: '#b08d62' },
  { kind: 'chair', category: 'kitchen', widthM: 0.45, depthM: 0.45, heightM: 0.9, color: '#8a6f4d' },
  { kind: 'sink', category: 'bathroom', widthM: 0.6, depthM: 0.45, heightM: 0.85, color: '#f1f1ee' },
  { kind: 'toilet', category: 'bathroom', widthM: 0.4, depthM: 0.7, heightM: 0.75, color: '#f1f1ee' },
  { kind: 'basket', category: 'bathroom', widthM: 0.34, depthM: 0.26, heightM: 0.2, color: '#a9814f' },
  { kind: 'plant', category: 'living', widthM: 0.25, depthM: 0.25, heightM: 0.34, color: '#5d7a3a' },
  { kind: 'shower', category: 'bathroom', widthM: 0.9, depthM: 0.9, heightM: 2.0, color: '#cfe3ea' },
] as const satisfies readonly FurnitureDefinition[]

export type FurnitureKind = (typeof FURNITURE_CATALOG)[number]['kind']

export const FURNITURE_CATEGORIES: readonly FurnitureCategory[] = ['living', 'bedroom', 'kitchen', 'bathroom']
export const FURNITURE_KINDS = FURNITURE_CATALOG.map((d) => d.kind) as [FurnitureKind, ...FurnitureKind[]]

export const furnitureDefinition = (kind: string): FurnitureDefinition | undefined =>
  FURNITURE_CATALOG.find((d) => d.kind === kind)
