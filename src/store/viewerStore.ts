import { create } from 'zustand'

/** `plan` = 2D floor plan editor, `3d` = orbit view of the model. */
export type ViewMode = 'plan' | '3d'
export type ViewPreset = 'iso' | 'catalogue' | 'top' | 'front' | 'back' | 'left' | 'right' | 'interior'
export type InspectorTab = 'structure' | 'elements' | 'finishes' | 'extension' | 'interior'
export type ZoomKind = 'in' | 'out' | 'fit' | 'fit-building' | 'focus'
export type Projection = 'perspective' | 'orthographic'
export type SceneEnvironment = 'garden' | 'studio' | 'evening'
export interface ScenePresentation { environment: SceneEnvironment; shadows: boolean; exposure: number }
export const DEFAULT_SCENE_PRESENTATION: ScenePresentation = { environment: 'garden', shadows: true, exposure: 0.95 }

export interface PlanViewport {
  /** Pixels per centimetre. */
  s: number
  /** Screen offset (px) of the plan origin (outer top-left corner of the cabin). */
  x: number
  y: number
}

interface ViewerState {
  viewportTool: 'select' | 'move' | 'rotate' | 'pan'
  setViewportTool(tool: ViewerState['viewportTool']): void
  planTool: 'select' | 'partition-x' | 'partition-z' | 'wall' | 'wall-door' | 'wall-window'
  cutaway: boolean
  setCutaway(value: boolean): void
  isolateFloor: boolean
  exploded: boolean
  /** Experimental first-person mode. */
  walkthrough: boolean
  setWalkthrough(value: boolean): void
  setExploded(value: boolean): void
  setPlanTool(tool: ViewerState['planTool']): void
  setIsolateFloor(value: boolean): void
  mode: ViewMode
  view: ViewPreset
  projection: Projection
  orbitDirection: [number, number, number] | null
  setProjection(value: Projection): void
  presentation: ScenePresentation
  setPresentation(value: ScenePresentation): void
  setOrbitDirection(direction: [number, number, number]): void
  /** Incremented on every view change so re-selecting a preset re-frames the camera. */
  viewNonce: number
  showDimensions: boolean
  /** Adds wall height, roof slope and pitch to the three main measurements. */
  detailedDimensions: boolean
  toggleDetailedDimensions(): void
  showRoof: boolean
  /** Illustrative objects (vehicles, animals, furniture) around catalogue products. */
  showContext: boolean
  showGrid: boolean
  /** Internal (demo) view showing costs and commercial margin. */
  showCosts: boolean
  inspectorOpen: boolean
  priceOpen: boolean
  tab: InspectorTab
  zoom: { kind: ZoomKind; nonce: number }
  planViewport: PlanViewport | null
  catalogOpen: boolean
  toast: string | null
  setCatalogOpen(open: boolean): void
  setToast(message: string | null): void
  setMode(mode: ViewMode): void
  setView(view: ViewPreset): void
  toggle(key: 'showContext' | 'showDimensions' | 'showRoof' | 'showGrid' | 'inspectorOpen' | 'priceOpen'): void
  setShowCosts(show: boolean): void
  setTab(tab: InspectorTab): void
  requestZoom(kind: ZoomKind): void
  /** Interface and build-up animations; remembered in this browser. */
  animations: boolean
  toggleAnimations(): void
  setPlanViewport(v: PlanViewport | null): void
}

const MOTION_KEY = 'casa.motion'
const CONTEXT_KEY = 'casa.context'
const readMotion = () => {
  try { return window.localStorage.getItem(MOTION_KEY) !== 'off' } catch { return true }
}
const readContext = () => {
  try { return window.localStorage.getItem(CONTEXT_KEY) !== 'off' } catch { return true }
}

export const useViewerStore = create<ViewerState>((set) => ({
  viewportTool: 'select',
  setViewportTool: (viewportTool) => set({ viewportTool }),
  planTool: 'select',
  cutaway: false,
  setCutaway: (cutaway) => set({ cutaway }),
  isolateFloor: false,
  exploded: false,
  walkthrough: false,
  setWalkthrough: (walkthrough) => set((s) => ({ walkthrough, ...(walkthrough ? { mode: '3d' as const, exploded: false, isolateFloor: false } : { viewNonce: s.viewNonce + 1 }) })),
  setExploded: (exploded) => set({ exploded }),
  setPlanTool: (planTool) => set((s) => ({ planTool, mode: planTool === 'select' ? s.mode : 'plan', ...(planTool === 'select' ? {} : { walkthrough: false }) })),
  setIsolateFloor: (isolateFloor) => set({ isolateFloor }),
  mode: 'plan',
  view: 'iso',
  projection: 'perspective',
  presentation: DEFAULT_SCENE_PRESENTATION,
  setPresentation: (presentation) => set({ presentation }),
  orbitDirection: null,
  setProjection: (projection) => set({ projection }),
  setOrbitDirection: (orbitDirection) => set((s) => ({ mode: '3d', view: 'iso', orbitDirection, viewNonce: s.viewNonce + 1 })),
  viewNonce: 0,
  showDimensions: true,
  detailedDimensions: false,
  // Asking for detail also switches measurements on if they were hidden.
  toggleDetailedDimensions: () => set((s) => ({ detailedDimensions: !(s.detailedDimensions && s.showDimensions), showDimensions: true })),
  showRoof: true,
  showContext: readContext(),
  showGrid: true,
  showCosts: false,
  inspectorOpen: true,
  priceOpen: false,
  tab: 'structure',
  zoom: { kind: 'fit', nonce: 0 },
  planViewport: null,
  catalogOpen: false,
  toast: null,
  setCatalogOpen: (catalogOpen) => set({ catalogOpen }),
  setToast: (toast) => set({ toast }),
  setMode: (mode) => set(mode === 'plan' ? { mode, walkthrough: false } : { mode }),
  setView: (view) => set((s) => ({
    mode: '3d', view, orbitDirection: null, viewNonce: s.viewNonce + 1,
    projection: view === 'iso' || view === 'catalogue' || view === 'interior' ? 'perspective' : 'orthographic',
  })),
  toggle: (key) => set((s) => {
    const value = !s[key]
    if (key === 'showContext') {
      try { window.localStorage.setItem(CONTEXT_KEY, value ? 'on' : 'off') } catch { /* preference stays for this visit */ }
    }
    return { [key]: value }
  }),
  setShowCosts: (showCosts) => set({ showCosts }),
  setTab: (tab) => set({ tab }),
  requestZoom: (kind) => set((s) => ({ zoom: { kind, nonce: s.zoom.nonce + 1 } })),
  setPlanViewport: (planViewport) => set({ planViewport }),
  animations: readMotion(),
  toggleAnimations: () => set((s) => {
    try { window.localStorage.setItem(MOTION_KEY, s.animations ? 'off' : 'on') } catch { /* preference stays for this visit */ }
    return { animations: !s.animations }
  }),
}))
