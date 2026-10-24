import { create } from 'zustand'
import { en } from './locales/en'
import { it } from './locales/it'

/**
 * Central dictionaries. Customer-facing copy is Italian by default, English is available.
 * Keys are flat and typed: a missing translation in any locale is a compile-time error.
 */
export type TranslationKey = keyof typeof it
export type Locale = 'it' | 'en'

const dictionaries: Record<Locale, Record<TranslationKey, string>> = { it, en }
const STORAGE_KEY = 'casacasette:locale'

function initialLocale(): Locale {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored === 'it' || stored === 'en') return stored
  } catch {
    /* storage unavailable */
  }
  return 'it'
}

interface LocaleState {
  locale: Locale
  setLocale(locale: Locale): void
}

export const useLocaleStore = create<LocaleState>((set) => ({
  locale: initialLocale(),
  setLocale: (locale) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, locale)
    } catch {
      /* ignore */
    }
    document.documentElement.lang = locale
    set({ locale })
  },
}))

export const getLocale = (): Locale => useLocaleStore.getState().locale

export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  const text = dictionaries[getLocale()][key]
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`))
}
