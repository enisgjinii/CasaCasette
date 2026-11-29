import { presetOf } from '@/data/openingCatalog'
import type { Opening } from '@/domain/cabin/types'

/** Only the procedural assemblies with separate leaves have a known hinge. */
export function hasOpeningSwing(opening: Opening) {
  const preset = presetOf(opening.variant)
  return opening.variant === 'door-stable' || (!!preset.grid && !preset.model && opening.variant !== 'window-sidelight')
}

export function openingSwingKey(projectId: string, opening: Opening, leaf?: 'lower') {
  const identity = [projectId, opening.id, opening.variant]
  return JSON.stringify(leaf ? [...identity, leaf] : identity)
}

export function openingSwingKeys(projectId: string, opening: Opening) {
  const primary = openingSwingKey(projectId, opening)
  return opening.variant === 'door-stable' ? [primary, openingSwingKey(projectId, opening, 'lower')] : [primary]
}
