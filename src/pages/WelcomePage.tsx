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
        <div className="mx-auto flex h-[52px] w-full max-w-[1480px] items-center justify-between px-5 sm:px-10">
          <Wordmark />
          <DemoBadge />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1480px] flex-1 items-center gap-8 px-5 py-8 sm:px-10 lg:min-h-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:py-6">
        <section className="flex flex-col justify-center">
          <p data-hero className="text-xs font-bold uppercase tracking-[0.14em] text-secondary">{t('welcome.kicker')}</p>
          <h1 data-hero className="mt-4 text-[clamp(2.4rem,4.6vw,4.6rem)] font-bold leading-[1.02] tracking-[-0.04em] text-balance">
            {t('welcome.title')}
          </h1>
          <p data-hero className="mt-5 max-w-xl text-[clamp(1rem,1.3vw,1.2rem)] leading-relaxed text-muted text-pretty">{t('welcome.lead')}</p>
          <div data-hero className="mt-7 flex flex-wrap items-center gap-3">
            <motion.div whileHover={reduced ? undefined : { scale: 1.03 }} whileTap={reduced ? undefined : { scale: 0.97 }}>
              <Link
                to="/configurator"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-secondary px-7 text-[15px] font-bold text-white transition-colors hover:bg-forest"
              >
                {t('welcome.cta')}
                <ArrowRight size={17} aria-hidden />
              </Link>
            </motion.div>
            <Link to="/configurator?hub=templates" className="inline-flex h-12 items-center rounded-full px-5 text-[15px] font-bold text-secondary transition-colors hover:bg-primary-soft">
              {t('hub.templates')}
            </Link>
            <Link to="/admin/pricing" className="inline-flex h-12 items-center rounded-full px-5 text-[15px] font-bold text-muted transition-colors hover:bg-primary-soft">
              {t('welcome.admin')}
            </Link>
          </div>

          <div data-hero className="mt-10 border-t border-line pt-5" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
            <div role="tablist" className="flex gap-5 xl:gap-8">
              {STATEMENTS.map(({ title }, i) => (
                <button
                  key={title}
                  role="tab"
                  type="button"
                  aria-selected={i === active}
                  onClick={() => setActive(i)}
                  className={cn(
                    'relative whitespace-nowrap pb-2 text-[15px] font-bold transition-colors',
                    i === active ? 'text-ink' : 'text-faint hover:text-muted',
                  )}
                >
                  {t(title)}
                  {i === active && <motion.span layoutId="welcome-tab" className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-secondary" />}
                </button>
              ))}
            </div>
            <div className="relative mt-3 min-h-[3.5rem]" role="tabpanel">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={active}
                  initial={reduced ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="max-w-lg text-[15px] leading-relaxed text-muted"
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
          className="relative h-[46vh] min-h-[300px] overflow-hidden rounded-[28px] bg-white shadow-[0_0_0_0.5px_rgb(0_0_0/0.06),0_40px_80px_-30px_rgb(0_0_0/0.28)] lg:h-full lg:max-h-[760px]"
        >
          <Viewer3D config={config} interactive={false} autoRotate showDimensions={false} />
        </section>
      </main>

      <footer className="mx-auto w-full max-w-[1480px] shrink-0 px-5 pb-4 text-xs leading-relaxed text-faint sm:px-10">{t('welcome.disclaimer')}</footer>
    </div>
  )
}
