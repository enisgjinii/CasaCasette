import { create } from 'zustand'
import { cloneDemoPricing } from '@/domain/pricing/demo-pricing'
import { parsePricingConfig, pricingOrDefault } from '@/domain/pricing/schema'
import type { PricingConfig } from '@/domain/pricing/types'
import { readJson, writeJson, removeKey } from '@/lib/storage'

export const PRICING_STORAGE_KEY = 'casacasette:pricing:v1'

interface PricingState {
  pricing: PricingConfig
  /** Applies a validated change. Returns an error message and leaves the rates untouched when invalid. */
  update(mutator: (draft: PricingConfig) => void): { ok: true } | { ok: false; error: string; path: string }
  reset(): void
}

export function loadPersistedPricing(): PricingConfig {
  const stored = readJson(PRICING_STORAGE_KEY)
  return stored === null ? cloneDemoPricing() : pricingOrDefault(stored)
}

export const usePricingStore = create<PricingState>((set, get) => ({
  pricing: loadPersistedPricing(),
  update: (mutator) => {
    const draft = structuredClone(get().pricing)
    mutator(draft)
    const res = parsePricingConfig(draft)
    if (!res.ok) return { ok: false, error: res.error, path: res.path }
    set({ pricing: res.value })
    return { ok: true }
  },
  reset: () => set({ pricing: cloneDemoPricing() }),
}))

if (typeof window !== 'undefined') {
  usePricingStore.subscribe((state, prev) => {
    if (state.pricing === prev.pricing) return
    writeJson(PRICING_STORAGE_KEY, state.pricing)
  })
  window.addEventListener('storage', (e) => {
    if (e.key !== PRICING_STORAGE_KEY) return
    if (e.newValue === null) removeKey(PRICING_STORAGE_KEY)
    usePricingStore.setState({ pricing: loadPersistedPricing() })
  })
}
