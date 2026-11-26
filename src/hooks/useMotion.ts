import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { useViewerStore } from '@/store/viewerStore'

/** Animate only when the system allows it and the user has not switched animations off. */
export function useMotion(): boolean {
  const reduced = usePrefersReducedMotion()
  const animations = useViewerStore((s) => s.animations)
  return animations && !reduced
}
