import { create } from 'zustand'
import type { StairDirection } from '@/domain/building/walkthrough'

/** Live walkthrough state shared between the 3D rig (writes) and the HUD (reads). */
interface WalkState {
  stair: StairDirection | null
  floorId: string | null
  /** Incremented by the HUD button; the rig performs the transition. */
  stairNonce: number
  setStair(stair: StairDirection | null): void
  setFloorId(id: string | null): void
  requestStair(): void
}

export const useWalkStore = create<WalkState>((set) => ({
  stair: null,
  floorId: null,
  stairNonce: 0,
  setStair: (stair) => set({ stair }),
  setFloorId: (floorId) => set({ floorId }),
  requestStair: () => set((s) => ({ stairNonce: s.stairNonce + 1 })),
}))
