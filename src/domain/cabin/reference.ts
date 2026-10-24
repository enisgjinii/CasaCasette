import type { CabinConfiguration } from './types'

/** Deterministic short reference derived from the configuration contents (FNV-1a), ignoring the name. */
export function configReference(cfg: CabinConfiguration): string {
  const text = JSON.stringify({
    dimensions: cfg.dimensions,
    wallThicknessMm: cfg.wallThicknessMm,
    roof: cfg.roof,
    finishes: cfg.finishes,
    accessories: cfg.accessories,
    openings: cfg.openings.map((o) => [o.kind, o.variant, o.wall, o.widthM, o.heightM, o.offsetM, o.sillHeightM]),
  })
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `CC-${h.toString(16).toUpperCase().padStart(8, '0')}`
}
