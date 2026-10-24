import { serializeCabinConfig } from '@/domain/cabin/schema'
import type { CabinConfiguration } from '@/domain/cabin/types'

export function downloadProject(cfg: CabinConfiguration): void {
  const blob = new Blob([serializeCabinConfig(cfg)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const slug = cfg.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'progetto'
  a.href = url
  a.download = `casacasette-${slug}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
