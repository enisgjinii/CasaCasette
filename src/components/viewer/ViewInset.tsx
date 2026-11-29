import { useThree } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import type { OrthographicCamera, PerspectiveCamera } from 'three'
import { GUIDE_LAYER, viewportSpace } from './viewportSpace'

/** Shifts the projection so the orbit target sits in the middle of the area not covered on the right. */
export function ViewInset({ right, compactChrome }: { right: number; compactChrome: boolean }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera | OrthographicCamera
  const { width, height } = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const { top, bottom } = viewportSpace(width, height, right, compactChrome)
  useLayoutEffect(() => {
    camera.layers.enable(GUIDE_LAYER)
    if ((right > 0 || top > 0) && width > 0 && height > 0) camera.setViewOffset(width, height, right / 2, (bottom - top) / 2, width, height)
    else camera.clearViewOffset()
    invalidate()
  }, [camera, right, top, bottom, width, height, invalidate])
  return null
}
