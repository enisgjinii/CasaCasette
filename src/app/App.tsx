import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { t, useLocaleStore } from '@/lib/i18n'

const Welcome = lazy(() => import('@/pages/WelcomePage'))
const Configurator = lazy(() => import('@/pages/ConfiguratorPage'))
const Quote = lazy(() => import('@/pages/QuotePage'))
const Admin = lazy(() => import('@/pages/AdminPricingPage'))
const ModelDebug = lazy(() => import('@/pages/ModelDebugPage'))
const NotFound = lazy(() => import('@/pages/NotFoundPage'))

export function App() {
  // Subscribing here re-renders the tree (and every t() call) when the language changes.
  const locale = useLocaleStore((s) => s.locale)
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="grid min-h-dvh place-items-center text-sm text-muted">{t('app.loading3d')}</div>}>
        <Routes>
          <Route path="/" element={<Welcome />} />
          <Route path="/configurator" element={<Configurator />} />
          <Route path="/preventivo" element={<Quote />} />
          <Route path="/admin/pricing" element={<Admin />} />
          <Route path="/debug/models" element={<ModelDebug />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
