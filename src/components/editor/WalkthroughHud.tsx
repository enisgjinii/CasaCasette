import type { PointerEvent } from 'react'
import { levelsOf } from '@/domain/building/levels'
import { t } from '@/lib/i18n'
import { floorLabel } from '@/components/editor/FloorManager'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'
import { useWalkStore } from '@/store/walkStore'
import { walkInput } from '@/components/viewer/walkInput'

type Axis = 'forward' | 'strafe' | 'turn'

/** Press-and-hold control for touch devices; drives the same input channel as WASD. */
function PadButton({ axis, value, label, glyph }: { axis: Axis; value: number; label: string; glyph: string }) {
  const set = (v: number) => (e: PointerEvent) => { e.preventDefault(); walkInput[axis] = v }
  return <button type="button" aria-label={label} onPointerDown={set(value)} onPointerUp={set(0)} onPointerLeave={set(0)} onPointerCancel={set(0)}
    className="glass flex h-12 w-12 touch-none select-none items-center justify-center rounded-full text-lg font-semibold">{glyph}</button>
}

/** Overlay shown while the experimental first-person walkthrough is active. */
export function WalkthroughHud() {
  const setWalkthrough = useViewerStore((s) => s.setWalkthrough)
  const { stair, floorId, requestStair } = useWalkStore()
  const config = useProjectStore((s) => s.config)
  const floors = levelsOf(config).floors
  const index = floors.findIndex((f) => f.id === floorId)
  return <>
    <div className="pointer-events-none absolute left-1/2 top-3 z-20 flex -translate-x-1/2 flex-col items-center gap-2">
      <div className="glass pointer-events-auto flex items-center gap-3 rounded-full px-4 py-2 text-xs">
        <span className="rounded-full bg-warn-soft px-2 py-0.5 font-semibold text-warn">{t('walk.experimental')}</span>
        {index >= 0 && <span className="font-semibold">{floorLabel(floors[index]!.name, index)}</span>}
        <button type="button" className="font-semibold underline-offset-2 hover:underline" onClick={() => setWalkthrough(false)}>{t('walk.exit')}</button>
      </div>
      <p className="glass pointer-events-none hidden rounded-full px-4 py-1.5 text-xs text-muted [@media(pointer:fine)]:block">{t('walk.help')}</p>
      {stair && <button type="button" className="glass pointer-events-auto rounded-full px-4 py-2 text-xs font-semibold" onClick={requestStair}>{t(stair === 'up' ? 'walk.up' : 'walk.down')} (E)</button>}
    </div>
    <div className="pointer-events-auto absolute bottom-24 left-4 z-20 hidden grid-cols-3 gap-1 [@media(pointer:coarse)]:grid" aria-label={t('walk.pad')}>
      <span /><PadButton axis="forward" value={1} label={t('walk.forward')} glyph="↑" /><span />
      <PadButton axis="strafe" value={-1} label={t('walk.left')} glyph="←" /><PadButton axis="forward" value={-1} label={t('walk.back')} glyph="↓" /><PadButton axis="strafe" value={1} label={t('walk.right')} glyph="→" />
    </div>
    <div className="pointer-events-auto absolute bottom-24 right-4 z-20 hidden gap-1 [@media(pointer:coarse)]:flex">
      <PadButton axis="turn" value={1} label={t('walk.turnLeft')} glyph="⟲" /><PadButton axis="turn" value={-1} label={t('walk.turnRight')} glyph="⟳" />
    </div>
  </>
}
