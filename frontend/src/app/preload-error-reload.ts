import { useAuthStore } from '@/app/store'
import { reloadPage } from '@/shared/utils/reload-page'

export const PRELOAD_RELOAD_STORAGE_KEY = 'preload-error-reload-at'
export const PRELOAD_RELOAD_COOLDOWN_MS = 60_000

function claimReload(): boolean {
  try {
    const now = Date.now()
    const lastReloadAt = Number(sessionStorage.getItem(PRELOAD_RELOAD_STORAGE_KEY))
    if (now - lastReloadAt < PRELOAD_RELOAD_COOLDOWN_MS) return false
    sessionStorage.setItem(PRELOAD_RELOAD_STORAGE_KEY, String(now))
    return true
  } catch {
    // Without storage there is no loop guard, so leave the error to the error boundary.
    return false
  }
}

/**
 * A deploy removes the previous build's hashed chunks, so an open tab fails to load its next
 * lazy page. Reload once to pick up the new build; a repeat failure within the cooldown falls
 * through to the error boundary instead of looping. A locked tab never reloads on its own: startup
 * would sign it back in while the refresh cookie is still valid.
 */
export function registerPreloadErrorReload(): () => void {
  const handlePreloadError = (event: Event) => {
    if (useAuthStore.getState().sessionExpired || !claimReload()) return
    event.preventDefault()
    reloadPage()
  }

  window.addEventListener('vite:preloadError', handlePreloadError)
  return () => window.removeEventListener('vite:preloadError', handlePreloadError)
}
