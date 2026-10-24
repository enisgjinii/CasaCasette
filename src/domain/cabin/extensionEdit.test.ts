import { describe, expect, it } from 'vitest'
import { EXTENSION_LIMITS } from '@/data/limits'
import { makeConfig } from '@/tests/helpers'
import { clampExtension, createDefaultExtension } from './operations'
import { editExtension } from './extensionEdit'

function setup(wall: 'front' | 'left' = 'front', widthM = 5) {
  const cfg = makeConfig({ dimensions: { widthM, depthM: 4 }, openings: [] })
  const ext = clampExtension(cfg, {
    ...createDefaultExtension(cfg, 'veranda', wall),
    offsetM: 1,
    widthM: 2,
    depthM: 1.5,
  })
  return { cfg, ext }
}

describe('editExtension', () => {
  it('moves along the wall and outward, clamping to the wall and limits', () => {
    const { cfg, ext } = setup()
    expect(editExtension(cfg, ext, 'move', 1.2, 0.4)).toEqual({ offsetM: 2.2, widthM: 2, depthM: 1.9 })
    expect(editExtension(cfg, ext, 'move', -5, -5)).toEqual({ offsetM: 0, widthM: 2, depthM: EXTENSION_LIMITS.depthM.min })
    expect(editExtension(cfg, ext, 'move', 20, 20)).toEqual({ offsetM: 3, widthM: 2, depthM: EXTENSION_LIMITS.depthM.max })
  })

  it('near-edge handle keeps the far edge pinned', () => {
    const { cfg, ext } = setup()
    const before = ext.offsetM + ext.widthM
    const next = editExtension(cfg, ext, 'left', -0.5, 0)
    expect(next.offsetM).toBeCloseTo(0.5)
    expect(next.widthM).toBeCloseTo(2.5)
    expect(next.offsetM + next.widthM).toBeCloseTo(before)
    expect(next.depthM).toBe(ext.depthM)
  })

  it('near-edge handle stops at the wall corner and at the minimum width', () => {
    const { cfg, ext } = setup()
    const atCorner = editExtension(cfg, ext, 'left', -5, 0)
    expect(atCorner.offsetM).toBe(0)
    expect(atCorner.widthM).toBeCloseTo(3)
    const tiny = editExtension(cfg, ext, 'left', 10, 0)
    expect(tiny.widthM).toBeCloseTo(EXTENSION_LIMITS.widthM.min)
    expect(tiny.offsetM).toBeCloseTo(ext.offsetM + ext.widthM - EXTENSION_LIMITS.widthM.min)
  })

  it('far-edge handle keeps the near edge pinned and respects the wall length', () => {
    const { cfg, ext } = setup()
    const wider = editExtension(cfg, ext, 'right', 0.4, 0)
    expect(wider.offsetM).toBe(ext.offsetM)
    expect(wider.widthM).toBeCloseTo(2.4)
    const max = editExtension(cfg, ext, 'right', 99, 0)
    expect(max.widthM).toBeCloseTo(4)
  })

  it('far handle changes depth only', () => {
    const { cfg, ext } = setup()
    expect(editExtension(cfg, ext, 'far', 0, 1)).toEqual({ offsetM: ext.offsetM, widthM: ext.widthM, depthM: ext.depthM + 1 })
  })

  it('corner handles resize width and depth together', () => {
    const { cfg, ext } = setup()
    const left = editExtension(cfg, ext, 'left-far', -0.5, 0.5)
    expect(left.offsetM).toBeCloseTo(0.5)
    expect(left.widthM).toBeCloseTo(2.5)
    expect(left.depthM).toBeCloseTo(2)
    const right = editExtension(cfg, ext, 'right-far', 0.5, 0.5)
    expect(right.offsetM).toBe(ext.offsetM)
    expect(right.widthM).toBeCloseTo(2.5)
    expect(right.depthM).toBeCloseTo(2)
  })

  it('uses the wall length on side walls', () => {
    // A side wall is only as long as the cabin depth (4 m).
    const { cfg, ext } = setup('left', 8)
    const max = editExtension(cfg, ext, 'right', 99, 0)
    expect(max.widthM).toBeCloseTo(3)
  })
})
