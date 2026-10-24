import { parseCabinConfig, type ParseResult } from '@/domain/cabin/schema'
import type { CabinConfiguration } from '@/domain/cabin/types'

const PARAM = 'p'

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): string {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

export function encodeShareHash(cfg: CabinConfiguration): string {
  return `#${PARAM}=${toBase64Url(JSON.stringify(cfg))}`
}

/** Returns null when the hash carries no shared project; otherwise a validated result. */
export function decodeShareHash(hash: string): ParseResult<CabinConfiguration> | null {
  const m = new RegExp(`^#${PARAM}=([A-Za-z0-9_-]+)$`).exec(hash)
  if (!m?.[1]) return null
  if (m[1].length > 20_000) return { ok: false, error: 'Link troppo lungo' }
  try {
    return parseCabinConfig(JSON.parse(fromBase64Url(m[1])))
  } catch {
    return { ok: false, error: 'Link non leggibile' }
  }
}
