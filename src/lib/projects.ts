import type { CabinConfiguration } from '@/domain/cabin/types'
import { parseCabinConfig } from '@/domain/cabin/schema'
import { readJson, writeJson } from './storage'

export const PROJECT_LIBRARY_KEY = 'casacasette:projects:v1'
export const MAX_SAVED_PROJECTS = 40

export interface SavedProject {
  /** Stable local id; normally equals the configuration id. */
  id: string
  name: string
  updatedAt: number
  config: CabinConfiguration
}

interface StoreShape {
  schemaVersion: 1
  projects: SavedProject[]
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Reads the local project library, dropping invalid entries and enforcing a sensible bound. */
export function readProjectLibrary(): SavedProject[] {
  const raw = readJson(PROJECT_LIBRARY_KEY)
  if (!isRecord(raw) || !Array.isArray(raw.projects)) return []
  const out: SavedProject[] = []
  for (const entry of raw.projects.slice(0, MAX_SAVED_PROJECTS)) {
    if (!isRecord(entry)) continue
    const parsed = parseCabinConfig(entry.config)
    if (!parsed.ok) continue
    const id = typeof entry.id === 'string' && entry.id ? entry.id : parsed.value.id
    const name = typeof entry.name === 'string' && entry.name ? entry.name : parsed.value.name
    const updatedAt = typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) ? entry.updatedAt : Date.now()
    out.push({ id, name, updatedAt, config: parsed.value })
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt)
}

/** Persists the library. Returns false when storage is unavailable or quotas reject the write. */
export function writeProjectLibrary(projects: SavedProject[]): boolean {
  const payload: StoreShape = { schemaVersion: 1, projects: projects.slice(0, MAX_SAVED_PROJECTS) }
  return writeJson(PROJECT_LIBRARY_KEY, payload)
}

export function upsertProject(projects: SavedProject[], config: CabinConfiguration, now = Date.now()): SavedProject[] {
  const entry: SavedProject = { id: config.id, name: config.name || 'Senza nome', updatedAt: now, config }
  const ix = projects.findIndex((p) => p.id === config.id)
  if (ix >= 0) {
    const next = [...projects]
    next[ix] = entry
    return next
  }
  return [entry, ...projects].slice(0, MAX_SAVED_PROJECTS)
}
