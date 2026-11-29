import type { CabinConfiguration } from '@/domain/cabin/types'
import type { Selection } from '@/store/projectStore'
import type { SceneLayer, ViewPreset } from '@/store/viewerStore'

export interface Props {
  onReady?(): void
  cutaway?: boolean
  /** Presentation-only: spreads floors apart vertically; never changes project state. */
  explosion?: number
  /** Experimental first-person mode; orbit controls and selection are disabled while active. */
  walkthrough?: boolean
  isolatedFloorId?: string
  config: CabinConfiguration
  hiddenLayers?: Partial<Record<SceneLayer, boolean>>
  selection?: Selection
  onSelect?(selection: Selection): void
  onMoveOpening?(id: string, offsetM: number, sillHeightM?: number): void
  view?: ViewPreset
  viewNonce?: number
  showDimensions?: boolean
  detailedDimensions?: boolean
  showRoof?: boolean
  interactive?: boolean
  autoRotate?: boolean
  /** Presentation lighting and framing for the landing page viewer. */
  showcase?: boolean
  /** Pixels on the right covered by floating UI; the view is re-centred in the remaining area. */
  insetRight?: number
  /** Active construction playback, with controls in the editor. */
  assembly?: { onTimeline(timeline: GSAPTimeline | null): void }
}
