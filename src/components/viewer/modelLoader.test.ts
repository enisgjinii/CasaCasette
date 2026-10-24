import { afterEach, describe, expect, it, vi } from 'vitest'
import { normalizeMtl, resetImageProbe } from './modelLoader'

const MTL = `newmtl wood
Kd 1 1 1
map_Ka k96_Textures\\durims_horizontal.jpg
map_Kd k96_Textures\\durims_horizontal.jpg
map_Ks k96_Textures\\durims_horizontal.jpg
newmtl Walnut
Kd 0.4 0.2 0
map_Kd w4 1300x1430_Textures\\Wood Grain Walnut alpha.jpg
newmtl Plain
Kd 0.2 0.2 0.2`

function mockFetch(available: string[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => ({
      ok: available.some((a) => url.endsWith(a)),
      headers: { get: () => 'image/jpeg' },
    })),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  resetImageProbe()
})

describe('MTL normalisation', () => {
  it('keeps absolute library texture URLs as they are', async () => {
    mockFetch(['abc12345-wood.jpg'])
    const { text } = await normalizeMtl('newmtl a\nmap_Kd /models/library/textures/abc12345-wood.jpg')
    expect(text).toContain('map_Kd /models/library/textures/abc12345-wood.jpg')
  })

  it('points available diffuse maps at public/models/textures by file name only', async () => {
    mockFetch(['durims_horizontal.jpg', 'Wood Grain Walnut alpha.jpg'])
    const { text, textureless } = await normalizeMtl(MTL)
    expect(text).toContain('map_Kd /models/textures/durims_horizontal.jpg')
    expect(text).toContain('map_Kd /models/textures/Wood Grain Walnut alpha.jpg')
    expect(textureless.size).toBe(0)
  })

  it('drops ambient/specular maps, which would tint the model', async () => {
    mockFetch(['durims_horizontal.jpg'])
    const { text } = await normalizeMtl(MTL)
    expect(text).not.toMatch(/map_Ka|map_Ks/i)
  })

  it('removes maps whose files are missing and reports the materials for procedural fallback', async () => {
    mockFetch(['durims_horizontal.jpg'])
    const { text, textureless } = await normalizeMtl(MTL)
    expect(text).not.toContain('Walnut alpha')
    expect([...textureless]).toEqual(['Walnut'])
    expect(text).toContain('newmtl Plain')
  })
})
