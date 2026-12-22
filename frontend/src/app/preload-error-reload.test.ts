import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { useAuthStore } from '@/app/store'
import { reloadPage } from '@/shared/utils/reload-page'
import {
  PRELOAD_RELOAD_COOLDOWN_MS,
  PRELOAD_RELOAD_STORAGE_KEY,
  registerPreloadErrorReload,
} from './preload-error-reload'

jest.mock('@/shared/utils/reload-page', () => ({ reloadPage: jest.fn() }))
jest.mock('@/app/store', () => ({
  useAuthStore: { getState: jest.fn(() => ({ sessionExpired: false })) },
}))

const mockReloadPage = jest.mocked(reloadPage)
const mockGetAuthState = jest.mocked(useAuthStore.getState)
const NOW = 1_800_000_000_000

function dispatchPreloadError(): Event {
  const event = new Event('vite:preloadError', { cancelable: true })
  window.dispatchEvent(event)
  return event
}

describe('registerPreloadErrorReload', () => {
  let unregister: () => void

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW)
    sessionStorage.clear()
    mockReloadPage.mockClear()
    mockGetAuthState.mockReturnValue({ sessionExpired: false } as ReturnType<
      typeof useAuthStore.getState
    >)
    unregister = registerPreloadErrorReload()
  })

  afterEach(() => {
    unregister()
    jest.restoreAllMocks()
  })

  it('reloads once and suppresses the error on the first failure', () => {
    const event = dispatchPreloadError()

    expect(mockReloadPage).toHaveBeenCalledTimes(1)
    expect(event.defaultPrevented).toBe(true)
    expect(sessionStorage.getItem(PRELOAD_RELOAD_STORAGE_KEY)).toBe(String(NOW))
  })

  it('lets the error through when it reloaded within the cooldown', () => {
    sessionStorage.setItem(PRELOAD_RELOAD_STORAGE_KEY, String(NOW - PRELOAD_RELOAD_COOLDOWN_MS + 1))

    const event = dispatchPreloadError()

    expect(mockReloadPage).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })

  it('reloads again once the cooldown has passed', () => {
    sessionStorage.setItem(PRELOAD_RELOAD_STORAGE_KEY, String(NOW - PRELOAD_RELOAD_COOLDOWN_MS))

    dispatchPreloadError()

    expect(mockReloadPage).toHaveBeenCalledTimes(1)
  })

  it('treats an unreadable timestamp as no previous reload', () => {
    sessionStorage.setItem(PRELOAD_RELOAD_STORAGE_KEY, 'not-a-number')

    dispatchPreloadError()

    expect(mockReloadPage).toHaveBeenCalledTimes(1)
  })

  it('lets the error through when sessionStorage is unavailable', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    const event = dispatchPreloadError()

    expect(mockReloadPage).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })

  it('lets the error through without reloading when the session has ended', () => {
    mockGetAuthState.mockReturnValue({ sessionExpired: true } as ReturnType<
      typeof useAuthStore.getState
    >)

    const event = dispatchPreloadError()

    expect(mockReloadPage).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
    expect(sessionStorage.getItem(PRELOAD_RELOAD_STORAGE_KEY)).toBeNull()
  })

  it('stops listening once unregistered', () => {
    unregister()

    dispatchPreloadError()

    expect(mockReloadPage).not.toHaveBeenCalled()
  })
})
