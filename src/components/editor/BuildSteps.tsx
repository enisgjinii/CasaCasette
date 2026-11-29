import { gsap } from 'gsap'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { t } from '@/lib/i18n'

const stages = ['base', 'walls', 'openings', 'roof', 'extension', 'context'] as const

const subscribe = (listener: () => void) => {
  gsap.ticker.add(listener)
  return () => { gsap.ticker.remove(listener) }
}

export function BuildSteps({ timeline, onSkip }: { timeline: gsap.core.Timeline | null; onSkip(): void }) {
  // A primitive snapshot keeps the renderer and the rest of the editor outside the playback render loop.
  const snapshot = useSyncExternalStore(subscribe, () => timeline
    ? Math.round(timeline.progress() * 1000) * 2 + Number(timeline.paused()) : 1)
  const progress = Math.floor(snapshot / 2)
  const complete = progress >= 1000
  const playing = snapshot % 2 === 0 && !complete
  const marker = stages.findLast((stage) => timeline?.labels[stage] !== undefined && timeline.labels[stage]! <= timeline.time())
  const play = () => {
    if (!timeline) return
    if (playing) timeline.pause()
    else if (complete) timeline.restart()
    else timeline.play()
  }

  return <div role="group" aria-label={t('welcome.build.label')}
    className="studio-glass pointer-events-auto grid w-[min(100%,340px)] grid-cols-[1fr_auto] items-center gap-x-2 rounded-2xl px-3 py-2 text-xs">
    <div aria-live="polite" className="truncate font-bold">{complete ? t('assembly.complete') : marker ? t(`welcome.build.${marker}`) : t('welcome.build.label')}</div>
    <button type="button" onClick={onSkip} className="min-h-8 rounded-md px-2 font-bold text-secondary hover:bg-primary-soft">
      {t(complete ? 'assembly.done' : 'motion.skip')}
    </button>
    <input type="range" min={0} max={1000} value={progress} disabled={!timeline} aria-label={t('assembly.scrub')}
      aria-valuetext={`${Math.round(progress / 10)}%`}
      onChange={(event) => timeline?.pause().progress(Number(event.currentTarget.value) / 1000, false)}
      className="col-span-2 h-6 w-full accent-secondary" />
    <div className="col-span-2 flex items-center gap-1">
      <button type="button" disabled={!timeline} onClick={play}
        aria-label={t(playing ? 'assembly.pause' : 'assembly.play')} title={t(playing ? 'assembly.pause' : 'assembly.play')}
        className="grid size-9 place-items-center rounded-full hover:bg-primary-soft disabled:opacity-50">
        {playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
      </button>
      <button type="button" disabled={!timeline} onClick={() => timeline?.restart()} aria-label={t('assembly.restart')} title={t('assembly.restart')}
        className="grid size-9 place-items-center rounded-full hover:bg-primary-soft disabled:opacity-50">
        <RotateCcw size={16} aria-hidden />
      </button>
      <label className="ml-auto flex items-center gap-2">
        {t('assembly.speed')}
        <select disabled={!timeline} defaultValue="1" onChange={(event) => timeline?.timeScale(Number(event.currentTarget.value))}
          className="min-h-8 rounded-md bg-field px-2">
          {[0.5, 1, 1.5, 2].map((speed) => <option value={speed} key={speed}>{speed}×</option>)}
        </select>
      </label>
    </div>
  </div>
}
