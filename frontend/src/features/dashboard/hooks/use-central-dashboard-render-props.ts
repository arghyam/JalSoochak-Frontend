import type { ComponentProps } from 'react'
import type { DashboardFilters } from '../components/filters/dashboard-filters'
import type { DashboardMapPerformanceSection } from '../components/central-dashboard/dashboard-map-performance-section'
import type { DashboardLayoutRenderer } from '../components/layout/dashboard-layout-renderer'
import type { MonthlyTrendPoint } from '../components/charts/monthly-trend-chart'
import type {
  DashboardWidgetData,
  KpiSummaryWidgetData,
  SchemeSortDirection,
} from '../components/widgets/dashboard-widget-props'
import type {
  DashboardData,
  EntityPerformance,
  PumpOperatorPerformanceData,
  QuantityTimeTrendUnit,
  SchemePerformanceSortBy,
  VillagePumpOperatorDetails,
  WaterSupplyOutageData,
} from '../types'
import type { ResolvedLevelLayout } from '../types/dashboard-layout'
import type {
  OutageTimeScaleTab,
  PerformanceTimeScaleTab,
} from '../utils/central-dashboard-helpers'

type DashboardFiltersProps = ComponentProps<typeof DashboardFilters>
type DashboardMapPerformanceSectionProps = ComponentProps<typeof DashboardMapPerformanceSection>
type DashboardLayoutRendererProps = ComponentProps<typeof DashboardLayoutRenderer>

type BuildCentralDashboardRenderPropsParams = DashboardFiltersProps & {
  layout: ResolvedLevelLayout
  isLayoutResolving: boolean
  activeLeafSelection: string
  allSchemeIds: number[]
  analyticsParentId?: number
  derivedVillageSchemeId?: number
  districtMapChartData: DashboardMapPerformanceSectionProps['mapProps']['data']
  effectiveHoveredOverallPerformanceRow: DashboardMapPerformanceSectionProps['mapProps']['hoveredRegion']
  effectiveSelectedState: string
  endDate: string
  filteredNationalDashboardBoundary?: DashboardMapPerformanceSectionProps['mapProps']['nationalBoundaryGeoJson']
  handleMapRegionClick: DashboardMapPerformanceSectionProps['mapProps']['onStateClick']
  handleOverallPerformanceRowClick: DashboardMapPerformanceSectionProps['onOverallPerformanceRowClick']
  handleStateHover: DashboardMapPerformanceSectionProps['mapProps']['onStateHover']
  hierarchyType: 'LGD' | 'DEPARTMENT' | 'DEPARTMENTAL' | 'DEPT'
  isBlockSelected: boolean
  isCentralLandingView: boolean
  isDistrictMapLoading: boolean
  isDistrictSelected: boolean
  isGramPanchayatSelected: boolean
  isMapDataLoading: boolean
  isMapDistrictView: boolean
  isMapFullscreen: boolean
  isMapRegularityView: boolean
  isNationalSchemeQuantityPeriodicFetching: boolean
  isNationalSchemeRegularityPeriodicFetching: boolean
  isOutageDistributionLoading: boolean
  isOutageReasonsError: boolean
  isOutageReasonsLoading: boolean
  isOutageTimeViewEnabled: boolean
  isOutageTrendError: boolean
  isOverallPerformanceError: boolean
  isOverallPerformanceLoading: boolean
  isQuantityPerformanceError: boolean
  isQuantityPerformanceLoading: boolean
  isQuantityTimeTrendError: boolean
  isReadingSubmissionRateError: boolean
  isReadingSubmissionRateLoading: boolean
  isReadingSubmissionStatusError: boolean
  isReadingSubmissionStatusLoading: boolean
  isRegularityPerformanceError: boolean
  isRegularityPerformanceLoading: boolean
  isRegularityTimeTrendError: boolean
  isSchemeDownloading: boolean
  isSchemePerformanceError: boolean
  isSchemePerformanceLoading: boolean
  isSchemeRegularityPeriodicFetching: boolean
  isStateSelected: boolean
  isWaterQuantityPeriodicAwaitingParams: boolean
  isWaterQuantityPeriodicFetching: boolean
  mapChartData: DashboardMapPerformanceSectionProps['mapProps']['data']
  onOutageDistributionTimeScaleTabChange: (timeScale: OutageTimeScaleTab) => void
  onQuantityTimeScaleTabChange: (timeScale: PerformanceTimeScaleTab) => void
  onRegularityTimeScaleTabChange: (timeScale: PerformanceTimeScaleTab) => void
  onSchemeDownload: () => void
  onSchemeListRetry: () => void
  onSchemePageChange: (page: number) => void
  onSchemeSortChange: (sortBy: SchemePerformanceSortBy, direction: SchemeSortDirection) => void
  operatorsPerformanceTable: PumpOperatorPerformanceData[]
  outageDistributionTimeScaleTab: OutageTimeScaleTab
  overallPerformanceEntityLabel: string
  overallPerformanceScrollHeight: string
  overallPerformanceTableData: DashboardMapPerformanceSectionProps['overallPerformanceTableData']
  performanceSummaryCardMaxHeight: DashboardMapPerformanceSectionProps['performanceSummaryCardMaxHeight']
  performanceSummaryTitle: string
  pumpOperatorsTotal: number
  quantityPerformanceData: EntityPerformance[]
  quantityTimeScaleTab: PerformanceTimeScaleTab
  quantityTimeTrendData: MonthlyTrendPoint[]
  regularityPerformanceData: EntityPerformance[]
  regularityTimeScaleTab: PerformanceTimeScaleTab
  regularityTimeTrendData: MonthlyTrendPoint[]
  /** The dashboard data with the analytics answers merged in. */
  resolvedDashboardData: DashboardData
  schemePerformancePage: number
  schemeSortBy: SchemePerformanceSortBy
  schemeSortDir: SchemeSortDirection
  screenDateFormat: string
  setHoveredOverallPerformanceRow: DashboardMapPerformanceSectionProps['onOverallPerformanceRowHover']
  setIsMapDistrictView: (value: boolean) => void
  setIsMapFullscreen: (value: boolean | ((previous: boolean) => boolean)) => void
  setIsMapRegularityView: DashboardMapPerformanceSectionProps['mapProps']['onRegularityViewChange']
  shouldShowMapAlongsidePerformance: boolean
  startDate: string
  supplySubmissionRateData: EntityPerformance[]
  /** The child regions' plural label, such as "Blocks" or "Zones". */
  supplySubmissionRateLabel: string
  tableDateFormat: string
  tenantBoundaryParentGeoJson?: DashboardMapPerformanceSectionProps['mapProps']['parentBoundaryGeoJson']
  tenantCode?: string
  totalSchemePages: number
  villagePumpOperatorDetails: VillagePumpOperatorDetails
  visibleCoreMetrics: KpiSummaryWidgetData['metrics']
  waterSupplyOutageDistributionData: WaterSupplyOutageData[]
  waterSupplyOutagesData: WaterSupplyOutageData[]
}

export function buildCentralDashboardRenderProps({
  layout,
  isLayoutResolving,
  activeLeafSelection,
  allSchemeIds,
  analyticsParentId,
  derivedVillageSchemeId,
  districtMapChartData,
  effectiveHoveredOverallPerformanceRow,
  effectiveSelectedState,
  endDate,
  filteredNationalDashboardBoundary,
  handleMapRegionClick,
  handleOverallPerformanceRowClick,
  handleStateHover,
  hierarchyType,
  isBlockSelected,
  isCentralLandingView,
  isDistrictMapLoading,
  isDistrictSelected,
  isGramPanchayatSelected,
  isMapDataLoading,
  isMapDistrictView,
  isMapFullscreen,
  isMapRegularityView,
  isNationalSchemeQuantityPeriodicFetching,
  isNationalSchemeRegularityPeriodicFetching,
  isOutageDistributionLoading,
  isOutageReasonsError,
  isOutageReasonsLoading,
  isOutageTimeViewEnabled,
  isOutageTrendError,
  isOverallPerformanceError,
  isOverallPerformanceLoading,
  isQuantityPerformanceError,
  isQuantityPerformanceLoading,
  isQuantityTimeTrendError,
  isReadingSubmissionRateError,
  isReadingSubmissionRateLoading,
  isReadingSubmissionStatusError,
  isReadingSubmissionStatusLoading,
  isRegularityPerformanceError,
  isRegularityPerformanceLoading,
  isRegularityTimeTrendError,
  isSchemeDownloading,
  isSchemePerformanceError,
  isSchemePerformanceLoading,
  isSchemeRegularityPeriodicFetching,
  isStateSelected,
  isWaterQuantityPeriodicAwaitingParams,
  isWaterQuantityPeriodicFetching,
  mapChartData,
  onOutageDistributionTimeScaleTabChange,
  onQuantityTimeScaleTabChange,
  onRegularityTimeScaleTabChange,
  onSchemeDownload,
  onSchemeListRetry,
  onSchemePageChange,
  onSchemeSortChange,
  operatorsPerformanceTable,
  outageDistributionTimeScaleTab,
  overallPerformanceEntityLabel,
  overallPerformanceScrollHeight,
  overallPerformanceTableData,
  performanceSummaryCardMaxHeight,
  performanceSummaryTitle,
  pumpOperatorsTotal,
  quantityPerformanceData,
  quantityTimeScaleTab,
  quantityTimeTrendData,
  regularityPerformanceData,
  regularityTimeScaleTab,
  regularityTimeTrendData,
  resolvedDashboardData,
  schemePerformancePage,
  schemeSortBy,
  schemeSortDir,
  screenDateFormat,
  setHoveredOverallPerformanceRow,
  setIsMapDistrictView,
  setIsMapFullscreen,
  setIsMapRegularityView,
  shouldShowMapAlongsidePerformance,
  startDate,
  supplySubmissionRateData,
  supplySubmissionRateLabel,
  tableDateFormat,
  tenantBoundaryParentGeoJson,
  tenantCode,
  totalSchemePages,
  villagePumpOperatorDetails,
  visibleCoreMetrics,
  waterSupplyOutageDistributionData,
  waterSupplyOutagesData,
  ...filterProps
}: BuildCentralDashboardRenderPropsParams) {
  // The widgets start afresh when the state changes on the national page or level 1, and when the
  // leaf's location or scheme changes; deeper levels keep their view-by across selections.
  const performanceScreenKey =
    isStateSelected && !isDistrictSelected && !isBlockSelected && !isGramPanchayatSelected
      ? `state:${effectiveSelectedState}`
      : !isStateSelected &&
          !isDistrictSelected &&
          !isBlockSelected &&
          !isGramPanchayatSelected &&
          !activeLeafSelection
        ? 'central'
        : undefined
  const selectionKey = activeLeafSelection
    ? `${activeLeafSelection}:${derivedVillageSchemeId ?? 'unknown-scheme'}`
    : performanceScreenKey
  const isQuantityTimeTrendLoading = isCentralLandingView
    ? isNationalSchemeQuantityPeriodicFetching
    : isWaterQuantityPeriodicFetching
  // Must match the series picked in `use-central-dashboard-performance-data.ts`.
  const quantityTimeTrendUnit: QuantityTimeTrendUnit = isCentralLandingView ? 'lpcd' : 'litres'
  const isRegularityTimeTrendLoading = isCentralLandingView
    ? isNationalSchemeRegularityPeriodicFetching
    : isSchemeRegularityPeriodicFetching

  const widgetData: DashboardWidgetData = {
    childEntityLabel: supplySubmissionRateLabel,
    chartDateFormat: screenDateFormat,
    kpiSummary: {
      metrics: visibleCoreMetrics,
      showIcons: isCentralLandingView,
    },
    mapPerformance: {
      activeLeafSelection,
      shouldShowMapAlongsidePerformance,
      isMapFullscreen,
      onMapFullscreenClose: () => setIsMapFullscreen(false),
      performanceSummaryCardMaxHeight,
      performanceSummaryTitle,
      overallPerformanceTableData,
      isOverallPerformanceLoading,
      isOverallPerformanceError,
      overallPerformanceEntityLabel,
      overallPerformanceScrollHeight,
      onOverallPerformanceRowClick: handleOverallPerformanceRowClick,
      onOverallPerformanceRowHover: setHoveredOverallPerformanceRow,
      mapProps: {
        data: isMapDistrictView && isCentralLandingView ? districtMapChartData : mapChartData,
        tooltipData: overallPerformanceTableData,
        nationalBoundaryGeoJson: isCentralLandingView
          ? filteredNationalDashboardBoundary
          : undefined,
        parentBoundaryGeoJson: isCentralLandingView ? undefined : tenantBoundaryParentGeoJson,
        isLoading:
          isMapDistrictView && isCentralLandingView ? isDistrictMapLoading : isMapDataLoading,
        mapName:
          isMapDistrictView && isCentralLandingView
            ? 'india-district-view'
            : isCentralLandingView
              ? 'india'
              : `tenant-boundary-${hierarchyType.toLowerCase()}-${analyticsParentId}`,
        onStateClick: handleMapRegionClick,
        onStateHover: handleStateHover,
        onFullscreenToggle: () => setIsMapFullscreen((previous) => !previous),
        isRegularityView: isMapRegularityView,
        onRegularityViewChange: setIsMapRegularityView,
        hoveredRegion: effectiveHoveredOverallPerformanceRow,
        showViewTabs: isCentralLandingView,
        mapViewMode: isMapDistrictView ? 'district' : 'state',
        onMapViewModeChange: (mode) => setIsMapDistrictView(mode === 'district'),
        stateBorderData: isMapDistrictView && isCentralLandingView ? mapChartData : undefined,
      },
    },
    regularity: {
      geography: {
        data: regularityPerformanceData,
        isLoading: isRegularityPerformanceLoading,
        isError: isRegularityPerformanceError,
      },
      timeTrend: {
        data: regularityTimeTrendData,
        isLoading: isRegularityTimeTrendLoading,
        isError: isRegularityTimeTrendError,
      },
      timeScale: regularityTimeScaleTab,
      onTimeScaleChange: onRegularityTimeScaleTabChange,
    },
    quantity: {
      geography: {
        data: quantityPerformanceData,
        isLoading: isQuantityPerformanceLoading,
        isError: isQuantityPerformanceError,
      },
      timeTrend: {
        data: quantityTimeTrendData,
        isLoading: isQuantityTimeTrendLoading,
        isError: isQuantityTimeTrendError,
      },
      timeTrendUnit: quantityTimeTrendUnit,
      isTimeTrendAwaitingParams: isCentralLandingView
        ? false
        : isWaterQuantityPeriodicAwaitingParams,
      timeScale: quantityTimeScaleTab,
      onTimeScaleChange: onQuantityTimeScaleTabChange,
    },
    supplyOutage: {
      reasons: {
        data: waterSupplyOutagesData,
        isLoading: isOutageReasonsLoading,
        isError: isOutageReasonsError,
      },
      distribution: {
        byRegion: waterSupplyOutageDistributionData,
        overTime: resolvedDashboardData.supplyOutageTrend ?? [],
        isLoading: isOutageDistributionLoading,
        isOverTimeError: isOutageTrendError,
      },
      isTimeViewEnabled: isOutageTimeViewEnabled,
      timeScale: outageDistributionTimeScaleTab,
      onTimeScaleChange: onOutageDistributionTimeScaleTabChange,
    },
    readingSubmissionStatus: {
      data: resolvedDashboardData.readingSubmissionStatus,
      isLoading: isReadingSubmissionStatusLoading,
      isError: isReadingSubmissionStatusError,
    },
    readingSubmissionRate: {
      data: supplySubmissionRateData,
      isLoading: isReadingSubmissionRateLoading,
      isError: isReadingSubmissionRateError,
    },
    // Scheme Status and the table read the same scheme-performance query.
    schemePerformance: {
      statusCounts: {
        data: {
          workStatus: resolvedDashboardData.schemeWorkStatusCounts ?? [],
          operatingStatus: resolvedDashboardData.schemeOperatingStatusCounts ?? [],
          total: pumpOperatorsTotal,
        },
        isLoading: isSchemePerformanceLoading,
        isError: isSchemePerformanceError,
      },
      table: {
        data: operatorsPerformanceTable,
        isLoading: isSchemePerformanceLoading,
        isError: isSchemePerformanceError,
        page: schemePerformancePage,
        totalPages: totalSchemePages,
        onPageChange: onSchemePageChange,
        sortBy: schemeSortBy,
        sortDirection: schemeSortDir,
        onSortChange: onSchemeSortChange,
        isDownloading: isSchemeDownloading,
        onDownload: onSchemeDownload,
      },
    },
    readingCompliance: {
      pumpOperator: villagePumpOperatorDetails,
      tenantCode,
      schemeId: derivedVillageSchemeId,
      schemeIds: allSchemeIds,
      isSchemeListLoading: isSchemePerformanceLoading,
      isSchemeListError: isSchemePerformanceError,
      onSchemeListRetry,
      startDate,
      endDate,
      tableDateFormat,
    },
  }

  return {
    filterProps: filterProps satisfies DashboardFiltersProps,
    isLayoutResolving,
    layoutProps: {
      layout,
      data: widgetData,
      selectionKey,
    } satisfies DashboardLayoutRendererProps,
  }
}
