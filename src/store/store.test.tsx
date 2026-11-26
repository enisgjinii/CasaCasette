import { DIMENSION_LIMITS } from '@/data/limits'

import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDefaultConfig } from '@/data/defaults'
import { parseCabinConfig } from '@/domain/cabin/schema'
import { DEMO_PRICING } from '@/domain/pricing/demo-pricing'
import { calculateEstimate } from '@/domain/pricing/calculate'
import { formatEUR } from '@/lib/format'
import { validateConfiguration } from '@/domain/validation/validate'
import { StructureTab } from '@/components/editor/StructureTab'
import { PriceBreakdown } from '@/components/pricing/PriceBreakdown'
import { useEstimate } from '@/hooks/useEstimate'
import { PROJECT_STORAGE_KEY, loadPersistedProject, useProjectStore } from './projectStore'
import { PRICING_STORAGE_KEY, loadPersistedPricing, usePricingStore } from './pricingStore'

beforeEach(() => {
  act(() => {
    useProjectStore.getState().reset()
    usePricingStore.getState().reset()
  })
})

describe('project store', () => {
  it('clamps invalid dimensions and keeps the model valid', () => {
    const { setDimension } = useProjectStore.getState()
    act(() => setDimension('widthM', -4))
    expect(useProjectStore.getState().config.dimensions.widthM).toBe(DIMENSION_LIMITS.widthM.min)
    act(() => setDimension('depthM', 99))
    expect(useProjectStore.getState().config.dimensions.depthM).toBe(10)
  })

  it('adds, moves, edits and removes openings', () => {
    const s = useProjectStore.getState()
    const before = s.config.openings.length
    act(() => s.addOpening('window-large'))
    const added = useProjectStore.getState().config.openings.at(-1)!
    expect(useProjectStore.getState().config.openings).toHaveLength(before + 1)
    expect(useProjectStore.getState().selection).toEqual({ kind: 'opening', id: added.id })
    act(() => useProjectStore.getState().setOpeningWall(added.id, 'back'))
    expect(useProjectStore.getState().config.openings.find((o) => o.id === added.id)?.wall).toBe('back')
    act(() => useProjectStore.getState().removeOpening(added.id))
    expect(useProjectStore.getState().config.openings).toHaveLength(before)
    expect(useProjectStore.getState().selection).toBeNull()
  })

  it('reports when there is no space instead of silently failing', () => {
    act(() => {
      const s = useProjectStore.getState()
      s.setDimension('widthM', 2)
      s.setDimension('depthM', 2)
    })
    for (let i = 0; i < 12; i++) act(() => useProjectStore.getState().addOpening('door-double'))
    expect(useProjectStore.getState().notice?.key).toBe('op.noSpace')
  })

  it('reset restores the default project', () => {
    act(() => useProjectStore.getState().setWallThickness(58))
    act(() => useProjectStore.getState().reset())
    expect(useProjectStore.getState().config.wallThicknessMm).toBe(45)
  })
})

describe('persistence', () => {
  it('restores a saved design', () => {
    const cfg = { ...createDefaultConfig(), name: 'Salvato', wallThicknessMm: 58 as const }
    window.localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(cfg))
    expect(loadPersistedProject()).toMatchObject({ name: 'Salvato', wallThicknessMm: 58 })
  })

  it('falls back to defaults on corrupted or outdated storage', () => {
    window.localStorage.setItem(PROJECT_STORAGE_KEY, '{oops')
    expect(loadPersistedProject().wallThicknessMm).toBe(45)
    window.localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify({ schemaVersion: 0 }))
    expect(loadPersistedProject().name).toBe('Casetta Giardino')
    window.localStorage.setItem(PRICING_STORAGE_KEY, JSON.stringify({ wallRatePerM2: 'x' }))
    expect(loadPersistedPricing()).toEqual(DEMO_PRICING)
  })

  it('autosaves the project after a change', async () => {
    vi.useFakeTimers()
    act(() => useProjectStore.getState().setDimension('widthM', 6.5))
    vi.advanceTimersByTime(400)
    vi.useRealTimers()
    expect(JSON.parse(window.localStorage.getItem(PROJECT_STORAGE_KEY)!).dimensions.widthM).toBe(6.5)
  })
})

describe('pricing store', () => {
  it('rejects invalid rates and keeps the previous ones', () => {
    const res = usePricingStore.getState().update((d) => {
      d.wallRatePerM2[45] = -5
    })
    expect(res.ok).toBe(false)
    expect(usePricingStore.getState().pricing.wallRatePerM2[45]).toBe(DEMO_PRICING.wallRatePerM2[45])
  })

  it('persists accepted changes and resets to the demo defaults', () => {
    expect(usePricingStore.getState().update((d) => { d.wallRatePerM2[45] = 70 }).ok).toBe(true)
    expect(JSON.parse(window.localStorage.getItem(PRICING_STORAGE_KEY)!).wallRatePerM2['45']).toBe(70)
    act(() => usePricingStore.getState().reset())
    expect(usePricingStore.getState().pricing).toEqual(DEMO_PRICING)
  })
})

function Probe() {
  const { breakdown } = useEstimate()
  return <PriceBreakdown breakdown={breakdown} internal={false} />
}

describe('UI wiring', () => {
  it('wall height field updates the configuration (cm → m)', async () => {
    render(<StructureTab />)
    const user = userEvent.setup()
    const input = screen.getByRole('textbox', { name: 'Altezza pareti' })
    await user.clear(input)
    await user.type(input, '250')
    expect(useProjectStore.getState().config.dimensions.wallHeightM).toBe(2.5)
  })

  it('shows a precise message and does not apply out-of-range input', async () => {
    render(<StructureTab />)
    const user = userEvent.setup()
    const input = screen.getByRole('textbox', { name: 'Altezza pareti' })
    await user.clear(input)
    await user.type(input, '50')
    expect(screen.getByRole('alert')).toHaveTextContent('tra 200 e 350 cm')
    expect(useProjectStore.getState().config.dimensions.wallHeightM).toBe(2.4)
    await user.tab()
    expect(input).toHaveValue('240')
  })

  it('changing the pitch changes the ridge height field', async () => {
    render(<StructureTab />)
    const user = userEvent.setup()
    const ridge = screen.getByRole('textbox', { name: 'Altezza al colmo' }) as HTMLInputElement
    const before = ridge.value
    const pitch = screen.getByRole('textbox', { name: 'Pendenza' })
    await user.clear(pitch)
    await user.type(pitch, '30')
    expect(ridge.value).not.toBe(before)
  })

  it('displayed total equals the calculation output, and follows admin rate changes', () => {
    render(<Probe />)
    const cfg = useProjectStore.getState().config
    const expected = calculateEstimate(cfg, usePricingStore.getState().pricing).totalCents
    const total = () => within(screen.getByText('Prezzo indicativo').parentElement!).getByLabelText(/€/)
    expect(total()).toHaveAttribute('aria-label', formatEUR(expected))
    act(() => { usePricingStore.getState().update((d) => { d.wallRatePerM2[45] = 80 }) })
    const after = calculateEstimate(cfg, usePricingStore.getState().pricing).totalCents
    expect(after).toBeGreaterThan(expected)
    expect(total()).toHaveAttribute('aria-label', formatEUR(after))
  })
})

describe('drag placement', () => {
  it('moves an opening along its wall without ever overlapping another', () => {
    const { config } = useProjectStore.getState()
    const win = config.openings.find((o) => o.wall === 'front' && o.kind === 'window')!
    act(() => useProjectStore.getState().moveOpening(win.id, 3.5))
    const moved = useProjectStore.getState().config.openings.find((o) => o.id === win.id)!
    expect(moved.offsetM).toBeGreaterThan(3.1)
    // drag it into the door: it must snap to a free slot instead
    act(() => useProjectStore.getState().moveOpening(win.id, 1.0))
    const snapped = useProjectStore.getState().config.openings.find((o) => o.id === win.id)!
    expect(validateConfiguration(useProjectStore.getState().config).openingIssues[snapped.id]).toBeUndefined()
  })

  it('clamps to wall margins and lets windows (not doors) change height', () => {
    const { config } = useProjectStore.getState()
    const win = config.openings.find((o) => o.kind === 'window' && o.wall === 'right')!
    act(() => useProjectStore.getState().moveOpening(win.id, -50, 1.3))
    const w = useProjectStore.getState().config.openings.find((o) => o.id === win.id)!
    expect(w.offsetM).toBeGreaterThanOrEqual(0.2)
    expect(w.sillHeightM).toBeCloseTo(1.3, 2)
    const door = config.openings.find((o) => o.kind === 'door')!
    act(() => useProjectStore.getState().moveOpening(door.id, 2.5, 1.5))
    expect(useProjectStore.getState().config.openings.find((o) => o.id === door.id)!.sillHeightM).toBe(0)
  })
})

describe('undo / redo', () => {
  it('undoes and redoes changes; slider-style bursts form one step', () => {
    const s = () => useProjectStore.getState()
    act(() => { for (const w of [5.5, 5.8, 6.2, 6.5]) s().setDimension('widthM', w) })
    expect(s().config.dimensions.widthM).toBe(6.5)
    act(() => s().undo())
    expect(s().config.dimensions.widthM).toBe(5)
    act(() => s().redo())
    expect(s().config.dimensions.widthM).toBe(6.5)
  })

  it('placing an opening at a drop position is undoable and never overlaps', () => {
    const s = () => useProjectStore.getState()
    const before = s().config.openings.length
    act(() => s().addOpeningAt('window-large', 'back', 1))
    expect(s().config.openings).toHaveLength(before + 1)
    expect(validateConfiguration(s().config).valid).toBe(true)
    act(() => s().undo())
    expect(s().config.openings).toHaveLength(before)
  })

  it('moving an opening to another wall by drag works', () => {
    const s = () => useProjectStore.getState()
    const win = s().config.openings.find((o) => o.kind === 'window' && o.wall === 'right')!
    act(() => s().moveOpening(win.id, 1, undefined, 'back'))
    expect(s().config.openings.find((o) => o.id === win.id)!.wall).toBe('back')
  })
})

describe('model replacement in the store', () => {
  it('replaces a model, is undoable, and flags (does not delete) an invalid result', () => {
    const s = () => useProjectStore.getState()
    const door = s().config.openings.find((o) => o.kind === 'door')!
    act(() => s().setOpeningVariant(door.id, 'door-double'))
    expect(s().config.openings.find((o) => o.id === door.id)!.variant).toBe('door-double')
    act(() => s().undo())
    expect(s().config.openings.find((o) => o.id === door.id)!.variant).toBe(door.variant)
    act(() => s().setDimension('wallHeightM', 2))
    act(() => s().setOpeningVariant(door.id, 'door-garage'))
    expect(s().config.openings.some((o) => o.id === door.id)).toBe(true)
    expect(s().notice?.key).toBe('cat.replacedInvalid')
  })

  it('persists frame / glass finishes and loads projects saved before they existed', () => {
    const old = JSON.parse(JSON.stringify(createDefaultConfig()))
    delete old.finishes.frame
    delete old.finishes.glassTint
    window.localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(old))
    const loaded = loadPersistedProject()
    expect(loaded.finishes.frame).toBe('natural')
    expect(loaded.finishes.glassTint).toBe('clear')
    act(() => useProjectStore.getState().setFinishes({ frame: 'anthracite', glassTint: 'tinted' }))
    act(() => useProjectStore.getState().undo())
    expect(useProjectStore.getState().config.finishes.frame).toBe('natural')
  })

  it('references to archived models keep working', () => {
    const cfg = { ...createDefaultConfig(), openings: [{ id: 'a', kind: 'door' as const, variant: '23', wall: 'front' as const, widthM: 2.38, heightM: 2.09, offsetM: 1, sillHeightM: 0 }] }
    expect(parseCabinConfig(cfg).ok).toBe(true)
  })
})
