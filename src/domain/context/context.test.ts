import { describe, expect, it } from 'vitest'
import { instantiateOfficialProduct, SITE_CATALOG } from '@/data/templates'
import { createDefaultConfig } from '@/data/defaults'
import { parseCabinConfig } from '@/domain/cabin/schema'
import { contextPlacements } from './context'

describe('contextual objects', () => {
  it('appear for the matching products only, outside the walls, and survive save and reload', () => {
    for (const product of SITE_CATALOG) {
      const config = instantiateOfficialProduct(product.id)
      for (const item of contextPlacements(config)) {
        const clearOfWalls = Math.abs(item.x) - item.sizeX / 2 >= config.dimensions.widthM / 2 || item.z - item.sizeZ / 2 >= config.dimensions.depthM / 2
        // Garage bays may park in front of the door; nothing may overlap the building itself.
        expect(clearOfWalls, `${product.id} ${item.asset}`).toBe(true)
      }
    }
    const horse = instantiateOfficialProduct('box-cavalli-7x3')
    expect(contextPlacements(horse).map((i) => i.asset)).toContain('horse')
    const reloaded = parseCabinConfig(JSON.parse(JSON.stringify(horse)))
    expect(reloaded.ok && reloaded.value.productId).toBe('box-cavalli-7x3')
    expect(contextPlacements(createDefaultConfig())).toEqual([])
  })

  it('removes a car that no longer fits instead of shrinking it', () => {
    const garage = instantiateOfficialProduct('garage-como-3-2x5-2')
    expect(contextPlacements(garage)).toHaveLength(1)
    expect(contextPlacements({ ...garage, dimensions: { ...garage.dimensions, depthM: 3 } })).toEqual([])
  })
})
