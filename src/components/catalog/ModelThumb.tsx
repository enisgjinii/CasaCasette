import { useState } from 'react'
import { OpeningThumb } from '@/components/editor/ItemThumbs'
import type { OpeningPreset } from '@/data/openingCatalog'
import { cn } from '@/lib/cn'

/** Product preview with a loading skeleton and a schematic fallback when there is no (or a broken) image. */
export function ModelThumb({ preset, className, large }: { preset: OpeningPreset; className?: string; large?: boolean }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>(preset.thumb ? 'loading' : 'error')
  return (
    <div className={cn('relative grid place-items-center overflow-hidden rounded-[10px] bg-[#f0ece0]', className)}>
      {preset.thumb && state !== 'error' && (
        <img
          src={preset.thumb}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={() => setState('ready')}
          onError={() => setState('error')}
          className={cn('h-full w-full object-contain p-2.5 transition-opacity duration-200', state === 'ready' ? 'opacity-100' : 'opacity-0')}
        />
      )}
      {state === 'loading' && <span aria-hidden className="absolute inset-3 animate-pulse rounded-[8px] bg-black/5" />}
      {state === 'error' && (
        <span className={cn('grid place-items-center text-muted', large ? 'scale-[2.6]' : 'scale-[2.2]')}>
          <OpeningThumb variant={preset.variant} />
        </span>
      )}
    </div>
  )
}
