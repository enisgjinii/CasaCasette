import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { Vec3 } from '@/domain/geometry/walls'

export interface CalloutItem {
  id: string
  name: string
  value: string
  /** The point on the model the label describes. */
  anchor: Vec3
  /** Outward direction of its surface; the callout hides when that surface faces away. */
  normal?: Vec3
}

const SVG = 'http://www.w3.org/2000/svg'
const ROW_PX = 30
const MARGIN_PX = 46
const EDGE_PX = 10

/**
 * Labels in two columns outside the building, each tied to its anchor dot by a leader line.
 * Laid out in screen space every rendered frame, so they never overlap while the view turns.
 */
export function CalloutLayer({ items, box, insetRight = 0 }: {
  items: CalloutItem[]
  /** Model bounds the labels must stay clear of. */
  box: { min: Vec3; max: Vec3 }
  insetRight?: number
}) {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  const nodes = useRef(new Map<string, { label: HTMLSpanElement; line: SVGPolylineElement; dot: SVGCircleElement }>())

  useEffect(() => {
    const host = gl.domElement.parentElement
    if (!host) return
    const layer = document.createElement('div')
    layer.className = 'callout-layer'
    const svg = document.createElementNS(SVG, 'svg')
    layer.appendChild(svg)
    const map = nodes.current
    for (const item of items) {
      const label = document.createElement('span')
      label.className = 'dim-label dim-callout'
      const name = document.createElement('span')
      name.className = 'dim-name'
      name.textContent = item.name
      label.append(name, item.value)
      const line = document.createElementNS(SVG, 'polyline')
      const dot = document.createElementNS(SVG, 'circle')
      dot.setAttribute('r', '4')
      svg.append(line, dot)
      layer.appendChild(label)
      map.set(item.id, { label, line, dot })
    }
    host.appendChild(layer)
    invalidate()
    return () => {
      layer.remove()
      map.clear()
    }
  }, [gl, items, invalidate])

  useFrame(({ camera, size }) => {
    const toScreen = (p: THREE.Vector3) => {
      const v = p.project(camera)
      return { x: (v.x * 0.5 + 0.5) * size.width, y: (-v.y * 0.5 + 0.5) * size.height, behind: v.z > 1 }
    }
    let left = Infinity
    let right = -Infinity
    for (const x of [box.min[0], box.max[0]])
      for (const y of [box.min[1], box.max[1]])
        for (const z of [box.min[2], box.max[2]]) {
          const p = toScreen(new THREE.Vector3(x, y, z))
          left = Math.min(left, p.x)
          right = Math.max(right, p.x)
        }
    const middle = (left + right) / 2

    const placed: { side: -1 | 1; x: number; y: number; node: NonNullable<ReturnType<typeof nodes.current.get>> }[] = []
    for (const item of items) {
      const node = nodes.current.get(item.id)
      if (!node) continue
      const anchor = new THREE.Vector3(...item.anchor)
      const away = item.normal && new THREE.Vector3(...item.normal).dot(camera.position.clone().sub(anchor)) <= 0
      const p = toScreen(anchor)
      const hidden = Boolean(away) || p.behind
      for (const el of [node.label, node.line, node.dot]) el.style.display = hidden ? 'none' : ''
      if (!hidden) placed.push({ side: p.x < middle ? -1 : 1, x: p.x, y: p.y, node })
    }

    for (const side of [-1, 1] as const) {
      const column = placed.filter((p) => p.side === side).sort((a, b) => a.y - b.y)
      let previous = 70
      for (const { x, y, node } of column) {
        const width = node.label.offsetWidth
        const rowY = Math.min(size.height - 70, Math.max(y, previous + ROW_PX))
        previous = rowY
        // Outer end of the label, kept on screen and clear of the panels on the right.
        const inner = side < 0
          ? Math.max(EDGE_PX + width, left - MARGIN_PX)
          : Math.min(size.width - insetRight - EDGE_PX - width, right + MARGIN_PX)
        node.label.style.transform = `translate(${side < 0 ? inner - width : inner}px, ${rowY - node.label.offsetHeight / 2}px)`
        node.line.setAttribute('points', `${x},${y} ${inner - side * 18},${rowY} ${inner},${rowY}`)
        node.dot.setAttribute('cx', String(x))
        node.dot.setAttribute('cy', String(y))
      }
    }
  })

  return null
}
