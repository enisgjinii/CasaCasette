import { ASSEMBLY_STAGES } from '@/components/viewer/assembly'
import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'

const STEPS = ['welcome.build.base', 'welcome.build.walls', 'welcome.build.openings', 'welcome.build.roof'] as const

/** One slim line while the cabin assembles: current step, progress and a way to jump to the end. */
export function BuildSteps({ stage, onSkip }: { stage: number; onSkip(): void }) {
  const current = Math.min(stage, ASSEMBLY_STAGES - 1)
  return (
    <div className="studio-glass pointer-events-auto flex items-center gap-3 rounded-full py-1 pl-4 pr-1 text-[12px]" role="group" aria-label={t('welcome.build.label')}>
      <span className="min-w-[4.5rem] font-bold text-ink" aria-live="polite">{t(STEPS[current]!)}</span>
      <span className="flex gap-1" aria-hidden>
        {STEPS.map((key, i) => (
          <span key={key} className={cn('h-1.5 w-7 overflow-hidden rounded-full bg-ink/10')}>
            <span className={cn('block h-full origin-left rounded-full bg-secondary transition-transform duration-700', i <= current ? 'scale-x-100' : 'scale-x-0')} />
          </span>
        ))}
      </span>
      <button type="button" onClick={onSkip} className="h-7 rounded-full px-3 font-bold text-secondary hover:bg-primary-soft">{t('motion.skip')}</button>
    </div>
  )
}
