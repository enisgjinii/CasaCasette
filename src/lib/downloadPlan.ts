import type { BuildingFloor, CabinConfiguration } from '@/domain/cabin/types'
import { floorPlanSvg } from '@/domain/building/planExport'

export async function downloadFloorPlan(config: CabinConfiguration, floor: BuildingFloor, title: string, disclaimer: string): Promise<void> {
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(floorPlanSvg(config, floor, title, disclaimer))}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = 2400
  canvas.height = 2000
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error('PNG unavailable')), 'image/png'))
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `casacasette-${floor.id.replace(/[^a-zA-Z0-9-]/g, '-')}-plan.png`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
