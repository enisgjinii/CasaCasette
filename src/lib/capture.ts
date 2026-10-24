/** The active 3D scene registers a function that returns a PNG data URL of the current frame. */
let capture: (() => string) | null = null

export const registerCapture = (fn: (() => string) | null): void => {
  capture = fn
}

export function downloadScenePng(name: string): boolean {
  const url = capture?.()
  if (!url) return false
  const a = document.createElement('a')
  a.href = url
  a.download = `casacasette-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'progetto'}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
  return true
}

/** PNG data URL of the current 3D frame, or '' when no scene is mounted yet. */
export function captureScene(): string {
  try {
    return capture?.() ?? ''
  } catch {
    return ''
  }
}
