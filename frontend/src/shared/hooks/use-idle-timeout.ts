import { useEffect, useRef } from 'react'

interface UseIdleTimeoutOptions {
  timeout?: number
  onIdle: () => void
  isActive: boolean
  /** Tabs share activity only within the same scope, such as the signed-in account. */
  scope?: string
}

interface SharedActivity {
  at: number
  scope: string
}

const IDLE_EVENTS = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'] as const

/** Shared by every tab, so activity in one tab keeps the others from going idle. */
export const LAST_ACTIVITY_STORAGE_KEY = 'last-activity-at'

/** Other tabs may see activity up to this late, which is negligible against the timeout. */
export const ACTIVITY_WRITE_INTERVAL_MS = 5_000

function readSharedLastActivity(scope: string, now: number): number {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY) ?? 'null')
    if (typeof value !== 'object' || value === null) return 0
    const shared = value as Partial<SharedActivity>
    // A future timestamp can't be real activity and would postpone the timeout indefinitely.
    return shared.scope === scope && typeof shared.at === 'number' && shared.at <= now
      ? shared.at
      : 0
  } catch {
    return 0
  }
}

function writeSharedLastActivity(scope: string, at: number): void {
  try {
    const shared: SharedActivity = { at, scope }
    localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, JSON.stringify(shared))
  } catch {
    // Storage unavailable: idle detection stays per tab.
  }
}

export function useIdleTimeout({
  timeout = 30 * 60 * 1000,
  onIdle,
  isActive,
  scope = '',
}: UseIdleTimeoutOptions): void {
  const onIdleRef = useRef(onIdle)

  // Keep ref current on every render so the timer callback never goes stale
  useEffect(() => {
    onIdleRef.current = onIdle
  })

  useEffect(() => {
    if (!isActive) return

    let timer: ReturnType<typeof setTimeout> | undefined
    let lastActivityAt = Date.now()
    let lastWriteAt = lastActivityAt
    writeSharedLastActivity(scope, lastActivityAt)

    // Fires at the earliest possible deadline, then waits out any activity seen since.
    const checkIdle = () => {
      const now = Date.now()
      const lastSeenAt = Math.max(lastActivityAt, readSharedLastActivity(scope, now))
      const remaining = lastSeenAt + timeout - now
      if (remaining > 0) {
        timer = setTimeout(checkIdle, remaining)
      } else {
        onIdleRef.current()
      }
    }

    const recordActivity = () => {
      lastActivityAt = Date.now()
      if (lastActivityAt - lastWriteAt >= ACTIVITY_WRITE_INTERVAL_MS) {
        lastWriteAt = lastActivityAt
        writeSharedLastActivity(scope, lastActivityAt)
      }
    }

    timer = setTimeout(checkIdle, timeout)

    IDLE_EVENTS.forEach((event) => {
      document.addEventListener(event, recordActivity, { passive: true })
    })

    return () => {
      clearTimeout(timer)
      IDLE_EVENTS.forEach((event) => {
        document.removeEventListener(event, recordActivity)
      })
    }
  }, [isActive, timeout, scope])
}
