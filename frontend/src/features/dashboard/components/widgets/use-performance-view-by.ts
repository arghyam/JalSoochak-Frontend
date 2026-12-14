import { useState } from 'react'
import type { ViewByValue } from '@/shared/components/common'
import type { DashboardLevelKey } from '../../types/dashboard-layout'
import { getDashboardLevelKind } from '../../utils/dashboard-layout/widget-catalog'

/**
 * A performance chart's view. Above the leaf the user picks geography or time; a leaf has no child
 * regions, so it shows time only.
 */
export function usePerformanceViewBy(level: DashboardLevelKey) {
  const isTimeOnly = getDashboardLevelKind(level) === 'leaf'
  const [viewBy, setViewBy] = useState<ViewByValue>('geography')

  return {
    isTimeOnly,
    viewBy: isTimeOnly ? ('time' as const) : viewBy,
    setViewBy,
  }
}
