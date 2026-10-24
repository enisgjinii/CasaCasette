import { SELECTABLE_PRESETS, openingLabel, type OpeningPreset, type RateGroup } from './openingCatalog'
import type { OpeningKind } from '@/domain/cabin/types'
import { t } from '@/lib/i18n'

export interface CatalogFilter {
  query: string
  kind: OpeningKind | 'all'
  group: RateGroup | 'all'
}

export const EMPTY_FILTER: CatalogFilter = { query: '', kind: 'all', group: 'all' }

const normalise = (s: string) => s.toLowerCase().replace(/[×*]/g, 'x').replace(/\s+/g, ' ').trim()

/** Text the search box matches against: name, code, size ("95x211"), family and source ident. */
function haystack(p: OpeningPreset): string {
  const w = Math.round(p.widthM * 100)
  const h = Math.round(p.heightM * 100)
  return normalise([openingLabel(p.variant), p.code ?? '', p.variant, `${w}x${h}`, `${w} ${h}`, t(`grp.${p.group}`), t(`grpTitle.${p.group}`), p.sourceIdent ?? ''].join(' '))
}

/** Pure filter over the selectable catalogue (archived models are never offered). */
export function filterCatalog(f: CatalogFilter, items: OpeningPreset[] = SELECTABLE_PRESETS): OpeningPreset[] {
  const tokens = normalise(f.query).split(' ').filter(Boolean)
  return items.filter((p) => {
    if (f.kind !== 'all' && p.kind !== f.kind) return false
    if (f.group !== 'all' && p.group !== f.group) return false
    if (!tokens.length) return true
    const hay = haystack(p)
    return tokens.every((tok) => hay.includes(tok))
  })
}
