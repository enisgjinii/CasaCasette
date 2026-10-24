import { describe, expect, it } from 'vitest'
import { makeConfig } from '@/tests/helpers'
import { WALL_IDS } from '@/domain/cabin/types'
import { planPoint, planToWallLocal } from './plan'

describe('planToWallLocal', () => {
  const cfg = makeConfig({ dimensions: { widthM: 5, depthM: 4 } })

  it('round-trips planPoint for every wall and offsets inside and outside the cabin', () => {
    for (const wall of WALL_IDS) {
      for (const u of [0, 0.8, 2.5, 4.9]) {
        for (const dOut of [-0.6, 0, 0.4, 2.1]) {
          const [x, y] = planPoint(cfg, wall, u, dOut)
          const local = planToWallLocal(cfg, wall, x, y)
          expect(local.u).toBeCloseTo(u, 9)
          expect(local.dOut).toBeCloseTo(dOut, 9)
        }
      }
    }
  })

  it('reports outward distance with the sign of the wall normal', () => {
    for (const wall of WALL_IDS) {
      const [ox, oy] = planPoint(cfg, wall, 2, 0)
      const [ix, iy] = planPoint(cfg, wall, 2, 0.5)
      expect(planToWallLocal(cfg, wall, ox, oy).dOut).toBeCloseTo(0, 9)
      expect(planToWallLocal(cfg, wall, ix, iy).dOut).toBeCloseTo(0.5, 9)
    }
  })
})
