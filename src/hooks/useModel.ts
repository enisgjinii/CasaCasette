import { useEffect, useState } from 'react'
import type { ModelSpec } from '@/data/modelCatalog'
import { loadModel, type LoadedModel } from '@/components/viewer/modelLoader'

/** The loaded model, or null while loading / when there is no model for this element. */
export function useModel(spec: ModelSpec | undefined): LoadedModel | null {
  const [model, setModel] = useState<LoadedModel | null>(null)
  useEffect(() => {
    let live = true
    setModel(null)
    if (spec) void loadModel(spec).then((m) => live && setModel(m))
    return () => {
      live = false
    }
  }, [spec])
  return model
}
