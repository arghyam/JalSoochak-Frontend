import { useEffect, useRef } from 'react'

interface UseIdleTimeoutOptions {
  timeout?: number
  onIdle: () => void
  isActive: boolean
}

const IDLE_EVENTS = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'] as const

/** Shared by every tab, so activity in one tab keeps the others from going idle. */
export const LAST_ACTIVITY_STORAGE_KEY = 'last-activity-at'

/** Other tabs may see activity up to this late, which is negligible against the timeout. */
export const ACTIVITY_WRITE_INTERVAL_MS = 5_000

function readSharedLastActivity(now: number): number {
  try {
    const value = Number(localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY))
    // A future timestamp can't be real activity and would postpone the timeout indefinitely.
    return Number.isFinite(value) && value <= now ? value : 0
  } catch {
    return 0
  }
}

function writeSharedLastActivity(at: number): void {
  try {
    localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(at))
  } catch {
    // Storage unavailable: idle detection stays per tab.
  }
}

export function useIdleTimeout({
  timeout = 30 * 60 * 1000,
  onIdle,
  isActive,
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
    writeSharedLastActivity(lastActivityAt)

    // Fires at the earliest possible deadline, then waits out any activity seen since.
    const checkIdle = () => {
      const now = Date.now()
      const lastSeenAt = Math.max(lastActivityAt, readSharedLastActivity(now))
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
        writeSharedLastActivity(lastActivityAt)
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
  }, [isActive, timeout])
}
