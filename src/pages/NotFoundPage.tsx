import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Wordmark } from '@/components/layout/Wordmark'
import { t } from '@/lib/i18n'

export default function NotFoundPage() {
  return (
    <main className="draft-grid grid min-h-dvh place-items-center bg-canvas px-6 py-12 text-center">
      <div className="w-full max-w-md rounded-[18px] border border-line bg-paper p-8 shadow-soft">
        <Link to="/" aria-label={t('toolbar.home')} className="inline-flex rounded-lg">
          <Wordmark />
        </Link>
        <p className="mt-8 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-faint">Error · 404</p>
        <h1 className="mt-2 font-display text-[30px] font-bold tracking-[-0.045em]">{t('notfound.title')}</h1>
        <Link
          to="/"
          className="mt-6 inline-flex h-10 items-center gap-2 rounded-[9px] bg-forest px-4 text-sm font-bold text-paper transition-colors hover:bg-deep"
        >
          <ArrowLeft size={15} aria-hidden />
          {t('notfound.cta')}
        </Link>
      </div>
    </main>
  )
}
