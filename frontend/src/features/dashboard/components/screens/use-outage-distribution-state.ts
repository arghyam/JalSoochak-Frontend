import { useMemo } from 'react'
import type { WaterSupplyOutageData } from '../../types'
import type { MonthlyTrendPoint } from '../charts/monthly-trend-chart'
import { hasRenderableSupplyOutageReasons } from '../../utils/supply-outage'

type UseOutageDistributionStateParams = {
  waterSupplyOutagesData: WaterSupplyOutageData[]
  waterSupplyOutageDistributionData: WaterSupplyOutageData[]
  outageDistributionTimeTrendData: MonthlyTrendPoint[]
}

export function useOutageDistributionState({
  waterSupplyOutagesData,
  waterSupplyOutageDistributionData,
  outageDistributionTimeTrendData,
}: UseOutageDistributionStateParams) {
  const hasOutageReasonsData = useMemo(
    () => hasRenderableSupplyOutageReasons(waterSupplyOutagesData),
    [waterSupplyOutagesData]
  )

  const hasGeographyData = waterSupplyOutageDistributionData.length > 0
  const hasTimeTrendData = outageDistributionTimeTrendData.length > 0

  // Disabled only when neither view can draw, so an empty or failed view never traps the user.
  const isOutageDistributionSelectDisabled =
    !hasOutageReasonsData || (!hasGeographyData && !hasTimeTrendData)

  return {
    hasOutageReasonsData,
    hasGeographyData,
    hasTimeTrendData,
    isOutageDistributionSelectDisabled,
  }
}
