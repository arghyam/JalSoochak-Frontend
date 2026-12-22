import { renderHook } from '@testing-library/react'
import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals'
import {
  ACTIVITY_WRITE_INTERVAL_MS,
  getLastActivityStorageKey,
  useIdleTimeout,
} from './use-idle-timeout'

const IDLE_EVENTS = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll']

function shareActivity(at: number, scope = '') {
  localStorage.setItem(getLastActivityStorageKey(scope), String(at))
}

function readSharedActivity(scope = ''): number | null {
  const value = localStorage.getItem(getLastActivityStorageKey(scope))
  return value === null ? null : Number(value)
}

describe('useIdleTimeout', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    localStorage.clear()
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('does not attach idle event listeners when isActive is false', () => {
    const onIdle = jest.fn()
    const addSpy = jest.spyOn(document, 'addEventListener')

    renderHook(() => useIdleTimeout({ onIdle, isActive: false, timeout: 1000 }))

    const registeredEvents = addSpy.mock.calls.map((args) => args[0])
    IDLE_EVENTS.forEach((event) => {
      expect(registeredEvents).not.toContain(event)
    })
  })

  it('does not call onIdle when isActive is false and timeout elapses', () => {
    const onIdle = jest.fn()

    renderHook(() => useIdleTimeout({ onIdle, isActive: false, timeout: 1000 }))

    jest.advanceTimersByTime(2000)

    expect(onIdle).not.toHaveBeenCalled()
  })

  it('attaches all five event listeners when isActive is true', () => {
    const onIdle = jest.fn()
    const addSpy = jest.spyOn(document, 'addEventListener')

    renderHook(() => useIdleTimeout({ onIdle, isActive: true, timeout: 1000 }))

    IDLE_EVENTS.forEach((event) => {
      expect(addSpy).toHaveBeenCalledWith(event, expect.any(Function), { passive: true })
    })
  })

  it('calls onIdle after the timeout elapses with no activity', () => {
    const onIdle = jest.fn()

    renderHook(() => useIdleTimeout({ onIdle, isActive: true, timeout: 5000 }))

    jest.advanceTimersByTime(4999)
    expect(onIdle).not.toHaveBeenCalled()

    jest.advanceTimersByTime(1)
    expect(onIdle).toHaveBeenCalledTimes(1)
  })

  it('resets the timer on activity, delaying the onIdle call', () => {
    const onIdle = jest.fn()

    renderHook(() => useIdleTimeout({ onIdle, isActive: true, timeout: 5000 }))

    jest.advanceTimersByTime(4000)
    document.dispatchEvent(new Event('mousemove'))

    // 4s after reset — should not have fired yet
    jest.advanceTimersByTime(4000)
    expect(onIdle).not.toHaveBeenCalled()

    // full timeout after last reset
    jest.advanceTimersByTime(1000)
    expect(onIdle).toHaveBeenCalledTimes(1)
  })

  it('removes all event listeners on unmount', () => {
    const onIdle = jest.fn()
    const removeSpy = jest.spyOn(document, 'removeEventListener')

    const { unmount } = renderHook(() => useIdleTimeout({ onIdle, isActive: true, timeout: 5000 }))

    unmount()

    IDLE_EVENTS.forEach((event) => {
      expect(removeSpy).toHaveBeenCalledWith(event, expect.any(Function))
    })
  })

  it('does not call onIdle after unmount', () => {
    const onIdle = jest.fn()

    const { unmount } = renderHook(() => useIdleTimeout({ onIdle, isActive: true, timeout: 1000 }))

    unmount()
    jest.advanceTimersByTime(5000)

    expect(onIdle).not.toHaveBeenCalled()
  })

  it('starts tracking when isActive changes from false to true', () => {
    const onIdle = jest.fn()

    const { rerender } = renderHook(
      ({ isActive }: { isActive: boolean }) => useIdleTimeout({ onIdle, isActive, timeout: 1000 }),
      { initialProps: { isActive: false } }
    )

    jest.advanceTimersByTime(2000)
    expect(onIdle).not.toHaveBeenCalled()

    rerender({ isActive: true })
    jest.advanceTimersByTime(1000)

    expect(onIdle).toHaveBeenCalledTimes(1)
  })

  it('stops tracking when isActive changes from true to false', () => {
    const onIdle = jest.fn()

    const { rerender } = renderHook(
      ({ isActive }: { isActive: boolean }) => useIdleTimeout({ onIdle, isActive, timeout: 1000 }),
      { initialProps: { isActive: true } }
    )

    rerender({ isActive: false })
    jest.advanceTimersByTime(5000)

    expect(onIdle).not.toHaveBeenCalled()
  })

  it('uses the latest onIdle callback without re-mounting listeners', () => {
    const onIdle1 = jest.fn()
    const onIdle2 = jest.fn()

    const { rerender } = renderHook(
      ({ onIdle }: { onIdle: () => void }) =>
        useIdleTimeout({ onIdle, isActive: true, timeout: 1000 }),
      { initialProps: { onIdle: onIdle1 } }
    )

    rerender({ onIdle: onIdle2 })
    jest.advanceTimersByTime(1000)

    expect(onIdle1).not.toHaveBeenCalled()
    expect(onIdle2).toHaveBeenCalledTimes(1)
  })

  it('shares the start time with other tabs', () => {
    renderHook(() =>
      useIdleTimeout({ onIdle: jest.fn(), isActive: true, timeout: 5000, scope: 'account-a' })
    )

    expect(readSharedActivity('account-a')).toBe(Date.now())
  })

  it('shares activity with other tabs at most once per write interval', () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem')
    renderHook(() => useIdleTimeout({ onIdle: jest.fn(), isActive: true, timeout: 60_000 }))
    expect(setItem).toHaveBeenCalledTimes(1)

    document.dispatchEvent(new Event('mousemove'))
    expect(setItem).toHaveBeenCalledTimes(1)

    jest.advanceTimersByTime(ACTIVITY_WRITE_INTERVAL_MS)
    document.dispatchEvent(new Event('keydown'))

    expect(setItem).toHaveBeenCalledTimes(2)
    expect(readSharedActivity()).toBe(Date.now())
  })

  it('waits out activity recorded by another tab', () => {
    const onIdle = jest.fn()
    renderHook(() => useIdleTimeout({ onIdle, isActive: true, timeout: 5000 }))

    jest.advanceTimersByTime(4000)
    shareActivity(Date.now())

    jest.advanceTimersByTime(4999)
    expect(onIdle).not.toHaveBeenCalled()

    jest.advanceTimersByTime(1)
    expect(onIdle).toHaveBeenCalledTimes(1)
  })

  it('ignores a shared activity time in the future', () => {
    const onIdle = jest.fn()
    renderHook(() => useIdleTimeout({ onIdle, isActive: true, timeout: 5000 }))

    shareActivity(Date.now() + 60 * 60 * 1000)
    jest.advanceTimersByTime(5000)

    expect(onIdle).toHaveBeenCalledTimes(1)
  })

  it('ignores an unreadable shared activity time', () => {
    const onIdle = jest.fn()
    renderHook(() => useIdleTimeout({ onIdle, isActive: true, timeout: 5000 }))

    localStorage.setItem(getLastActivityStorageKey(''), 'not-a-number')
    jest.advanceTimersByTime(5000)

    expect(onIdle).toHaveBeenCalledTimes(1)
  })

  it('ignores activity shared under another scope', () => {
    const onIdle = jest.fn()
    renderHook(() => useIdleTimeout({ onIdle, isActive: true, timeout: 5000, scope: 'account-a' }))

    jest.advanceTimersByTime(4000)
    shareActivity(Date.now(), 'account-b')
    jest.advanceTimersByTime(1000)

    expect(onIdle).toHaveBeenCalledTimes(1)
  })

  it("keeps another account's tabs from overwriting this account's activity", () => {
    const onIdle = jest.fn()
    renderHook(() => useIdleTimeout({ onIdle, isActive: true, timeout: 5000, scope: 'account-a' }))

    jest.advanceTimersByTime(4000)
    shareActivity(Date.now(), 'account-a')
    renderHook(() =>
      useIdleTimeout({ onIdle: jest.fn(), isActive: true, timeout: 5000, scope: 'account-b' })
    )
    jest.advanceTimersByTime(1000)

    expect(onIdle).not.toHaveBeenCalled()
    expect(readSharedActivity('account-a')).toBe(Date.now() - 1000)
  })

  it('restarts tracking under a new scope', () => {
    const onIdle = jest.fn()
    const { rerender } = renderHook(
      ({ scope }) => useIdleTimeout({ onIdle, isActive: true, timeout: 5000, scope }),
      { initialProps: { scope: 'account-a' } }
    )

    jest.advanceTimersByTime(4000)
    rerender({ scope: 'account-b' })

    expect(readSharedActivity('account-b')).toBe(Date.now())
    jest.advanceTimersByTime(4999)
    expect(onIdle).not.toHaveBeenCalled()
    jest.advanceTimersByTime(1)
    expect(onIdle).toHaveBeenCalledTimes(1)
  })

  it('falls back to per-tab detection when storage is unavailable', () => {
    const denied = () => {
      throw new Error('Storage disabled')
    }
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(denied)
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(denied)
    const onIdle = jest.fn()

    renderHook(() => useIdleTimeout({ onIdle, isActive: true, timeout: 5000 }))
    jest.advanceTimersByTime(5000)

    expect(onIdle).toHaveBeenCalledTimes(1)
  })
})
