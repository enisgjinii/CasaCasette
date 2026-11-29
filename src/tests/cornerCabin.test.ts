import { expect, it } from 'vitest'
import { instantiateOfficialProduct } from '@/data/templates'
import { validateConfiguration } from '@/domain/validation/validate'
import { parseCabinConfig } from '@/domain/cabin/schema'
import { buildRoofSlabs } from '@/domain/geometry/roofs'

it.each(['casetta-venezia-3x3', 'casetta-padova-2-4x2-4'])('%s', (id) => {
  const c = instantiateOfficialProduct(id)
  expect(parseCabinConfig(JSON.parse(JSON.stringify(c))).ok).toBe(true)
  expect(buildRoofSlabs(c)).toHaveLength(5)
  expect(validateConfiguration(c).valid).toBe(true)
  expect(c.openings.map((o) => o.wall)).toEqual(id.includes('venezia') ? ['corner', 'front', 'right'] : ['corner'])
})
