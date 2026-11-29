import type { CabinConfiguration } from '@/domain/cabin/types'

type Extension = NonNullable<CabinConfiguration['extension']>
type Point = [number, number, number]
export interface DeckPiece {
  position: Point
  size: Point
}

const RIM_WIDTH = 0.06
const RIM_DEPTH = 0.18
export const LOG_POST_WIDTH = 0.085
export const LOG_CAP_WIDTH = 0.13

export function logRailingPlan(u0: number, u1: number, depth: number, entryGap: number) {
  const left = u0 + LOG_POST_WIDTH / 2
  const right = u1 - LOG_POST_WIDTH / 2
  const front = depth - LOG_POST_WIDTH / 2
  const gap = Math.min(Math.max(0, entryGap), Math.max(0, right - left - 0.4))
  const middle = (left + right) / 2
  const entryLeft = middle - (gap + LOG_POST_WIDTH) / 2
  const entryRight = middle + (gap + LOG_POST_WIDTH) / 2
  const frontPosts = gap > 0 ? [left, right, entryLeft, entryRight] : [left, right]
  const frontRuns: [number, number][] = gap > 0 ? [[left, entryLeft], [entryRight, right]] : [[left, right]]
  const capRuns: [number, number][] = gap > 0 ? [[u0, middle - gap / 2], [middle + gap / 2, u1]] : [[u0, u1]]
  return { left, right, front, frontPosts, frontRuns, capRuns, sideCapEnd: front - LOG_CAP_WIDTH / 2 }
}

/** One continuous front rim, with both side rims butted into its back face. */
export function deckPieces(ext: Extension, groundY: number) {
  const { widthM, depthM, offsetM, deckElevationM, deckThicknessM } = ext
  const centreX = offsetM + widthM / 2
  const deck: DeckPiece = {
    position: [centreX, deckElevationM + deckThicknessM / 2, depthM / 2],
    size: [widthM, deckThicknessM, depthM],
  }
  const rimHeight = Math.min(RIM_DEPTH, deckElevationM - groundY)
  const width = Math.min(RIM_WIDTH, widthM / 2, depthM / 2)
  const y = deckElevationM - rimHeight / 2
  const rim: DeckPiece[] = rimHeight > 0 ? [
    { position: [centreX, y, depthM - width / 2], size: [widthM, rimHeight, width] },
    { position: [offsetM + width / 2, y, (depthM - width) / 2], size: [width, rimHeight, depthM - width] },
    { position: [offsetM + widthM - width / 2, y, (depthM - width) / 2], size: [width, rimHeight, depthM - width] },
  ] : []
  return { deck, rim }
}
