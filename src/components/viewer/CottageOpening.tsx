import * as THREE from 'three'
import type { FrameFinish, GlassTint, WoodTone } from '@/domain/cabin/types'
import { frameMaterial, glassMaterial, handleMaterial, timberWallMaterial } from './materials'
import { HingedLeaf } from './HingedLeaf'

interface Props {
  isDoor: boolean
  grid: { cols: number; rows: number }
  /** Outer hole in wall-local coordinates. */
  u0: number
  u1: number
  v0: number
  v1: number
  thicknessM: number
  tone: WoodTone
  finish: FrameFinish
  glassTint: GlassTint
  /** Share of a door's height below the glazing (solid boards). */
  solidShare?: number
  /** Side against the other leaf of a double opening. */
  meetingEdge?: 'left' | 'right'
  showHandle?: boolean
  angle?: number
}

/** Joinery with glazing bars; the door also gets a boarded lower panel. Natural finish uses the wall timber. */
export function CottageOpening({ isDoor, grid, u0, u1, v0, v1, thicknessM: t, tone, finish, glassTint, solidShare = 0.4, meetingEdge, showHandle = true, angle = 0 }: Props) {
  const wood: THREE.Material = finish === 'natural' ? timberWallMaterial(tone, 'none') : frameMaterial(finish, 'normal')
  const w = u1 - u0
  const h = v1 - v0
  const cx = (u0 + u1) / 2
  const casing = 0.055
  const stile = isDoor ? (meetingEdge ? 0.077 : 0.095) : 0.05
  const glassBottom = isDoor ? v0 + Math.max(0.24, h * solidShare) : v0 + stile
  const glassTop = v1 - stile
  const gx0 = u0 + stile
  const gw = w - 2 * stile
  const gh = glassTop - glassBottom
  const boardHeight = (glassBottom - v0 - 0.24) / 5
  const handleX = meetingEdge === 'right' ? u1 - stile / 2 : u0 + stile / 2

  const part = (key: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, material: THREE.Material = wood) => (
    <mesh key={key} position={[x, y, z]} material={material} castShadow receiveShadow>
      <boxGeometry args={[sx, sy, sz]} />
    </mesh>
  )
  return (
    <group>
      {/* Casing laid over the wall around the opening. */}
      {meetingEdge !== 'left' && part('cl', u0, (v0 + v1) / 2, 0.012, casing, h, 0.024)}
      {meetingEdge !== 'right' && part('cr', u1, (v0 + v1) / 2, 0.012, casing, h, 0.024)}
      {part('ct', cx, v1, 0.014, w + (meetingEdge ? 0 : casing), casing, 0.028)}
      {!isDoor && part('sill', cx, v0, 0.03, w + 0.1, casing, 0.07)}
      <HingedLeaf x={meetingEdge === 'left' ? u1 : u0} z={isDoor ? 0.01 : -t - 0.01}
        radians={THREE.MathUtils.degToRad(angle) * (meetingEdge === 'left' ? -1 : 1) * (isDoor ? -1 : 1)}
        name="opening-leaf">
      {part('l', u0 + stile / 2, (v0 + v1) / 2, -t / 2, stile, h, t + 0.008)}
      {part('r', u1 - stile / 2, (v0 + v1) / 2, -t / 2, stile, h, t + 0.008)}
      {part('t', cx, v1 - stile / 2, -t / 2, gw, stile, t + 0.008)}
      {part('b', cx, (isDoor ? glassBottom - 0.05 : v0 + stile / 2), -t / 2, gw, isDoor ? 0.1 : stile, t + 0.008)}
      {isDoor && part('kick', cx, v0 + 0.07, -t / 2, gw, 0.14, t + 0.008)}
      {isDoor && boardHeight > 0 && Array.from({ length: 5 }, (_, i) => {
        const bottom = v0 + 0.14
        return part(`p${i}`, cx, bottom + boardHeight * (i + 0.5), -t / 2 - 0.004, gw, boardHeight, t * 0.7)
      })}
      <mesh position={[cx, glassBottom + gh / 2, -t / 2 - 0.008]} material={glassMaterial(glassTint)} renderOrder={2}>
        <boxGeometry args={[gw, gh, 0.006]} />
      </mesh>
      {Array.from({ length: grid.cols - 1 }, (_, i) => part(`m${i}`, gx0 + (gw / grid.cols) * (i + 1), glassBottom + gh / 2, -t / 2, 0.028, gh, t))}
      {Array.from({ length: grid.rows - 1 }, (_, i) => part(`n${i}`, cx, glassBottom + (gh / grid.rows) * (i + 1), -t / 2, gw, 0.028, t - 0.002))}
      {isDoor && showHandle && [1, -1].map((side) => (
        <group key={side} position={[handleX, v0 + Math.min(1, h * 0.48), -t / 2 + side * (t / 2 + 0.022)]}>
          <mesh material={handleMaterial()}><boxGeometry args={[0.03, 0.17, 0.012]} /></mesh>
          <mesh position={[meetingEdge === 'right' ? -0.045 : 0.045, 0.02, side * 0.02]} material={handleMaterial()} castShadow><boxGeometry args={[0.11, 0.018, 0.018]} /></mesh>
        </group>
      ))}
      </HingedLeaf>
    </group>
  )
}
