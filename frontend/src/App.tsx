import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { QueryProvider } from '@/app/providers/query-provider'
import { ErrorBoundary } from '@/shared/components/common/error-boundary'
import { router } from '@/app/router'
import { getAccountScope, useAuthStore } from '@/app/store'
import { useIdleTimeout } from '@/shared/hooks/use-idle-timeout'
import { initAnalytics, setAnalyticsUserProperties } from '@/shared/lib/analytics'
import { subscribeToSessionEvents } from '@/shared/lib/session-channel'
import { isSingleTenantMode } from '@/config/server-config'

// Initialize i18n
import i18n from '@/app/i18n'

function App() {
  const bootstrap = useAuthStore((state) => state.bootstrap)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const endSessionFromOtherTab = useAuthStore((state) => state.endSessionFromOtherTab)
  const accountScope = useAuthStore((state) => (state.user ? getAccountScope(state.user) : ''))

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  useEffect(() => subscribeToSessionEvents(endSessionFromOtherTab), [endSessionFromOtherTab])

  // No-op unless config.js carries a FIREBASE block, and idempotent so StrictMode's
  // double-invoked effect loads the SDK once. Seeding the user properties here means every
  // event is segmented by language and tenancy, including the first one.
  useEffect(() => {
    initAnalytics()
    setAnalyticsUserProperties({
      // Taken from i18n rather than the language store: i18n owns the detected language,
      // and a region suffix ("en-US") would fragment the report.
      language: i18n.language?.split('-')[0],
      tenancy: isSingleTenantMode() ? 'single' : 'multi',
    })
  }, [])

  useIdleTimeout({
    onIdle: () => void useAuthStore.getState().endIdleSession(),
    isActive: isAuthenticated,
    scope: accountScope,
  })

  return (
    <QueryProvider>
      <ErrorBoundary>
        <RouterProvider router={router} />
      </ErrorBoundary>
    </QueryProvider>
  )
}

export default App
