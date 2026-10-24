import { create } from 'zustand'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { newId } from '@/lib/id'
import { readProjectLibrary, upsertProject, writeProjectLibrary, type SavedProject } from '@/lib/projects'
import { MAX_NAME_LENGTH } from '@/data/limits'

interface ProjectLibraryState {
  projects: SavedProject[]
  error: string | null
  save(config: CabinConfiguration): boolean
  remove(id: string): boolean
  rename(id: string, name: string): boolean
  duplicate(id: string): CabinConfiguration | null
  refresh(): void
  dismissError(): void
}

function persist(projects: SavedProject[]): boolean {
  return writeProjectLibrary(projects)
}

export const useProjectLibraryStore = create<ProjectLibraryState>((set, get) => ({
  projects: readProjectLibrary(),
  error: null,
  save: (config) => {
    const next = upsertProject(get().projects, config)
    if (!persist(next)) {
      set({ error: 'storage-quota' })
      return false
    }
    set({ projects: next, error: null })
    return true
  },
  remove: (id) => {
    const next = get().projects.filter((p) => p.id !== id)
    if (!persist(next)) {
      set({ error: 'storage-quota' })
      return false
    }
    set({ projects: next, error: null })
    return true
  },
  rename: (id, name) => {
    const clean = name.trim().slice(0, MAX_NAME_LENGTH)
    if (!clean) return false
    const next = get().projects.map((p) => (p.id === id ? { ...p, name: clean, config: { ...p.config, name: clean }, updatedAt: Date.now() } : p))
    if (!persist(next)) {
      set({ error: 'storage-quota' })
      return false
    }
    set({ projects: next, error: null })
    return true
  },
  duplicate: (id) => {
    const source = get().projects.find((p) => p.id === id)
    if (!source) return null
    const copy: CabinConfiguration = {
      ...structuredClone(source.config),
      id: newId('prj'),
      name: `${source.name} copia`.slice(0, MAX_NAME_LENGTH),
    }
    const next = upsertProject(get().projects, copy)
    if (!persist(next)) {
      set({ error: 'storage-quota' })
      return null
    }
    set({ projects: next, error: null })
    return copy
  },
  refresh: () => set({ projects: readProjectLibrary(), error: null }),
  dismissError: () => set({ error: null }),
}))
