import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import { useModelStatus } from '@/store/modelStatusStore'

/** Capture only after loaders settle and the camera has stopped changing across rendered frames. */
export function SceneReadiness({ revision, onReady }: { revision: unknown; onReady?: () => void }) {
  const invalidate = useThree((s) => s.invalidate)
  const progress = useRef({ last: '', stable: 0, done: false })
  useEffect(() => { progress.current = { last: '', stable: 0, done: false }; invalidate() }, [revision, onReady, invalidate])
  useFrame(({ camera, scene }) => {
    if (!onReady || progress.current.done) return
    const state = progress.current
    const key = [...camera.position.toArray(), ...camera.quaternion.toArray()].map((n) => n.toFixed(5)).join(',')
    if (useProgress.getState().active || useModelStatus.getState().pending > 0 || scene.userData.assembling || key !== state.last) state.stable = 0
    else state.stable++
    state.last = key
    if (state.stable >= 3) { state.done = true; onReady() }
    else invalidate()
  })
  return null
}
