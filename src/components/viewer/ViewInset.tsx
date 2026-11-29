import { useThree } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import type { OrthographicCamera, PerspectiveCamera } from 'three'

/** Shifts the projection so the orbit target sits in the middle of the area not covered on the right. */
export function ViewInset({ right }: { right: number }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera | OrthographicCamera
  const { width, height } = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  useLayoutEffect(() => {
    if (right > 0) camera.setViewOffset(width, height, right / 2, 0, width, height)
    else camera.clearViewOffset()
    invalidate()
  }, [camera, right, width, height, invalidate])
  return null
}
