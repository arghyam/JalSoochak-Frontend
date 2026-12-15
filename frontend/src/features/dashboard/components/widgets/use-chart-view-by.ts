import { useEffect, useRef, useState } from 'react'
import type { ViewByValue } from '@/shared/components/common'
import type {
  ChartViewOptions,
  DashboardLevelKey,
  DashboardTimeScale,
} from '../../types/dashboard-layout'
import type { PerformanceTimeScaleTab } from '../../utils/central-dashboard-helpers'
import { getDashboardLevelKind } from '../../utils/dashboard-layout/widget-catalog'

/** A chart's time scale; the performance and outage charts share the same five. */
type ChartTimeScale = PerformanceTimeScaleTab

const TIME_SCALES: Readonly<Record<DashboardTimeScale, ChartTimeScale>> = {
  DAY: 'day',
  WEEK: 'week',
  MONTH: 'month',
  QUARTER: 'quarter',
  YEAR: 'year',
}

type UseChartViewByParams = {
  level: DashboardLevelKey
  options: ChartViewOptions
  /** False when the time view isn't available (one day of outages): the chart shows geography. */
  isTimeViewEnabled?: boolean
  /** The scale a switch to time takes when `defaultTimeScale` isn't set. Absent: the current scale. */
  fallbackTimeScale?: ChartTimeScale
  onTimeScaleChange: (timeScale: ChartTimeScale) => void
}

/**
 * A chart's view: geography or time, opening in `defaultViewBy`. A leaf has no child regions, so it
 * shows time only. Whenever the chart enters its time view (it opens in it, the user switches to it,
 * or a one-day range widens), it takes `defaultTimeScale`; the user can change the scale afterwards.
 */
export function useChartViewBy({
  level,
  options,
  isTimeViewEnabled = true,
  fallbackTimeScale,
  onTimeScaleChange,
}: UseChartViewByParams) {
  const isTimeOnly = getDashboardLevelKind(level) === 'leaf'
  const [selectedViewBy, setSelectedViewBy] = useState<ViewByValue>(
    options.defaultViewBy === 'TIME' ? 'time' : 'geography'
  )
  const viewBy: ViewByValue = isTimeOnly ? 'time' : isTimeViewEnabled ? selectedViewBy : 'geography'
  const defaultTimeScale = options.defaultTimeScale
    ? TIME_SCALES[options.defaultTimeScale]
    : undefined

  // The time scale lives in the dashboard; read its latest setter without re-running the effect.
  const onTimeScaleChangeRef = useRef(onTimeScaleChange)
  useEffect(() => {
    onTimeScaleChangeRef.current = onTimeScaleChange
  })

  // Entering the time view without a switch: on mount, or when a one-day range widens.
  useEffect(() => {
    if (viewBy === 'time' && defaultTimeScale) onTimeScaleChangeRef.current(defaultTimeScale)
  }, [viewBy, defaultTimeScale])

  const setViewBy = (value: ViewByValue) => {
    if (value === 'time' && !isTimeViewEnabled) return
    // Set with the view, so the time view never draws at the old scale first.
    const switchTimeScale = defaultTimeScale ?? fallbackTimeScale
    if (value === 'time' && viewBy !== 'time' && switchTimeScale) {
      onTimeScaleChange(switchTimeScale)
    }
    setSelectedViewBy(value)
  }

  return { isTimeOnly, viewBy, setViewBy }
}
