import type { CabinConfiguration } from '@/domain/cabin/types'
import type { CabinQuantities } from '@/domain/geometry/quantities'
import { formatM } from '@/lib/format'
import { t } from '@/lib/i18n'

/** Plain-language description of the project (also exposed to screen readers). */
export function summaryText(c: CabinConfiguration, q: CabinQuantities): string {
  return t('sum.text', {
    name: c.name,
    w: formatM(c.dimensions.widthM),
    d: formatM(c.dimensions.depthM),
    h: formatM(c.dimensions.wallHeightM),
    th: formatM(q.totalHeightM),
    t: c.wallThicknessMm,
    roof: t(`roof.${c.roof.type}`).toLowerCase(),
    doors: q.doorCount,
    windows: q.windowCount,
  })
}
