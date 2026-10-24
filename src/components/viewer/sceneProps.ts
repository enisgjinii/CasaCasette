import type { CabinConfiguration } from '@/domain/cabin/types'
import type { Selection } from '@/store/projectStore'
import type { ViewPreset } from '@/store/viewerStore'

export interface Props {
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
