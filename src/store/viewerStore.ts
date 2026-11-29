import { create } from 'zustand'
import type { CameraPose } from '@/lib/cameraBookmarks'

/** `plan` = 2D floor plan editor, `3d` = orbit view of the model. */
export type ViewMode = 'plan' | '3d'
export type ViewPreset = 'iso' | 'catalogue' | 'top' | 'front' | 'back' | 'left' | 'right' | 'interior'
export type InspectorTab = 'structure' | 'elements' | 'finishes' | 'extension' | 'interior'
export type ZoomKind = 'in' | 'out' | 'fit' | 'fit-building' | 'focus'
export type Projection = 'perspective' | 'orthographic'
export type RotationSnap = '0' | '5' | '15' | '45' | '90'
export type TranslationSnap = '0' | '1' | '5' | '10' | '25'
export type SectionAxis = 'off' | 'width' | 'depth' | 'height'
export type SceneLayer = 'structure' | 'floor' | 'walls' | 'openings' | 'interior' | 'furniture' | 'extension' | 'ground' | 'environment'
export type InspectionPoint = [number, number, number]
export type MeasurementMode = 'direct' | 'horizontal' | 'vertical'
export interface InspectionMeasurement { id: number; from: InspectionPoint; to: InspectionPoint }
export type SceneEnvironment = 'garden' | 'studio'
export interface ScenePresentation {
  environment: SceneEnvironment
  time: 'day' | 'evening' | 'night'
  interior: 'off' | 'warm' | 'neutral'
  shadows: boolean
  exposure: number
  azimuth: number
  elevation: number
  sunlight: number
  ambientLight: number
  interiorBrightness: number
}
export const DEFAULT_SCENE_PRESENTATION: ScenePresentation = {
  environment: 'garden', time: 'day', interior: 'off', shadows: true, exposure: 0.95, azimuth: 41, elevation: 44, sunlight: 100,
  ambientLight: 100, interiorBrightness: 100,
}

export interface PlanViewport {
  /** Pixels per centimetre. */
  s: number
  /** Screen offset (px) of the plan origin (outer top-left corner of the cabin). */
  x: number
  y: number
}

interface ViewerState {
  presenting: boolean
  setPresenting(value: boolean): void
  turntable: boolean
  setTurntable(value: boolean): void
  turntableSpeed: number
  setTurntableSpeed(value: number): void
  cameraRecall: { pose: CameraPose; nonce: number } | null
  recallCamera(pose: CameraPose): void
  openingAngles: Record<string, number>
  setOpeningAngles(keys: readonly string[], degrees: number): void
  rotationSnap: RotationSnap
  setRotationSnap(value: RotationSnap): void
  translationSnap: TranslationSnap
  setTranslationSnap(value: TranslationSnap): void
  section: { axis: SectionAxis; position: number; inverted: boolean }
  setSection(value: Partial<ViewerState['section']>): void
  measuring: boolean
  measurementMode: MeasurementMode
  setMeasurementMode(value: MeasurementMode): void
  showMeasurements: boolean
  setMeasuring(value: boolean): void
  measurements: { projectId: string; start?: InspectionPoint; lines: InspectionMeasurement[] }
  pickMeasurement(projectId: string, point: InspectionPoint): void
  clearMeasurements(id?: number): void
  hiddenLayers: Partial<Record<SceneLayer, boolean>>
  setLayerVisible(layer: SceneLayer, visible: boolean): void
  viewportTool: 'select' | 'move' | 'rotate' | 'pan'
  setViewportTool(tool: ViewerState['viewportTool']): void
  planTool: 'select' | 'partition-x' | 'partition-z' | 'wall' | 'wall-door' | 'wall-window'
  cutaway: boolean
  setCutaway(value: boolean): void
  isolateFloor: boolean
  explosion: number
  /** Experimental first-person mode. */
  walkthrough: boolean
  setWalkthrough(value: boolean): void
  setExplosion(value: number): void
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
  /** The saved choice; isolating a layer changes only `showContext`. */
  contextPreference: boolean
  /** Drops temporary inspection state when another design is opened or the project is reset. */
  resetInspection(): void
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
  presenting: false,
  setPresenting: (presenting) => set({ presenting, turntable: false }),
  turntable: false,
  setTurntable: (turntable) => set({ turntable }),
  turntableSpeed: 0.7,
  setTurntableSpeed: (turntableSpeed) => set({ turntableSpeed }),
  cameraRecall: null,
  recallCamera: (pose) => set((s) => ({
    projection: pose.projection, turntable: false, cameraRecall: { pose, nonce: (s.cameraRecall?.nonce ?? 0) + 1 },
  })),
  openingAngles: {},
  rotationSnap: '90',
  setRotationSnap: (rotationSnap) => set({ rotationSnap }),
  translationSnap: '5',
  setTranslationSnap: (translationSnap) => set({ translationSnap }),
  section: { axis: 'off', position: 50, inverted: false },
  setSection: (value) => set((state) => ({ section: { ...state.section, ...value },
    ...(value.axis && value.axis !== 'off' ? { explosion: 0 } : {}) })),
  measuring: false,
  measurementMode: 'direct',
  setMeasurementMode: (measurementMode) => set({ measurementMode }),
  showMeasurements: true,
  setMeasuring: (measuring) => set((state) => ({ measuring, measurements: { ...state.measurements, start: undefined },
    ...(measuring ? { explosion: 0, showMeasurements: true } : {}) })),
  measurements: { projectId: '', lines: [] },
  pickMeasurement: (projectId, point) => set((state) => {
    const current = state.measurements.projectId === projectId ? state.measurements : { projectId, lines: [] }
    if (!current.start) return { measurements: { ...current, start: point } }
    if (Math.hypot(...point.map((value, index) => value - current.start![index]!)) < 0.001) return state
    const id = (current.lines.at(-1)?.id ?? 0) + 1
    return { measurements: { projectId, lines: [...current.lines.slice(-19), { id, from: current.start, to: point }] } }
  }),
  clearMeasurements: (id) => set((state) => ({
    measurements: id === undefined ? { projectId: state.measurements.projectId, lines: [] }
      : { ...state.measurements, lines: state.measurements.lines.filter((line) => line.id !== id) },
  })),
  hiddenLayers: {},
  setLayerVisible: (layer, visible) => set((state) => ({ hiddenLayers: { ...state.hiddenLayers, [layer]: !visible } })),
  setOpeningAngles: (keys, degrees) => set((state) => {
    const openingAngles = { ...state.openingAngles }
    for (const key of keys) {
      if (degrees > 0) openingAngles[key] = Math.min(90, degrees)
      else delete openingAngles[key]
    }
    return { openingAngles }
  }),
  viewportTool: 'select',
  setViewportTool: (viewportTool) => set({ viewportTool }),
  planTool: 'select',
  cutaway: false,
  setCutaway: (cutaway) => set({ cutaway }),
  isolateFloor: false,
  explosion: 0,
  walkthrough: false,
  setWalkthrough: (walkthrough) => set((s) => ({ walkthrough, ...(walkthrough ? { mode: '3d' as const, explosion: 0, isolateFloor: false } : { viewNonce: s.viewNonce + 1 }) })),
  setExplosion: (explosion) => set((state) => ({ explosion: Math.min(100, Math.max(0, explosion)),
    ...(explosion > 0 ? { measuring: false, section: { ...state.section, axis: 'off' as const }, measurements: { ...state.measurements, start: undefined } } : {}) })),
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
  contextPreference: readContext(),
  resetInspection: () => set((s) => ({
    hiddenLayers: {}, section: { axis: 'off', position: 50, inverted: false }, measuring: false, explosion: 0, showRoof: true,
    showContext: s.contextPreference, openingAngles: {}, measurements: { projectId: '', lines: [] },
  })),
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
      return { showContext: value, contextPreference: value }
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
