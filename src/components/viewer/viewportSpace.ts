/** Space covered by the phone header and viewer dock, in canvas pixels. */
export function viewportSpace(width: number, height: number, right: number, compactChrome: boolean) {
  const phone = compactChrome && width < 640
  const top = phone ? Math.min(156, height * 0.38) : 0
  const bottom = phone ? Math.min(56, height * 0.15) : 0
  return {
    top, bottom,
    width: Math.max(1, width - right),
    height: Math.max(1, height - top - bottom),
  }
}
/** Guides render on the main camera but are excluded from contact-shadow depth passes. */
export const GUIDE_LAYER = 1

