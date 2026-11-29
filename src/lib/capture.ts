/** The active 3D scene registers a function that returns a PNG data URL of the current frame. */
export interface ImageCaptureOptions {
  ratio: 'current' | 'square' | 'classic' | 'wide' | 'portrait'
  resolution: 'standard' | 'high' | '4k'
  transparent: boolean
  includeContext?: boolean
  includeGround?: boolean
  includeShadows?: boolean
  includeGuides?: boolean
}
let capture: ((options?: ImageCaptureOptions) => string) | null = null

export const registerCapture = (fn: ((options?: ImageCaptureOptions) => string) | null): void => {
  capture = fn
}

export function downloadScenePng(name: string, options?: ImageCaptureOptions): boolean {
  const url = captureScene(options)
  if (!url) return false
  downloadCapturedPng(name, url)
  return true
}

export function downloadCapturedPng(name: string, url: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = `casacasette-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'progetto'}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/** PNG data URL of the current 3D frame, or '' when no scene is mounted yet. */
export function captureScene(options?: ImageCaptureOptions): string {
  try {
    return capture?.(options) ?? ''
  } catch {
    return ''
  }
}
