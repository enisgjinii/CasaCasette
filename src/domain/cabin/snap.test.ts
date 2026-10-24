import { describe, expect, it } from 'vitest'
import { makeConfig, win, door } from '@/tests/helpers'
import { snapOffset } from './operations'

describe('opening snapping', () => {
  const cfg = makeConfig({ dimensions: { widthM: 6, depthM: 4 }, openings: [door('d', 'front', 0.8), win('w', 'front', 4)] })

  it('snaps to the wall centre when close', () => {
    expect(snapOffset(cfg, 'w', 'back', 2.52, 0.9, 0.08)).toEqual({ offsetM: 2.55, to: 'center' })
  })
  it('snaps next to a neighbour keeping the minimum gap', () => {
    const s = snapOffset(cfg, 'w', 'front', 1.85, 0.9, 0.08)
    expect(s.to).toBe('neighbour')
    expect(s.offsetM).toBeCloseTo(0.8 + 0.9 + 0.1, 5)
  })
  it('snaps to the corner margin and otherwise to a 5 cm grid', () => {
    expect(snapOffset(cfg, 'w', 'left', 0.24, 0.9, 0.08)).toEqual({ offsetM: 0.2, to: 'corner' })
    const g = snapOffset(cfg, 'w', 'back', 1.234, 0.9, 0.02)
    expect(g).toEqual({ offsetM: 1.25, to: 'grid' })
  })
  it('ignores the opening being dragged', () => {
    expect(snapOffset(cfg, 'd', 'front', 0.81, 0.9, 0.02).to).not.toBe('neighbour')
  })
})

import { addOpening, previewModel, replaceVariant, scaleOf } from './operations'
import { validateConfiguration } from '@/domain/validation/validate'

describe('model replacement', () => {
  const cfg = makeConfig({ dimensions: { widthM: 6, depthM: 4, wallHeightM: 2.4 }, openings: [door('d', 'front', 1), win('w', 'front', 4)] })

  it('keeps wall and centre when swapping models', () => {
    const next = replaceVariant(cfg, 'd', 'door-double')
    const d = next.find((o) => o.id === 'd')!
    expect(d.wall).toBe('front')
    expect(d.offsetM + d.widthM / 2).toBeCloseTo(1 + 0.9 / 2, 1)
    expect(d.widthM).toBe(1.5)
  })

  it('never removes an opening, and reports (not hides) an invalid result', () => {
    const low = { ...cfg, dimensions: { ...cfg.dimensions, wallHeightM: 2.0 } } // garage door (2.09 m) cannot fit under a 2.0 m wall
    const next = replaceVariant(low, 'd', 'door-garage')
    expect(next).toHaveLength(2)
    const report = validateConfiguration({ ...low, openings: next })
    expect(report.openingIssues['d']?.length).toBeGreaterThan(0)
    expect(previewModel(low, 'door-garage', { replaceId: 'd' }).ok).toBe(false)
  })

  it('preview matches reality for adding', () => {
    expect(previewModel(cfg, 'window-standard', { wall: 'left' }).ok).toBe(true)
    const tiny = makeConfig({ dimensions: { widthM: 2, depthM: 2 }, openings: [] })
    expect(previewModel(tiny, 'alu-2200x4000', { wall: 'front' }).ok).toBe(false)
    expect(addOpening(tiny, 'alu-2200x4000', 'front').ok).toBe(false)
  })

  it('flags an opening stretched away from its model', () => {
    expect(scaleOf({ ...door('x', 'front', 1), widthM: 0.9, heightM: 2 }).distorted).toBe(false)
    expect(scaleOf({ ...door('x', 'front', 1), widthM: 1.4, heightM: 2 }).distorted).toBe(true)
  })
})
