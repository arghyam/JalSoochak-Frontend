import type { ComponentProps } from 'react'
import type { SchemeStatusCount } from '@/shared/constants/scheme-status'
import type {
  EntityPerformance,
  PumpOperatorPerformanceData,
  QuantityTimeTrendUnit,
  ReadingSubmissionStatusData,
  SchemePerformanceSortBy,
  VillagePumpOperatorDetails,
  WaterSupplyOutageData,
} from '../../types'
import type {
  DashboardKpi,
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

type DashboardKpiGridProps = ComponentProps<typeof DashboardKpiGrid>

/** A KPI tile, named by the KPI it shows so the `kpis` option can pick and order it. */
export type KpiSummaryMetric = DashboardKpiGridProps['metrics'][number] & {
  readonly id: DashboardKpi
}

export type KpiSummaryWidgetData = Omit<DashboardKpiGridProps, 'metrics'> & {
  /** Every tile the level can show, in the default order. */
  readonly metrics: readonly KpiSummaryMetric[]
}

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
    /** The time-trend query failed. Only the time view shows it; `byRegion` still draws. */
    readonly isOverTimeError: boolean
  }
  /** False for a one-day range, which has no time view. */
  readonly isTimeViewEnabled: boolean
  readonly timeScale: OutageTimeScaleTab
  readonly onTimeScaleChange: (timeScale: OutageTimeScaleTab) => void
}

export type SchemeStatusCounts = {
  readonly workStatus: SchemeStatusCount[]
  readonly operatingStatus: SchemeStatusCount[]
  /** Every scheme in the selection. */
  readonly total: number
}

export type SchemeSortDirection = 'asc' | 'desc'

export type SchemePerformanceTableData = WidgetQueryState<PumpOperatorPerformanceData[]> & {
  /** The page shown, from 1. */
  readonly page: number
  readonly totalPages: number
  readonly onPageChange: (page: number) => void
  readonly sortBy: SchemePerformanceSortBy
  readonly sortDirection: SchemeSortDirection
  readonly onSortChange: (sortBy: SchemePerformanceSortBy, direction: SchemeSortDirection) => void
  readonly isDownloading: boolean
  readonly onDownload: () => void
}

/** Both come from the scheme-performance query. */
export type SchemePerformanceWidgetData = {
  readonly statusCounts: WidgetQueryState<SchemeStatusCounts>
  /** The page of schemes the table shows. */
  readonly table: SchemePerformanceTableData
}

/** The leaf's pump operators and their readings; the widget loads them itself. */
export type ReadingComplianceWidgetData = {
  /** The leaf's scheme, shown until the pump-operator calls answer. */
  readonly pumpOperator: VillagePumpOperatorDetails
  readonly tenantCode?: string
  /** The scheme picked at the leaf. */
  readonly schemeId?: number
  /** Every scheme at the leaf: the table lists one scheme's readings at a time. */
  readonly schemeIds: number[]
  /** The state of the scheme list, shown while there is no scheme to draw. */
  readonly isSchemeListLoading: boolean
  readonly isSchemeListError: boolean
  readonly onSchemeListRetry: () => void
  readonly startDate?: string
  readonly endDate?: string
  /** The date format of the operator's last submission and the readings. */
  readonly tableDateFormat?: string
}

/** Everything the widgets draw, built once per render of the dashboard. */
export type DashboardWidgetData = {
  /** The child regions' plural label ("Blocks", "Zones"), shown on geography axes. */
  readonly childEntityLabel: string
  /** The date format of chart axes and tooltips. */
  readonly chartDateFormat?: string
  readonly kpiSummary: KpiSummaryWidgetData
  readonly mapPerformance: ComponentProps<typeof DashboardMapPerformanceSection>
  readonly regularity: PerformanceWidgetData
  readonly quantity: QuantityWidgetData
  readonly supplyOutage: SupplyOutageWidgetData
  readonly readingSubmissionStatus: WidgetQueryState<ReadingSubmissionStatusData[]>
  /** The submission rate of each child region, on an axis labelled `childEntityLabel`. */
  readonly readingSubmissionRate: WidgetQueryState<EntityPerformance[]>
  readonly schemePerformance: SchemePerformanceWidgetData
  readonly readingCompliance: ReadingComplianceWidgetData
}

export type DashboardWidgetProps<T extends DashboardWidgetType> = {
  /** The level being drawn: it picks the per-level labels and the leaf's time-only charts. */
  readonly level: DashboardLevelKey
  readonly options: DashboardWidgetOptionsByType[T]
  readonly data: DashboardWidgetData
}
