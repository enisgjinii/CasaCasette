import { gsap } from 'gsap'
import { ArrowRight } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { DemoBadge, Wordmark } from '@/components/layout/Wordmark'
import { Viewer3D } from '@/components/viewer/Viewer3D'
import { createDefaultConfig } from '@/data/defaults'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/cn'

const STATEMENTS = [
  { title: 'welcome.f1.title', body: 'welcome.f1.body' },
  { title: 'welcome.f2.title', body: 'welcome.f2.body' },
  { title: 'welcome.f3.title', body: 'welcome.f3.body' },
] as const

const CYCLE_MS = 5000

export default function WelcomePage() {
  const config = useMemo(() => ({ ...createDefaultConfig(), name: 'Anteprima' }), [])
  const root = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (reduced) return
    const ctx = gsap.context(() => {
      gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .from('[data-hero]', { y: 24, opacity: 0, duration: 0.8, stagger: 0.1 })
        .from('[data-stage]', { scale: 0.94, opacity: 0, duration: 1 }, 0.15)
    }, root)
    return () => ctx.revert()
  }, [reduced])

  useEffect(() => {
    if (reduced || paused) return
    const id = setInterval(() => setActive((i) => (i + 1) % STATEMENTS.length), CYCLE_MS)
    return () => clearInterval(id)
  }, [reduced, paused, active])

  return (
    <div ref={root} className="viewer-bg flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <header className="glass z-20 shrink-0 rounded-none shadow-[0_0.5px_0_rgb(0_0_0/0.1)]">
        <div className="mx-auto flex h-[52px] w-full max-w-[1394px] items-center justify-between px-5 sm:px-10">
          <Wordmark />
          <DemoBadge />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1394px] flex-1 items-center gap-8 px-5 py-8 sm:px-10 lg:min-h-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-[52px] lg:py-7">
        <section className="flex min-w-0 flex-col justify-center lg:py-8">
          <p data-hero className="text-xs font-bold uppercase tracking-[0.14em] text-secondary">{t('welcome.kicker')}</p>
          <h1 data-hero className="mt-5 max-w-[18ch] font-apple text-[clamp(2.7rem,3.8vw,4rem)] font-semibold leading-[1.02] tracking-[-0.05em] text-balance">
            {t('welcome.title')}
          </h1>
          <p data-hero className="mt-6 max-w-xl font-apple text-[clamp(1rem,1.2vw,1.125rem)] leading-[1.55] text-muted text-pretty">{t('welcome.lead')}</p>
          <div data-hero className="mt-7 flex flex-wrap items-center gap-3">
            <motion.div whileHover={reduced ? undefined : { scale: 1.03 }} whileTap={reduced ? undefined : { scale: 0.97 }}>
              <Link
                to="/configurator"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-secondary px-6 text-sm font-bold text-white transition-colors hover:bg-forest"
              >
                {t('welcome.cta')}
                <ArrowRight size={17} aria-hidden />
              </Link>
            </motion.div>
            <Link to="/configurator?hub=templates" className="inline-flex h-12 items-center rounded-full px-3 text-sm font-bold text-secondary transition-colors hover:bg-primary-soft">
              {t('hub.templates')}
            </Link>
            <Link to="/admin/pricing" className="inline-flex h-12 items-center rounded-full px-3 text-sm font-bold text-muted transition-colors hover:bg-primary-soft">
              {t('welcome.admin')}
            </Link>
          </div>

          <div id="features" data-hero className="mt-10 border-t border-line/80 pt-5" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
            <div role="tablist" aria-label={t('welcome.features.label')} className="flex min-w-0 gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-5 xl:gap-8">
              {STATEMENTS.map(({ title }, i) => (
                <button
                  key={title}
                  role="tab"
                  type="button"
                  id={`welcome-tab-${i}`}
                  aria-controls="welcome-panel"
                  aria-selected={i === active}
                  onClick={() => setActive(i)}
                  className={cn(
                    'relative shrink-0 whitespace-nowrap pb-2 text-[12px] font-bold transition-colors sm:text-[14px]',
                    i === active ? 'text-ink' : 'text-faint hover:text-muted',
                  )}
                >
                  {t(title)}
                  {i === active && <motion.span layoutId="welcome-tab" className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-secondary" />}
                </button>
              ))}
            </div>
            <div id="welcome-panel" aria-labelledby={`welcome-tab-${active}`} className="relative mt-3 min-h-[3.5rem]" role="tabpanel">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={active}
                  initial={reduced ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="max-w-lg text-[14px] leading-relaxed text-muted"
                >
                  {t(STATEMENTS[active]!.body)}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>
        </section>

        <section
          data-stage
          aria-label={t('view.label')}
          className="relative isolate h-[44vh] min-h-[300px] w-full min-w-0 overflow-hidden rounded-[28px] border border-black/[0.06] bg-white shadow-[0_16px_44px_-38px_rgb(0_0_0/0.28)] lg:h-[82vh] lg:min-h-[500px] lg:max-h-[714px]"
        >
          <Viewer3D config={config} interactive showDimensions={false} />
        </section>
      </main>

      <footer className="mx-auto w-full max-w-[1394px] shrink-0 px-5 pb-4 text-xs leading-relaxed text-faint sm:px-10">{t('welcome.disclaimer')}</footer>
    </div>
  )
}
