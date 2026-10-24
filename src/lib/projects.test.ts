import { describe, expect, it } from 'vitest'
import { createDefaultConfig } from '@/data/defaults'
import { MAX_SAVED_PROJECTS, PROJECT_LIBRARY_KEY, readProjectLibrary, upsertProject, writeProjectLibrary, type SavedProject } from './projects'

function project(id: string, name = id): SavedProject {
  const config = { ...createDefaultConfig(), id, name }
  return { id, name, updatedAt: 1, config }
}

describe('project library', () => {
  it('persists and reads back projects', () => {
    const projects = [project('a'), project('b')]
    expect(writeProjectLibrary(projects)).toBe(true)
    expect(readProjectLibrary().map((p) => p.id)).toEqual(['a', 'b'])
  })

  it('returns an empty library for missing or corrupt payloads', () => {
    expect(readProjectLibrary()).toEqual([])
    window.localStorage.setItem(PROJECT_LIBRARY_KEY, '{not json')
    expect(readProjectLibrary()).toEqual([])
    window.localStorage.setItem(PROJECT_LIBRARY_KEY, JSON.stringify({ schemaVersion: 1, projects: [{ id: 'x', config: { bad: true } }] }))
    expect(readProjectLibrary()).toEqual([])
  })

  it('upserts by configuration id instead of duplicating', () => {
    const original = project('a', 'Prima')
    const updatedConfig = { ...original.config, name: 'Aggiornata' }
    const next = upsertProject([original], updatedConfig, 42)
    expect(next).toHaveLength(1)
    expect(next[0]!.name).toBe('Aggiornata')
    expect(next[0]!.updatedAt).toBe(42)
  })

  it('caps the collection', () => {
    const many = Array.from({ length: MAX_SAVED_PROJECTS }, (_, i) => project(`p${i}`))
    const next = upsertProject(many, { ...createDefaultConfig(), id: 'new', name: 'Nuovo' })
    expect(next).toHaveLength(MAX_SAVED_PROJECTS)
    expect(next[0]!.id).toBe('new')
    expect(next.some((p) => p.id === `p${MAX_SAVED_PROJECTS - 1}`)).toBe(false)
  })

  it('sorts by most recently updated', () => {
    const a = { ...project('a'), updatedAt: 10 }
    const b = { ...project('b'), updatedAt: 30 }
    expect(writeProjectLibrary([a, b])).toBe(true)
    expect(readProjectLibrary().map((p) => p.id)).toEqual(['b', 'a'])
  })
})
