import type { CabinConfiguration } from '@/domain/cabin/types'
import type { Selection } from '@/store/projectStore'
import type { ViewPreset } from '@/store/viewerStore'

export interface Props {
  onReady?(): void
  cutaway?: boolean
  /** Presentation-only: spreads floors apart vertically; never changes project state. */
  exploded?: boolean
  /** Experimental first-person mode; orbit controls and selection are disabled while active. */
  walkthrough?: boolean
  isolatedFloorId?: string
  config: CabinConfiguration
  selection?: Selection
  onSelect?(selection: Selection): void
  onMoveOpening?(id: string, offsetM: number, sillHeightM?: number): void
  view?: ViewPreset
  viewNonce?: number
  showDimensions?: boolean
  showRoof?: boolean
  interactive?: boolean
  autoRotate?: boolean
}
