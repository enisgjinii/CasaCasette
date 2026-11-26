import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { gsap } from 'gsap'
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Pin } from '@/components/landing/BuildStage'
import type { Story } from '@/components/landing/Scenery'
import { Wordmark } from '@/components/layout/Wordmark'
import { hasWebGL } from '@/components/viewer/Viewer3D'
import { createDefaultConfig } from '@/data/defaults'
import { SITE_CATALOG } from '@/data/templates'
import { totalHeight } from '@/domain/geometry/roofs'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { formatM, formatM2 } from '@/lib/format'
import { t, useLocaleStore } from '@/lib/i18n'
import './welcome.css'

const BuildStage = lazy(() => import('@/components/landing/BuildStage'))

const FEATURED = ['casetta-vicenza-2-2x2-2', 'casetta-venezia-3x3', 'casetta-trento-2x3', 'casetta-per-bambini-182x254', 'casetta-siracusa-5x4']
/** Scroll ranges of the chapters, in order. */
const CHAPTERS = [[0, 0.12], [0.2, 0.32], [0.34, 0.5], [0.52, 0.6], [0.61, 0.69], [0.72, 0.82], [0.88, 1]] as const
const BUILD_FROM = 0.2
const BUILD_TO = 0.68

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export default function WelcomePage() {
  const locale = useLocaleStore((s) => s.locale)
  const setLocale = useLocaleStore((s) => s.setLocale)
  const reduced = usePrefersReducedMotion()
  const config = useMemo(createDefaultConfig, [])
  const [webgl] = useState(hasWebGL)
  const featured = useMemo(() => FEATURED.flatMap((id) => SITE_CATALOG.filter((p) => p.id === id)), [])
  const { widthM: W, depthM: D, wallHeightM: H } = config.dimensions

  const root = useRef<HTMLElement>(null)
  const story = useRef<Story>({ build: 0, scroll: 0, night: 0, lift: 0 })
  const intro = useRef({ v: 0 })
  const [chapter, setChapter] = useState(0)
  const [complete, setComplete] = useState(false)

  // Scroll is the timeline: it assembles the cabin, moves the camera and turns day into dusk.
  useEffect(() => {
    let frame = 0
    const update = () => {
      const el = root.current
      if (!el) return
      const s = clamp01(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - window.innerHeight))
      // Hero: the intro build. Then it comes apart and is rebuilt as you scroll.
      const build = s < 0.12 ? intro.current.v
        : s < BUILD_FROM ? 1 - (s - 0.12) / (BUILD_FROM - 0.12)
        : clamp01((s - BUILD_FROM) / (BUILD_TO - BUILD_FROM))
      story.current.scroll = s
      story.current.build = build
      story.current.night = clamp01((s - 0.72) / 0.2)
      el.style.setProperty('--scroll', String(s))
      // The roof rises for the inside chapter, then settles back.
      story.current.lift = Math.sin(clamp01((s - 0.71) / 0.13) * Math.PI) ** 0.6 || 0
      setComplete(build >= 1)
      setChapter(CHAPTERS.findIndex(([from, to]) => s >= from && s <= to))
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    const tween = gsap.to(intro.current, { v: 1, duration: reduced ? 0 : 4.5, delay: reduced ? 0 : 0.8, ease: 'power1.inOut', onUpdate: update, onComplete: update })
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      tween.kill()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [reduced])

  // Every chapter's words rise out of a mask when it arrives.
  useLayoutEffect(() => {
    if (reduced || chapter < 0) return
    const context = gsap.context(() => {
      const scope = `[data-chapter="${chapter}"]`
      gsap.fromTo(`${scope} .lp-word > span`, { yPercent: 110, rotate: 4 }, { yPercent: 0, rotate: 0, duration: 1.1, ease: 'expo.out', stagger: 0.07 })
      gsap.fromTo(`${scope} .lp-fade`, { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out', stagger: 0.1, delay: 0.25 })
    }, root)
    return () => context.revert()
  }, [chapter, reduced, locale])

  const goTo = (index: number) => {
    const el = root.current
    if (!el) return
    const [from, to] = CHAPTERS[index]!
    const s = index === 0 ? 0 : index === CHAPTERS.length - 1 ? 1 : (from + to) / 2
    window.scrollTo({ top: el.offsetTop + s * (el.offsetHeight - window.innerHeight), behavior: reduced ? 'auto' : 'smooth' })
  }

  const pins: Pin[] = chapter === 0 && complete ? [
    { id: 'roof', position: [-W * 0.25, totalHeight(config) - 0.2, D / 2], label: `${t(`roof.${config.roof.type}`)} · ${config.roof.pitchDeg}°` },
    { id: 'wall', position: [W / 2, H * 0.55, D * 0.15], label: `${t('sum.walls')} · ${config.wallThicknessMm} mm` },
    { id: 'size', position: [-W / 2 + 0.4, 0.25, D / 2 + 0.1], label: `${formatM(W, 1)} × ${formatM(D, 1)}` },
  ] : []

  const heading = (text: string) => text.split(' ').map((word, i) => (
    <span key={`${locale}${i}`} className="lp-word" aria-hidden="true"><span>{word}</span></span>
  ))
  const chapterText = [
    { title: t('welcome.title'), body: t('welcome.lead') },
    { title: t('lp.c.floor'), body: t('lp.c.floorBody') },
    { title: t('lp.c.walls'), body: t('lp.c.wallsBody') },
    { title: t('lp.c.openings'), body: t('lp.c.openingsBody') },
    { title: t('lp.c.roof'), body: t('lp.c.roofBody') },
    { title: t('lp.c.inside'), body: t('lp.c.insideBody') },
    { title: t('lp.c.yours'), body: t('lp.c.yoursBody') },
  ]
  const figures: [string, string][] = [
    [`${config.wallThicknessMm} mm`, t('sum.walls')],
    [formatM2(W * D), t('sum.floorArea')],
    [String(SITE_CATALOG.length), t('lp.models')],
  ]

  return (
    <main ref={root} className="lp" data-night={chapter >= 5 || chapter === -1 ? 'true' : undefined}>
      <div className="lp-view">
        <div className="lp-canvas">
          {webgl ? (
            <Suspense fallback={<p className="lp-wait">{t('app.loading3d')}</p>}>
              <BuildStage config={config} story={story} moving={!reduced} pins={pins} />
            </Suspense>
          ) : <p className="lp-wait">{t('view.noWebgl')}</p>}
        </div>
        <div className="lp-shade" aria-hidden="true" />

        <header className="lp-bar">
          <nav aria-label={t('app.name')}>
            <Link to="/configurator?hub=templates">{t('hub.templates')}</Link>
            <Link to="/admin/pricing">{t('welcome.admin')}</Link>
          </nav>
          <Link to="/" aria-label={t('toolbar.home')} className="lp-logo"><Wordmark /></Link>
          <div className="lp-right">
            <div role="group" aria-label={t('welcome.lang')} className="lp-lang">
              {(['it', 'en'] as const).map((code) => (
                <button key={code} type="button" lang={code} aria-pressed={locale === code} aria-label={t(`loc.${code}`)} onClick={() => setLocale(code)}>{code}</button>
              ))}
            </div>
            <Link to="/configurator" className="lp-cta">{t('welcome.cta')} <ArrowUpRight size={15} aria-hidden /></Link>
          </div>
        </header>

        {chapterText.map((c, i) => (
          <section key={i} data-chapter={i} data-active={chapter === i} className={i === 0 || i === 6 ? 'lp-hero' : 'lp-chapter'}>
            {i > 0 && i < 5 && <p className="lp-step lp-fade">{`0${i}`} / 04</p>}
            {i === 0 ? <h1 aria-label={c.title}>{heading(c.title)}</h1> : <h2 aria-label={c.title}>{heading(c.title)}</h2>}
            <p className="lp-fade">{c.body}</p>
            {i === 6 && (
              <div className="lp-buttons lp-fade">
                <Link to="/configurator" className="lp-cta">{t('welcome.cta')} <ArrowUpRight size={15} aria-hidden /></Link>
                <Link to="/configurator?hub=templates" className="lp-ghost">{t('hub.templates')}</Link>
              </div>
            )}
          </section>
        ))}

        <div className="lp-figures">
          {figures.map(([value, label]) => <p key={label}><strong>{value}</strong><span>{label}</span></p>)}
        </div>

        <ul className="lp-strip" aria-label={t('hub.templates')}>
          {featured.map((p) => (
            <li key={p.id}>
              <Link to={`/configurator?product=${p.id}`}>
                <img src={p.image} alt="" loading="lazy" />
                <span>{p.name}</span>
                <ArrowUpRight size={14} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>

        <nav className="lp-dots" aria-label={t('lp.scrub')}>
          {chapterText.map((c, i) => (
            <button key={i} type="button" aria-label={c.title} aria-current={chapter === i ? 'step' : undefined} onClick={() => goTo(i)} />
          ))}
        </nav>
        <button type="button" className="lp-scrollcue" onClick={() => goTo(1)}>{t('lp.scrollCue')} <ArrowDown size={14} aria-hidden /></button>
        <p className="lp-legal">{t('welcome.disclaimer')}</p>
        <div className="lp-progress" aria-hidden="true" />
      </div>
    </main>
  )
}
