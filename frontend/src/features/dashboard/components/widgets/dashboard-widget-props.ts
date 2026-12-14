import type { ComponentProps } from 'react'
import type { EntityPerformance, QuantityTimeTrendUnit, WaterSupplyOutageData } from '../../types'
import type {
  DashboardLevelKey,
  DashboardWidgetOptionsByType,
  DashboardWidgetType,
} from '../../types/dashboard-layout'
import type {
  OutageTimeScaleTab,
  PerformanceTimeScaleTab,
} from '../../utils/central-dashboard-helpers'
import type { MonthlyTrendPoint } from '../charts/monthly-trend-chart'
import type { DashboardKpiGrid } from '../central-dashboard/dashboard-kpi-grid'
import type { DashboardMapPerformanceSection } from '../central-dashboard/dashboard-map-performance-section'

/** A query's result as a widget draws it. */
export type WidgetQueryState<TData> = {
  readonly data: TData
  readonly isLoading: boolean
  readonly isError: boolean
}

export type PerformanceWidgetData = {
  /** The metric for each child region. */
  readonly geography: WidgetQueryState<EntityPerformance[]>
  /** The metric over time, at `timeScale`. */
  readonly timeTrend: WidgetQueryState<MonthlyTrendPoint[]>
  readonly timeScale: PerformanceTimeScaleTab
  readonly onTimeScaleChange: (timeScale: PerformanceTimeScaleTab) => void
}

export type QuantityWidgetData = PerformanceWidgetData & {
  /** LPCD on the national page, litres below it. */
  readonly timeTrendUnit: QuantityTimeTrendUnit
  /** The time-trend query can't start yet: the chart draws nothing rather than "no data". */
  readonly isTimeTrendAwaitingParams: boolean
}

export type SupplyOutageWidgetData = {
  /** Outage reasons summed over the selection. Its error covers the distribution too. */
  readonly reasons: WidgetQueryState<WaterSupplyOutageData[]>
  readonly distribution: {
    /** Outage reasons for each child region, from the reasons query. */
    readonly byRegion: WaterSupplyOutageData[]
    /** Outage days over time, at `timeScale`. */
    readonly overTime: MonthlyTrendPoint[]
    /** The reasons or the time-trend query is loading. */
    readonly isLoading: boolean
  }
  /** False for a one-day range, which has no time view. */
  readonly isTimeViewEnabled: boolean
  readonly timeScale: OutageTimeScaleTab
  readonly onTimeScaleChange: (timeScale: OutageTimeScaleTab) => void
}

/** Everything the widgets draw, built once per render of the dashboard. */
export type DashboardWidgetData = {
  /** The child regions' plural label ("Blocks", "Zones"), shown on geography axes. */
  readonly childEntityLabel: string
  /** The date format of chart axes and tooltips. */
  readonly chartDateFormat?: string
  readonly kpiSummary: ComponentProps<typeof DashboardKpiGrid>
  readonly mapPerformance: ComponentProps<typeof DashboardMapPerformanceSection>
  readonly regularity: PerformanceWidgetData
  readonly quantity: QuantityWidgetData
  readonly supplyOutage: SupplyOutageWidgetData
}

export type DashboardWidgetProps<T extends DashboardWidgetType> = {
  /** The level being drawn: it picks the per-level labels and the leaf's time-only charts. */
  readonly level: DashboardLevelKey
  readonly options: DashboardWidgetOptionsByType[T]
  readonly data: DashboardWidgetData
}
