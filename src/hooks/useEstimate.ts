import { useMemo } from 'react'
import { calculateQuantities } from '@/domain/geometry/quantities'
import { calculateEstimate } from '@/domain/pricing/calculate'
import { validateConfiguration } from '@/domain/validation/validate'
import { usePricingStore } from '@/store/pricingStore'
import { useProjectStore } from '@/store/projectStore'

/** Single derived view of the project: validation, quantities and price are always computed together. */
export function useEstimate() {
  const config = useProjectStore((s) => s.config)
  const pricing = usePricingStore((s) => s.pricing)
  return useMemo(() => {
    const validation = validateConfiguration(config)
    const quantities = calculateQuantities(config)
    const breakdown = calculateEstimate(config, pricing, quantities)
    return { config, pricing, validation, quantities, breakdown }
  }, [config, pricing])
}
