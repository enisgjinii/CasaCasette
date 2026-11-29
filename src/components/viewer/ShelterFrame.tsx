import { Euler, Vector3 } from 'three'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { carportFrame, sidePorchFrame } from '@/domain/geometry/shelter'
import { GROUND_Y } from './Ground'
import { timberWallMaterial } from './materials'

export function ShelterFrame({ config, attached = false, porch = false }: { config: CabinConfiguration; attached?: boolean; porch?: boolean }) {
  const { posts, beams, rafters } = porch ? sidePorchFrame(config) : carportFrame(config)
  const timber = timberWallMaterial(config.finishes.woodTone, 'none')
  return <group name={porch ? 'side-porch-frame' : 'carport-frame'}>
    {posts.filter((post) => !attached || post.x > 0).map(({ x, z, size, height }) => <mesh key={`${x}:${z}`} position={[x, (height + GROUND_Y) / 2, z]} material={timber} castShadow receiveShadow>
      <boxGeometry args={[size, height - GROUND_Y, size]} />
    </mesh>)}
    {[...beams, ...rafters].map(({ from, to, width, depth }, index) => {
      const a = new Vector3(...from)
      const b = new Vector3(...to)
      const axis = b.clone().sub(a)
      const yaw = Math.atan2(axis.x, axis.z)
      const tilt = -Math.atan2(axis.y, Math.hypot(axis.x, axis.z))
      return <mesh key={index} position={a.lerp(b, 0.5)} rotation={new Euler(tilt, yaw, 0, 'YXZ')} material={timber} castShadow receiveShadow>
        <boxGeometry args={[width, depth, axis.length()]} />
      </mesh>
    })}
  </group>
}
