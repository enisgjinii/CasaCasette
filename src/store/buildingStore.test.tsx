import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FloorManager } from '@/components/editor/FloorManager'
import { InteriorTab } from '@/components/editor/InteriorTab'
import { parseCabinConfig } from '@/domain/cabin/schema'
import { levelsOf } from '@/domain/building/levels'
import { PROJECT_STORAGE_KEY, loadPersistedProject, useProjectStore } from './projectStore'

const state = () => useProjectStore.getState()
beforeEach(() => { act(() => state().reset()) })

describe('floor-aware editor history and persistence', () => {
  it('preserves separate opening edits across switching, undo and redo', () => {
    const groundId = levelsOf(state().config).activeFloorId
    const firstOpening = state().config.openings[0]!
    act(() => state().addFloor(true))
    const upperId = levelsOf(state().config).activeFloorId
    const copy = state().config.openings[0]!
    act(() => state().removeOpening(copy.id))
    act(() => state().switchFloor(groundId))
    expect(state().config.openings.some((o) => o.id === firstOpening.id)).toBe(true)
    act(() => state().undo())
    expect(state().config.building?.activeFloorId).toBe(upperId)
    expect(state().config.openings.some((o) => o.id === copy.id)).toBe(true)
    act(() => state().redo())
    expect(state().config.openings.some((o) => o.id === copy.id)).toBe(false)
  })

  it('persists floors, rooms, finishes, doorway and connected stair without loss', () => {
    act(() => { state().setDimension('widthM', 8); state().setDimension('depthM', 7); state().addFloor(); state().addPartition('x', 0) })
    const upperId = levelsOf(state().config).activeFloorId
    const room = state().config.rooms![0]!
    act(() => state().updateRoom(room.id, { name: 'Bedroom', material: 'tile' }))
    act(() => state().switchFloor(levelsOf(state().config).floors[0]!.id))
    act(() => state().addStair('u'))
    act(() => state().addPartition('x', 1.5))
    const wall = state().config.partitions![0]!
    act(() => state().updatePartition(wall.id, { door: { id: 'passage', positionM: 0, widthM: 0.85, heightM: 2.05 } }))
    act(() => state().switchFloor(upperId))
    expect(state().save()).toBe(true)
    const restored = loadPersistedProject()
    expect(restored).toEqual(state().config)
    expect(restored.building?.stairs).toHaveLength(1)
    expect(restored.rooms![0]?.name).toBe('Bedroom')
    expect(restored.rooms![0]?.material).toBe('tile')
    expect(parseCabinConfig(restored).ok).toBe(true)
  })

  it('places, moves, rotates, duplicates, removes, undoes and persists furniture per floor', () => {
    act(() => state().addFurniture('sofa'))
    const id = state().config.furniture![0]!.id
    act(() => state().moveFurniture(id, 1, 1))
    act(() => state().rotateFurniture(id))
    act(() => state().duplicateFurniture(id))
    expect(state().config.furniture).toHaveLength(2)
    expect(state().save()).toBe(true)
    expect(loadPersistedProject()).toEqual(state().config)
    const groundId = levelsOf(state().config).activeFloorId
    act(() => state().addFloor())
    expect(state().config.furniture).toEqual([])
    act(() => state().switchFloor(groundId))
    expect(state().config.furniture).toHaveLength(2)
    act(() => state().removeFurniture(id))
    expect(state().config.furniture).toHaveLength(1)
    act(() => state().undo())
    expect(state().config.furniture).toHaveLength(2)
    expect(state().config.furniture!.find((f) => f.id === id)!.rotation).toBe(90)
  })

  it('draws, edits, undoes, redoes and persists walls, refusing invalid geometry', () => {
    expect(state().addWall({ x: -1, z: 0 }, { x: 1, z: 0 })).toEqual([])
    expect(state().addWall({ x: -1, z: 0 }, { x: 1, z: 1 })).toContain('diagonal')
    expect(state().addWall({ x: -0.5, z: 0 }, { x: 0.5, z: 0 })).toContain('overlap')
    expect(state().config.walls).toHaveLength(1)
    const id = state().config.walls![0]!.id
    act(() => state().updateWall(id, { lengthM: 3 }))
    expect(state().config.walls![0]!.x1).toBeCloseTo(2)
    act(() => state().updateWall(id, { lengthM: 80 }))
    expect(state().config.walls![0]!.x1).toBeCloseTo(2)
    expect(state().save()).toBe(true)
    expect(loadPersistedProject()).toEqual(state().config)
    const groundId = levelsOf(state().config).activeFloorId
    act(() => state().addFloor())
    expect(state().config.walls).toEqual([])
    act(() => state().switchFloor(groundId))
    act(() => state().undo())
    act(() => state().undo())
    act(() => state().undo())
    expect(state().config.walls ?? []).toEqual([])
    act(() => state().redo())
    expect(state().config.walls).toHaveLength(1)
    act(() => state().removeWall(id))
    expect(state().config.walls).toEqual([])
    act(() => state().undo())
    expect(state().config.walls).toHaveLength(1)
  })

  it('adds, edits, undoes and persists doors and windows in drawn walls', () => {
    expect(state().addWall({ x: -2, z: 0 }, { x: 2, z: 0 })).toEqual([])
    const wallId = state().config.walls![0]!.id
    expect(state().addWallOpening(wallId, 'door', 1)).toBe(true)
    expect(state().addWallOpening(wallId, 'window', 3)).toBe(true)
    const [door, window] = state().config.walls![0]!.openings!
    expect(door!.sillM).toBe(0)
    act(() => state().updateWallOpening(window!.id, { widthM: 1.4 }))
    expect(state().config.walls![0]!.openings![1]!.widthM).toBe(1.4)
    act(() => state().updateWallOpening(window!.id, { offsetM: 1.1 }))
    expect(state().config.walls![0]!.openings![1]!.offsetM).toBe(3)
    act(() => state().updateWall(wallId, { lengthM: 1 }))
    expect(state().config.walls![0]!.x1).toBeCloseTo(2)
    expect(state().save()).toBe(true)
    expect(loadPersistedProject()).toEqual(state().config)
    act(() => state().removeWallOpening(door!.id))
    expect(state().config.walls![0]!.openings).toHaveLength(1)
    act(() => state().undo())
    expect(state().config.walls![0]!.openings).toHaveLength(2)
  })

  it('applies, adjusts, undoes and persists an L footprint, and refuses it when unsupported content exists', () => {
    act(() => { state().setDimension('widthM', 8); state().setDimension('depthM', 6); state().setRoof({ type: 'gable' }) })
    act(() => state().setFootprint({ shape: 'l', at: 'ne', notchXM: 3, notchZM: 2 }))
    expect(state().config.footprint).toMatchObject({ shape: 'l', at: 'ne' })
    expect(state().config.roof.type).toBe('mono')
    expect(state().notice?.key).toBe('footprint.roofChanged')
    // Resizing refits the notch instead of leaving an invalid spec.
    act(() => state().setDimension('widthM', 4))
    expect(state().config.footprint!.notchXM).toBeLessThanOrEqual(4 - 1.2 + 1e-9)
    act(() => state().setDimension('widthM', 8))
    const groundId = levelsOf(state().config).activeFloorId
    act(() => state().addFloor())
    expect(state().config.footprint).toMatchObject({ shape: 'l' })
    act(() => state().switchFloor(groundId))
    expect(state().save()).toBe(true)
    expect(loadPersistedProject()).toEqual(state().config)
    act(() => state().setFootprint(null))
    expect(state().config.footprint).toBeUndefined()
    expect(levelsOf(state().config).floors.every((f) => !f.footprint)).toBe(true)
    act(() => state().undo())
    expect(state().config.footprint).toMatchObject({ shape: 'l' })
    act(() => state().setFootprint(null))
    act(() => state().addPartition('x', 0))
    act(() => state().setFootprint({ shape: 'l', at: 'ne', notchXM: 3, notchZM: 2 }))
    expect(state().config.footprint).toBeUndefined()
    expect(state().notice?.key).toBe('footprint.blocked.partitions')
  })

  it('removing a floor removes its stair connections and undo restores them', () => {
    const groundId = levelsOf(state().config).activeFloorId
    act(() => state().addFloor())
    const upperId = levelsOf(state().config).activeFloorId
    act(() => { state().switchFloor(groundId); state().addStair('u') })
    expect(state().config.building?.stairs).toHaveLength(1)
    act(() => state().removeFloor(upperId))
    expect(state().config.building?.stairs).toEqual([])
    act(() => state().undo())
    expect(state().config.building?.stairs).toHaveLength(1)
  })

  it('retains corrupted original bytes and blocks writes while recovery is pending', () => {
    const raw = '{unfinished original'
    window.localStorage.setItem(PROJECT_STORAGE_KEY, raw)
    loadPersistedProject()
    expect(window.localStorage.getItem(`${PROJECT_STORAGE_KEY}:recovery`)).toBe(raw)
    vi.useFakeTimers()
    act(() => useProjectStore.setState({ recoveryRequired: true }))
    act(() => state().setName('Unsaved'))
    vi.advanceTimersByTime(500)
    expect(state().save()).toBe(false)
    expect(window.localStorage.getItem(PROJECT_STORAGE_KEY)).toBe(raw)
    vi.useRealTimers()
  })

  it('blocks footprint reductions that would strand existing partitions', () => {
    act(() => state().addPartition('x', 1.8))
    act(() => state().setDimension('widthM', 2))
    expect(state().config.dimensions.widthM).toBe(5)
    expect(state().notice?.key).toBe('arch.resizeBlocked')
    expect(parseCabinConfig(state().config).ok).toBe(true)
  })

  it('does not mark a failed storage write as saved', () => {
    const before = state().lastSaved
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Quota exceeded') })
    expect(state().save()).toBe(false)
    expect(state().lastSaved).toBe(before)
    spy.mockRestore()
  })

  it('floor selector and interior controls update the actual editor data', async () => {
    const user = userEvent.setup()
    render(<><FloorManager /><InteriorTab /></>)
    await user.click(screen.getByRole('button', { name: '+ Aggiungi piano' }))
    expect(screen.getByRole('button', { name: 'Piano Primo' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Piano Terra' }))
    await user.click(screen.getByRole('button', { name: 'Scala a U' }))
    expect(state().config.building?.stairs).toHaveLength(1)
    expect(screen.getByRole('textbox', { name: 'Alzate' })).toHaveValue('16')
  })
})
