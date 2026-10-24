import { EXTENSION_LIMITS } from '@/data/limits'
import { wallLength } from '@/domain/geometry/walls'
import type { CabinConfiguration, ExtensionConfig } from './types'

export type ExtensionEditMode = 'move' | 'left' | 'right' | 'far' | 'left-far' | 'right-far'

export interface ExtensionEdit {
  offsetM: number
  widthM: number
  depthM: number
}

const clampN = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/**
 * Applies a pointer delta (in the wall's local frame: `du` along the wall, `dd` outward) to an
 * extension snapshot. Handles keep the opposite edge pinned; everything is clamped to the same
 * limits used by `clampExtension`.
 */
export function editExtension(cfg: CabinConfiguration, ext: ExtensionConfig, mode: ExtensionEditMode, du: number, dd: number): ExtensionEdit {
  const lim = EXTENSION_LIMITS
  const wallLen = wallLength(cfg, ext.wall)
  const minW = lim.widthM.min
  const maxW = Math.min(lim.widthM.max, wallLen)
  const minD = lim.depthM.min
  const maxD = lim.depthM.max

  if (mode === 'move') {
    return {
      offsetM: clampN(ext.offsetM + du, 0, Math.max(0, wallLen - ext.widthM)),
      widthM: ext.widthM,
      depthM: clampN(ext.depthM + dd, minD, maxD),
    }
  }

  const resizesNear = mode === 'left' || mode === 'left-far'
  const resizesFar = mode === 'far' || mode === 'left-far' || mode === 'right-far'
  let offsetM = ext.offsetM
  let widthM: number

  if (resizesNear) {
    // Near edge follows the pointer, the far end stays pinned.
    const delta = clampN(du, Math.max(-ext.offsetM, ext.widthM - maxW), ext.widthM - minW)
    offsetM = ext.offsetM + delta
    widthM = ext.widthM - delta
  } else {
    // Far edge follows the pointer, the near edge stays pinned.
    const maxWidth = Math.min(maxW, wallLen - ext.offsetM)
    widthM = ext.widthM + clampN(du, minW - ext.widthM, maxWidth - ext.widthM)
  }

  return { offsetM, widthM, depthM: resizesFar ? clampN(ext.depthM + dd, minD, maxD) : ext.depthM }
}
