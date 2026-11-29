import type { Vec3 } from './walls'

export function measurementDistance(from: Vec3, to: Vec3, mode: 'direct' | 'horizontal' | 'vertical') {
  const x = to[0] - from[0]
  const y = to[1] - from[1]
  const z = to[2] - from[2]
  if (mode === 'horizontal') return Math.hypot(x, z)
  if (mode === 'vertical') return Math.abs(y)
  return Math.hypot(x, y, z)
}
