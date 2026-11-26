import type { PointerEvent } from 'react'
import { levelsOf } from '@/domain/building/levels'
import { t } from '@/lib/i18n'
import { floorLabel } from '@/lib/floorLabel'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'
import { useWalkStore } from '@/store/walkStore'
import { walkInput } from '@/components/viewer/walkInput'

type Axis = 'forward' | 'strafe' | 'turn'

/** Press-and-hold control for touch devices; drives the same input channel as WASD. */
function PadButton({ axis, value, label, glyph }: { axis: Axis; value: number; label: string; glyph: string }) {
  const set = (v: number) => (e: PointerEvent) => { e.preventDefault(); walkInput[axis] = v }
  return <button type="button" aria-label={label} onPointerDown={set(value)} onPointerUp={set(0)} onPointerLeave={set(0)} onPointerCancel={set(0)}
    className="flex h-12 w-12 touch-none select-none items-center justify-center rounded-[12px] border border-line bg-paper/92 text-lg font-semibold shadow-soft backdrop-blur-md">{glyph}</button>
}

/** Overlay shown while the experimental first-person walkthrough is active. */
export function WalkthroughHud() {
  const setWalkthrough = useViewerStore((s) => s.setWalkthrough)
  const { stair, floorId, requestStair } = useWalkStore()
  const config = useProjectStore((s) => s.config)
  const floors = levelsOf(config).floors
  const index = floors.findIndex((f) => f.id === floorId)
  return <>
    <div className="pointer-events-none absolute inset-x-3 top-1 z-20 flex flex-col items-center gap-2">
      <div className="studio-glass pointer-events-auto flex max-w-full items-center gap-3 rounded-full py-1 pl-4 pr-1 text-[12px]">
        <span className="font-bold text-ink">{t('walk.start')}</span>
        <span className="rounded-full bg-warn-soft px-2 py-0.5 text-[11px] font-bold text-warn">{t('walk.experimental')}</span>
        {floors.length > 1 && index >= 0 && <span className="font-bold">{floorLabel(floors[index]!.name, index)}</span>}
        <span className="hidden truncate text-muted xl:inline [@media(pointer:coarse)]:hidden">{t('walk.help')}</span>
        <button type="button" className="h-8 shrink-0 rounded-full bg-forest px-4 font-bold text-paper" onClick={() => setWalkthrough(false)}>{t('walk.exit')}</button>
      </div>
      {stair && <button type="button" className="studio-glass pointer-events-auto rounded-full px-4 py-2 text-xs font-bold" onClick={requestStair}>{t(stair === 'up' ? 'walk.up' : 'walk.down')} (E)</button>}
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
