import { carportFrame, caravanShelter, sidePorchFrame } from '@/domain/geometry/shelter'
import { frontRoofOverhang, leftPorchWidth, rearRoofOverhang } from '@/domain/geometry/roofs'
import type { BuildingFloor, CabinConfiguration } from '@/domain/cabin/types'
import { floorConfig, levelsOf } from './levels'
import { planPoint } from '@/domain/geometry/plan'
import { roomDeckArea, roomLabelPoint, stairGeometry } from './stairs'

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!)

/** Standalone SVG: all project text is escaped; dimensions and holes use the same domain geometry as the editor. */
export function floorPlanSvg(config: CabinConfiguration, floor: BuildingFloor, title: string, disclaimer: string): string {
  const cfg = floorConfig(config, floor, floor.id === levelsOf(config).floors.at(-1)?.id)
  const w = floor.dimensions.widthM, d = floor.dimensions.depthM, t = floor.wallThicknessMm / 1000
  const line = (x0: number, z0: number, x1: number, z1: number, color = '#555', thickness = 0.015) => `<line x1="${x0}" y1="${z0}" x2="${x1}" y2="${z1}" stroke="${color}" stroke-width="${thickness}" />`
  const rect = (x: number, z: number, width: number, depth: number, fill: string, stroke = 'none') => `<rect x="${x}" y="${z}" width="${width}" height="${depth}" fill="${fill}" stroke="${stroke}" stroke-width="0.012" />`
  const text = (x: number, z: number, content: string, size = 0.14) => `<text x="${x}" y="${z}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${size}" fill="#222">${escape(content)}</text>`
  const rooms = (floor.rooms ?? []).map((r) => rect(r.x0 + w / 2, r.z0 + d / 2, Math.max(0, r.x1 - r.x0), Math.max(0, r.z1 - r.z0), r.material === 'tile' ? '#d8d6cf' : r.material === 'concrete' ? '#aaa9a3' : '#eddbc0') + text(roomLabelPoint(config, floor.id, r)[0] + w / 2, roomLabelPoint(config, floor.id, r)[1] + d / 2, `${r.name} · ${roomDeckArea(config, floor.id, r).toFixed(2)} m²`)).join('')
  const walls = (floor.partitions ?? []).map((p) => {
    const vertical = p.axis === 'x'
    const x = p.positionM + w / 2, z = p.positionM + d / 2
    let result = vertical ? line(x, t, x, d - t, '#777', p.thicknessM) : line(t, z, w - t, z, '#777', p.thicknessM)
    if (p.door) {
      const at = p.door.positionM + (vertical ? d : w) / 2
      result += vertical ? line(x, at - p.door.widthM / 2, x, at + p.door.widthM / 2, '#fff', p.thicknessM + 0.02) : line(at - p.door.widthM / 2, z, at + p.door.widthM / 2, z, '#fff', p.thicknessM + 0.02)
    }
    return result
  }).join('')
  const drawn = (floor.walls ?? []).map((dw) => line(dw.x0 + w / 2, dw.z0 + d / 2, dw.x1 + w / 2, dw.z1 + d / 2, '#777', dw.thicknessM)).join('')
  const openings = floor.openings.map((o) => {
    const a = planPoint(cfg, o.wall, o.offsetM), b = planPoint(cfg, o.wall, o.offsetM + o.widthM)
    return line(a[0], a[1], b[0], b[1], '#fff', t * 2 + 0.02) + line(a[0], a[1], b[0], b[1], o.kind === 'door' ? '#9b6a37' : '#5d9ab8', 0.025)
  }).join('')
  const stairs = (levelsOf(config).stairs ?? []).filter((s) => s.fromFloorId === floor.id || s.toFloorId === floor.id).map((s) => {
    const g = stairGeometry(config, s)
    return rect(g.opening.x0 + w / 2, g.opening.z0 + d / 2, g.opening.x1 - g.opening.x0, g.opening.z1 - g.opening.z0, '#fff', g.errors.length ? '#c33' : '#555') + g.boxes.map((b) => rect(b.x0 + w / 2, b.z0 + d / 2, b.x1 - b.x0, b.z1 - b.z0, '#c8b597', '#777')).join('')
  }).join('')
  const annex = caravanShelter(cfg)
  const shell = cfg.carport
    ? rect(-cfg.roof.overhangM, -cfg.roof.overhangM, w + 2 * cfg.roof.overhangM, d + 2 * cfg.roof.overhangM, 'none', '#555')
      + carportFrame(cfg).posts.map(({ x, z, size }) => rect(w / 2 + x - size / 2, d / 2 + z - size / 2, size, size, '#c8b597', '#555')).join('')
    : rect(0, 0, w, d, '#f6eee1', '#333') + rooms
      + line(t / 2, 0, t / 2, d, '#888', t) + line(w - t / 2, 0, w - t / 2, d, '#888', t)
      + line(0, t / 2, w, t / 2, '#888', t) + line(0, d - t / 2, w, d - t / 2, '#888', t)
  const bay = annex ? rect(w, -cfg.roof.overhangM, annex.bay.dimensions.widthM + cfg.roof.overhangM, d + 2 * cfg.roof.overhangM, 'none', '#555')
    + carportFrame(annex.bay).posts.filter((post) => post.x > 0).map((post) => rect(w / 2 + annex.x + post.x - post.size / 2, d / 2 + post.z - post.size / 2, post.size, post.size, '#c8b597', '#555')).join('') : ''
  const porchWidth = leftPorchWidth(cfg)
  const porch = porchWidth > 0 ? rect(-porchWidth - cfg.roof.overhangM, -rearRoofOverhang(cfg), w + porchWidth + 2 * cfg.roof.overhangM, d + rearRoofOverhang(cfg) + frontRoofOverhang(cfg), 'none', '#555')
    + sidePorchFrame(cfg).posts.map(({ x, z, size }) => rect(w / 2 + x - size / 2, d / 2 + z - size / 2, size, size, '#c8b597', '#555')).join('') : ''
  const pageLeft = -0.9 - porchWidth
  const pageWidth = w + porchWidth + (cfg.caravanBay?.widthM ?? 0) + 1.8
  return `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="2000" viewBox="${pageLeft} -1.1 ${pageWidth} ${d + 2.2}">
    ${rect(pageLeft, -1.1, pageWidth, d + 2.2, '#fff')}
    ${text(w / 2, -0.72, title, 0.2)}
    ${shell}${bay}${porch}
    ${walls}${drawn}${openings}${stairs}
    ${line(0, -0.3, w, -0.3)}${line(-0.3, 0, -0.3, d)}
    ${text(w / 2, -0.35, `${(w * 100).toFixed(0)} cm`)}${text(-0.5, d / 2, `${(d * 100).toFixed(0)} cm`)}
    ${text(w / 2, d + 0.65, disclaimer, 0.11)}
  </svg>`
}
