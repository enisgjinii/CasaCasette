import { AlignCenterVertical, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Opening } from '@/domain/cabin/types'
import { wallLength } from '@/domain/geometry/walls'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'

const STEP_M = 0.05
const button = 'grid size-8 shrink-0 place-items-center rounded-full text-ink transition-[background-color,transform] duration-200 hover:bg-black/5 active:scale-90'

/** Move an opening along its wall (as seen from outside) or centre it. The store rejects overlaps. */
export function PositionButtons({ opening }: { opening: Opening }) {
  const config = useProjectStore((s) => s.config)
  const moveOpening = useProjectStore((s) => s.moveOpening)
  const centre = (wallLength(config, opening.wall) - opening.widthM) / 2
  const actions = [
    { key: 'op.moveLeft', to: opening.offsetM - STEP_M, Icon: ChevronLeft },
    { key: 'op.centre', to: centre, Icon: AlignCenterVertical },
    { key: 'op.moveRight', to: opening.offsetM + STEP_M, Icon: ChevronRight },
  ] as const
  return (
    <div className="flex items-center gap-0.5">
      {actions.map(({ key, to, Icon }) => (
        <button key={key} type="button" aria-label={t(key)} title={t(key)} onClick={() => moveOpening(opening.id, Math.round(to * 100) / 100)} className={button}>
          <Icon size={15} aria-hidden />
        </button>
      ))}
    </div>
  )
}
