import { afterEach, describe, expect, it } from 'vitest'
import { useViewerStore } from './viewerStore'
import { openingSwingKeys } from '@/domain/geometry/openingSwing'
import { measurementDistance } from '@/domain/geometry/measurement'
import { instantiateOfficialProduct } from '@/data/templates'

afterEach(() => useViewerStore.setState(useViewerStore.getInitialState(), true))

describe('viewer inspection', () => {
  it('stores split stable leaves independently and scopes their angles to the project', () => {
    const config = instantiateOfficialProduct('box-cavalli-7x3')
    const door = config.openings.find((opening) => opening.variant === 'door-stable')!
    const [upper, lower] = openingSwingKeys(config.id, door) as [string, string]
    useViewerStore.getState().setOpeningAngles([upper], 100)
    expect(useViewerStore.getState().openingAngles).toEqual({ [upper]: 90 })
    useViewerStore.getState().setOpeningAngles([lower], 45)
    expect(useViewerStore.getState().openingAngles[upper]).toBe(90)
    expect(openingSwingKeys('other-project', door)).not.toContain(upper)
    useViewerStore.getState().setOpeningAngles([upper, lower], 0)
    expect(useViewerStore.getState().openingAngles).toEqual({})
  })

  it('measures along any axis and cancels incomplete picks before exploding the model', () => {
    const viewer = useViewerStore.getState()
    viewer.setSection({ axis: 'width' })
    viewer.setMeasuring(true)
    viewer.pickMeasurement('house', [0, 0, 0])
    viewer.pickMeasurement('house', [3, 12, 4])
    const { from, to } = useViewerStore.getState().measurements.lines[0]!
    expect(measurementDistance(from, to, 'direct')).toBe(13)
    expect(measurementDistance(from, to, 'horizontal')).toBe(5)
    expect(measurementDistance(from, to, 'vertical')).toBe(12)
    viewer.pickMeasurement('house', [0, 2, 0])
    viewer.setExplosion(50)
    expect(useViewerStore.getState().section.axis).toBe('off')
    expect(useViewerStore.getState().measuring).toBe(false)
    expect(useViewerStore.getState().measurements).toMatchObject({ start: undefined, lines: [{ from, to }] })
  })
})
