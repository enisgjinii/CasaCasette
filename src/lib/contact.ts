import { z } from 'zod'
import { readJson, writeJson } from './storage'

/**
 * Optional customer details on the quotation page. DEMO ONLY: validated and kept in this browser's local storage,
 * never sent anywhere (there is no backend).
 */
export const contactSchema = z.object({
  name: z.string().trim().max(80),
  email: z.union([z.literal(''), z.string().trim().email().max(120)]),
  phone: z.union([z.literal(''), z.string().trim().regex(/^[+()\d][\d\s().-]{5,19}$/)]),
  notes: z.string().trim().max(500),
})
export type Contact = z.infer<typeof contactSchema>
export type ContactErrors = Partial<Record<keyof Contact, boolean>>

export const EMPTY_CONTACT: Contact = { name: '', email: '', phone: '', notes: '' }
export const CONTACT_KEY = 'casacasette:contact:v1'

/** Fields that currently fail validation (empty optional fields are fine). */
export function contactErrors(c: Contact): ContactErrors {
  const res = contactSchema.safeParse(c)
  if (res.success) return {}
  const out: ContactErrors = {}
  for (const issue of res.error.issues) out[issue.path[0] as keyof Contact] = true
  return out
}

export function loadContact(): Contact {
  const res = contactSchema.safeParse(readJson(CONTACT_KEY))
  return res.success ? res.data : EMPTY_CONTACT
}

export const saveContact = (c: Contact): void => {
  if (Object.keys(contactErrors(c)).length === 0) writeJson(CONTACT_KEY, c)
}
