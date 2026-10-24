import { describe, expect, it } from 'vitest'
import { contactErrors, EMPTY_CONTACT, loadContact, saveContact, CONTACT_KEY } from './contact'

describe('demo contact details', () => {
  it('accepts empty and valid values', () => {
    expect(contactErrors(EMPTY_CONTACT)).toEqual({})
    expect(contactErrors({ name: 'Mario Rossi', email: 'mario@example.it', phone: '+39 333 123 4567', notes: 'Ciao' })).toEqual({})
  })
  it('flags invalid email, phone and over-long notes', () => {
    expect(contactErrors({ ...EMPTY_CONTACT, email: 'nope' }).email).toBe(true)
    expect(contactErrors({ ...EMPTY_CONTACT, phone: 'abc' }).phone).toBe(true)
    expect(contactErrors({ ...EMPTY_CONTACT, notes: 'x'.repeat(501) }).notes).toBe(true)
  })
  it('only persists valid data and ignores corrupted storage', () => {
    saveContact({ ...EMPTY_CONTACT, email: 'bad' })
    expect(window.localStorage.getItem(CONTACT_KEY)).toBeNull()
    saveContact({ ...EMPTY_CONTACT, name: 'Anna' })
    expect(loadContact().name).toBe('Anna')
    window.localStorage.setItem(CONTACT_KEY, '{"name":42}')
    expect(loadContact()).toEqual(EMPTY_CONTACT)
  })
})
