import { useEffect, useRef } from 'react'

interface UseIdleTimeoutOptions {
  timeout?: number
  onIdle: () => void
  isActive: boolean
  /** Tabs share activity only within the same scope, such as the signed-in account. */
  scope?: string
}

const IDLE_EVENTS = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'] as const

/** Other tabs may see activity up to this late, which is negligible against the timeout. */
export const ACTIVITY_WRITE_INTERVAL_MS = 5_000

/**
 * Shared by every tab in the scope, so activity in one keeps the others from going idle. One key
 * per scope stops another account's tabs from overwriting the activity keeping this one signed in.
 */
export function getLastActivityStorageKey(scope: string): string {
  return `last-activity-at:${scope}`
}

function readSharedLastActivity(scope: string, now: number): number {
  try {
    const at = Number(localStorage.getItem(getLastActivityStorageKey(scope)))
    // A future timestamp can't be real activity and would postpone the timeout indefinitely.
    return Number.isFinite(at) && at <= now ? at : 0
  } catch {
    return 0
  }
}

function writeSharedLastActivity(scope: string, at: number): void {
  try {
    localStorage.setItem(getLastActivityStorageKey(scope), String(at))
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
