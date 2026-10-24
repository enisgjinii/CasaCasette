import { Link } from 'react-router-dom'
import { t } from '@/lib/i18n'

export default function NotFoundPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold">{t('notfound.title')}</h1>
        <Link to="/" className="mt-4 inline-block text-sm font-bold text-secondary underline underline-offset-4">
          {t('notfound.cta')}
        </Link>
      </div>
    </main>
  )
}
