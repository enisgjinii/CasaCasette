import { ArrowRight, ArrowUpRight, Check, RotateCcw } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { Link } from 'react-router-dom'
import * as ToggleGroup from '@radix-ui/react-toggle-group'
import { Wordmark } from '@/components/layout/Wordmark'
import { Viewer3D } from '@/components/viewer/Viewer3D'
import { createDefaultConfig } from '@/data/defaults'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { formatM, formatM2 } from '@/lib/format'
import { t, useLocaleStore } from '@/lib/i18n'
import './welcome.css'

const BUILD_STEPS = ['welcome.build.base', 'welcome.build.walls', 'welcome.build.openings', 'welcome.build.roof'] as const

export default function WelcomePage() {
  const locale = useLocaleStore((s) => s.locale)
  const setLocale = useLocaleStore((s) => s.setLocale)
  const config = useMemo(createDefaultConfig, [])
  const page = useRef<HTMLElement>(null)
  const { widthM, depthM } = config.dimensions
  const roofName = t(`roof.${config.roof.type}`)
  const reduced = usePrefersReducedMotion()
  const [replay, setReplay] = useState(0)
  const [stage, setStage] = useState(0)
  const current = reduced ? BUILD_STEPS.length : stage

  useLayoutEffect(() => {
    if (reduced) return
    const context = gsap.context(() => {
      const intro = gsap.timeline({ defaults: { ease: 'power4.out' } })
      intro
        .from('.welcome-nav', { y: -24, autoAlpha: 0, duration: 0.7 })
        .from('.welcome-letter', { yPercent: 110, autoAlpha: 0, duration: 1.1, stagger: 0.08 }, 0.1)
        .from('.welcome-word', { yPercent: 110, duration: 0.8, stagger: 0.07 }, 0.35)
        .from('.welcome-kicker, .welcome-lead, .welcome-actions > *', { y: 18, autoAlpha: 0, duration: 0.7, stagger: 0.08 }, 0.6)
        .from('.welcome-card', { y: 30, scale: 0.92, autoAlpha: 0, duration: 0.8, stagger: 0.12, ease: 'back.out(1.5)' }, 0.8)
        .from('.welcome-build, .welcome-footer', { y: 16, autoAlpha: 0, duration: 0.6, stagger: 0.1 }, 1)
      gsap.to('.welcome-card', { y: '-=8', duration: 2.4, delay: 2.2, ease: 'sine.inOut', repeat: -1, yoyo: true, stagger: 0.6 })
      gsap.to('.welcome-sun', { scale: 1.08, duration: 5, ease: 'sine.inOut', repeat: -1, yoyo: true })
    }, page)
    return () => context.revert()
  }, [reduced, locale])

  return (
    <main ref={page} className="welcome-page">
      <header className="welcome-nav">
        <Link to="/" aria-label={t('toolbar.home')} className="welcome-brand"><Wordmark /></Link>
        <nav className="welcome-navigation" aria-label={t('app.name')}>
          <Link to="/configurator">{t('welcome.cta')}</Link>
          <Link to="/configurator?hub=templates">{t('hub.templates')}</Link>
          <Link to="/admin/pricing">{t('welcome.admin')}</Link>
        </nav>
        <ToggleGroup.Root
          type="single"
          aria-label={t('welcome.lang')}
          value={locale}
          onValueChange={(value) => { if (value === 'it' || value === 'en') setLocale(value) }}
          className="welcome-locale"
        >
          <ToggleGroup.Item value="it" aria-label={t('loc.it')} title={t('loc.it')}>
            <img aria-hidden="true" className="welcome-flag" src="/flags/it.svg" alt="" />
            <span className="sr-only">IT</span>
          </ToggleGroup.Item>
          <ToggleGroup.Item value="en" aria-label={t('loc.en')} title={t('loc.en')}>
            <img aria-hidden="true" className="welcome-flag" src="/flags/gb.svg" alt="" />
            <span className="sr-only">EN</span>
          </ToggleGroup.Item>
        </ToggleGroup.Root>
      </header>

      <section className="welcome-stage" aria-label={t('welcome.preview')}>
        <div className="welcome-sun" aria-hidden="true" />
        <p className="welcome-backdrop-type" aria-hidden="true">
          {Array.from('CASA', (letter, i) => <span key={i} className="welcome-letter">{letter}</span>)}
        </p>
        <div className="welcome-viewer">
          <Viewer3D config={config} showDimensions={false} autoRotate showcase assembly={{ replay, onStage: setStage }} />
        </div>

        <div className="welcome-copy">
          <p className="welcome-kicker">{t('welcome.kicker')}</p>
          <h1 id="welcome-title" aria-label={t('welcome.title')}>
            {t('welcome.title').split(' ').map((word, i) => (
              <span key={`${locale}-${i}`} aria-hidden="true" className="welcome-mask"><span className="welcome-word">{word}</span>{' '}</span>
            ))}
          </h1>
          <p className="welcome-lead">{t('welcome.lead')}</p>
          <div className="welcome-actions">
            <Link className="welcome-action" to="/configurator">{t('welcome.cta')} <ArrowUpRight size={17} aria-hidden /></Link>
            <Link className="welcome-template" to="/configurator?hub=templates">{t('hub.templates')} <ArrowRight size={15} aria-hidden /></Link>
          </div>
        </div>

        <dl className="welcome-cards">
          <div className="welcome-card"><dt>{t('sum.size')}</dt><dd>{formatM(widthM, 1)} × {formatM(depthM, 1)}</dd></div>
          <div className="welcome-card"><dt>{t('sum.floorArea')}</dt><dd>{formatM2(widthM * depthM)}</dd></div>
          <div className="welcome-card"><dt>{t('sum.roof')}</dt><dd>{roofName} · {config.roof.pitchDeg}°</dd></div>
        </dl>
      </section>

      <section className="welcome-build" aria-label={t('welcome.build.label')}>
        <ol>
          {BUILD_STEPS.map((key, i) => (
            <li key={key} data-state={i < current ? 'done' : i === current ? 'active' : 'waiting'} aria-current={i === current ? 'step' : undefined}>
              <span className="welcome-step-mark">{i < current ? <Check size={13} aria-hidden /> : i + 1}</span>
              {t(key)}
            </li>
          ))}
        </ol>
        {!reduced && (
          <button type="button" onClick={() => { setStage(0); setReplay((n) => n + 1) }}>
            <RotateCcw size={14} aria-hidden /> {t('welcome.build.replay')}
          </button>
        )}
      </section>

      <footer className="welcome-footer">
        <p>{t('welcome.disclaimer')}</p>
        <span>{t('app.demoBadge')} · ANEN Builds × CasaCasette</span>
      </footer>
    </main>
  )
}
