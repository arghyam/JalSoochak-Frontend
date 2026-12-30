import { useQueries, type UseQueryResult } from '@tanstack/react-query'
import { dashboardApi } from '../services/api/dashboard-api'
import { useAverageSchemeRegularityQuery } from '../services/query/use-average-scheme-regularity-query'
import { useAverageWaterSupplyPerRegionQuery } from '../services/query/use-average-water-supply-per-region-query'
import { useContinuousSchemesQuery } from '../services/query/use-continuous-schemes-query'
import { useCriticalSchemesQuery } from '../services/query/use-critical-schemes-query'
import { dashboardQueryKeys } from '../services/query/dashboard-query-keys'
import { useNationalDashboardBoundariesQuery } from '../services/query/use-national-dashboard-boundaries-query'
import { useNationalDashboardQuery } from '../services/query/use-national-dashboard-query'
import { useNationalSchemeRegularityPeriodicQuery } from '../services/query/use-national-scheme-regularity-periodic-query'
import { useOutageReasonsPeriodicQuery } from '../services/query/use-outage-reasons-periodic-query'
import { useOutageReasonsQuery } from '../services/query/use-outage-reasons-query'
import { useReadingSubmissionRateQuery } from '../services/query/use-reading-submission-rate-query'
import { useSchemePerformanceQuery } from '../services/query/use-scheme-performance-query'
import { useSchemeRegularityPeriodicQuery } from '../services/query/use-scheme-regularity-periodic-query'
import { useSubmissionStatusQuery } from '../services/query/use-submission-status-query'
import { useTenantBoundariesQuery } from '../services/query/use-tenant-boundaries-query'
import { useTenantBoundaryGeoJsonQuery } from '../services/query/use-tenant-boundary-geojson-query'
import { useWaterQuantityPeriodicQuery } from '../services/query/use-water-quantity-periodic-query'
import { useWaterQuantityRegionWiseQuery } from '../services/query/use-water-quantity-region-wise-query'
import type { SchemePerformanceSortBy, StateUtOption } from '../types'
import type { DashboardDataNeed } from '../types/dashboard-layout'
import {
  type OutageTimeScaleTab,
  type PerformanceTimeScaleTab,
  filterNationalDashboardBoundariesByTenantIds,
  filterNationalDashboardByTenantIds,
  resolvePositiveNumber,
} from '../utils/central-dashboard-helpers'
import { getPreviousPeriodRange } from '../utils/formulas'
import type { KpiQuery } from '../utils/kpi-figure'
import { isRegionUnavailableError } from '../utils/onboarded-regions'
import { resolveWaterQuantityPeriodicScale } from '../utils/quantity-periodic'
import type { CentralDashboardKpiQueries } from './use-central-dashboard-kpis'
import { useOnboardedChildMetrics } from './use-onboarded-child-metrics'

const SCHEME_PERFORMANCE_PAGE_SIZE = 15

type AnalyticsDateRange = {
  startDate: string
  endDate: string
}

type UseCentralDashboardQueriesParams = {
  activeTenantIds: Set<number>
  knownTenantIds: Set<number>
  analyticsDateRange: AnalyticsDateRange
  analyticsParentId: number
  /**
   * The data the layout's widgets read. A tenant query starts only when a widget needs its data, so
   * none starts while the layout resolves (no needs). The national page's queries don't depend on it.
   */
  dataNeeds: ReadonlySet<DashboardDataNeed>
  defaultAverageMembersPerHousehold: number
  defaultWaterNormLitersPerPersonPerDay: number
  hasCentralLandingFilters: boolean
  hasValidAnalyticsParentId: boolean
  hasValidSubmissionStatusParentId: boolean
  hierarchyType: 'LGD' | 'DEPARTMENT'
  isHierarchyFourthLevelSelected: boolean
  isHierarchyLeafSelected: boolean
  isHierarchySecondLevelSelected: boolean
  isHierarchyStateSelected: boolean
  isHierarchyThirdLevelSelected: boolean
  /**
   * Range for the Regularity / Quantity Performance time charts only. Equals
   * `analyticsDateRange` unless the selected duration is a single day, in which case it is
   * widened to a 30-day look-back — see `resolvePerformanceTrendRange`. Never use it for
   * KPI or geography queries.
   */
  performanceTrendDateRange: AnalyticsDateRange
  schemePerformancePage: number
  schemeSortBy: SchemePerformanceSortBy
  schemeSortDir: 'asc' | 'desc'
  selectedOutageApiScale: OutageTimeScaleTab
  selectedQuantityApiScale: PerformanceTimeScaleTab
  selectedRegularityApiScale: PerformanceTimeScaleTab
  selectedScheme: string
  selectedTenant?: StateUtOption
  shouldFetchTenantBoundaryGeoJson: boolean
  submissionStatusParentId: number
}

const isQueryPending = (enabled: boolean, isLoading: boolean, isFetching: boolean) =>
  enabled && (isLoading || isFetching)

// analytics-service answers 404 for a region the phased rollout hides: that is "no data".
const isQueryFailure = (isError: boolean, error: unknown) =>
  isError && !isRegionUnavailableError(error)

const toKpiQuery = <TData>({
  data,
  isLoading,
  isError,
  error,
}: Pick<UseQueryResult<TData>, 'data' | 'isLoading' | 'isError' | 'error'>): KpiQuery<TData> => ({
  data,
  isLoading,
  isError: isQueryFailure(isError, error),
})

export function useCentralDashboardQueries({
  activeTenantIds,
  knownTenantIds,
  analyticsDateRange,
  analyticsParentId,
  dataNeeds,
  defaultAverageMembersPerHousehold,
  defaultWaterNormLitersPerPersonPerDay,
  hasCentralLandingFilters,
  hasValidAnalyticsParentId,
  hasValidSubmissionStatusParentId,
  hierarchyType,
  isHierarchyFourthLevelSelected,
  isHierarchyLeafSelected,
  isHierarchySecondLevelSelected,
  isHierarchyStateSelected,
  isHierarchyThirdLevelSelected,
  performanceTrendDateRange,
  schemePerformancePage,
  schemeSortBy,
  schemeSortDir,
  selectedOutageApiScale,
  selectedQuantityApiScale,
  selectedRegularityApiScale,
  selectedScheme,
  selectedTenant,
  shouldFetchTenantBoundaryGeoJson,
  submissionStatusParentId,
}: UseCentralDashboardQueriesParams) {
  // Trend params follow the (possibly widened) trend range; the KPI params below stay on the
  // selected duration. When the duration spans more than one day the two are identical, so
  // React Query collapses them onto one request via the shared structural key.
  const quantityTrendPeriodicAnalyticsParams =
    !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            lgdId: analyticsParentId,
            startDate: performanceTrendDateRange.startDate,
            endDate: performanceTrendDateRange.endDate,
            scale: selectedQuantityApiScale,
          }
        : {
            tenantId: selectedTenant.tenantId,
            departmentId: analyticsParentId,
            startDate: performanceTrendDateRange.startDate,
            endDate: performanceTrendDateRange.endDate,
            scale: selectedQuantityApiScale,
          }
  const regularityTrendPeriodicAnalyticsParams =
    !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            lgdId: analyticsParentId,
            startDate: performanceTrendDateRange.startDate,
            endDate: performanceTrendDateRange.endDate,
            scale: selectedRegularityApiScale,
          }
        : {
            tenantId: selectedTenant.tenantId,
            departmentId: analyticsParentId,
            startDate: performanceTrendDateRange.startDate,
            endDate: performanceTrendDateRange.endDate,
            scale: selectedRegularityApiScale,
          }
  // Only the leaf (village) screen derives its KPI tiles from the periodic payloads, so the
  // duration-scoped copies are fetched there and nowhere else.
  const quantityKpiPeriodicAnalyticsParams =
    !isHierarchyLeafSelected || !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            lgdId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            scale: selectedQuantityApiScale,
          }
        : {
            tenantId: selectedTenant.tenantId,
            departmentId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            scale: selectedQuantityApiScale,
          }
  const regularityKpiPeriodicAnalyticsParams =
    !isHierarchyLeafSelected || !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            lgdId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            scale: selectedRegularityApiScale,
          }
        : {
            tenantId: selectedTenant.tenantId,
            departmentId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            scale: selectedRegularityApiScale,
          }
  const nationalDashboardParams = hasCentralLandingFilters
    ? null
    : {
        startDate: analyticsDateRange.startDate,
        endDate: analyticsDateRange.endDate,
      }
  const nationalQuantityPeriodAnalyticsParams = hasCentralLandingFilters
    ? null
    : {
        startDate: performanceTrendDateRange.startDate,
        endDate: performanceTrendDateRange.endDate,
        scale: selectedQuantityApiScale,
      }
  const nationalRegularityPeriodAnalyticsParams = hasCentralLandingFilters
    ? null
    : {
        startDate: performanceTrendDateRange.startDate,
        endDate: performanceTrendDateRange.endDate,
        scale: selectedRegularityApiScale,
      }
  const analyticsParams =
    isHierarchyLeafSelected || !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            parentLgdId: analyticsParentId,
            scope: 'child' as const,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
          }
        : {
            tenantId: selectedTenant.tenantId,
            parentDepartmentId: analyticsParentId,
            scope: 'child' as const,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
          }
  const tenantBoundaryAnalyticsParams =
    !hasCentralLandingFilters ||
    isHierarchyLeafSelected ||
    !selectedTenant?.tenantId ||
    !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            parentLgdId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
          }
        : {
            tenantId: selectedTenant.tenantId,
            parentDepartmentId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
          }
  const tenantBoundaryGeoJsonParams =
    !hasCentralLandingFilters ||
    isHierarchyLeafSelected ||
    !selectedTenant?.tenantId ||
    !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            parentLgdId: analyticsParentId,
          }
        : {
            tenantId: selectedTenant.tenantId,
            parentDepartmentId: analyticsParentId,
          }
  const regularityAnalyticsParams =
    isHierarchyLeafSelected || !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            parentLgdId: analyticsParentId,
            scope: 'child' as const,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
          }
        : {
            tenantId: selectedTenant.tenantId,
            parentDepartmentId: analyticsParentId,
            scope: 'child' as const,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
          }
  const quantityRegionWiseAnalyticsParams =
    isHierarchyLeafSelected || !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            parentLgdId: analyticsParentId,
            scope: 'child' as const,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
          }
        : {
            tenantId: selectedTenant.tenantId,
            parentDepartmentId: analyticsParentId,
            scope: 'child' as const,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
          }
  const readingSubmissionRateAnalyticsParams =
    isHierarchyLeafSelected || !selectedTenant?.tenantId
      ? null
      : hierarchyType === 'LGD'
        ? hasValidAnalyticsParentId
          ? {
              tenantId: selectedTenant.tenantId,
              parentLgdId: analyticsParentId,
              scope: 'child' as const,
              startDate: analyticsDateRange.startDate,
              endDate: analyticsDateRange.endDate,
            }
          : null
        : hasValidAnalyticsParentId
          ? {
              tenantId: selectedTenant.tenantId,
              parentDepartmentId: analyticsParentId,
              scope: 'child' as const,
              startDate: analyticsDateRange.startDate,
              endDate: analyticsDateRange.endDate,
            }
          : null
  const parsedSelectedSchemeId = Number.parseInt(selectedScheme, 10)
  const selectedSchemeId = Number.isFinite(parsedSelectedSchemeId)
    ? parsedSelectedSchemeId
    : undefined
  const shouldFetchSchemePerformanceAnalytics =
    (isHierarchyStateSelected ||
      isHierarchySecondLevelSelected ||
      isHierarchyThirdLevelSelected ||
      isHierarchyFourthLevelSelected ||
      isHierarchyLeafSelected) &&
    analyticsParentId > 0
  const schemePerformanceAnalyticsParams =
    !shouldFetchSchemePerformanceAnalytics || !selectedTenant?.tenantId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            parentLgdId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            pageNumber: schemePerformancePage,
            limit: SCHEME_PERFORMANCE_PAGE_SIZE,
            sortBy: schemeSortBy,
            sortDir: schemeSortDir,
          }
        : {
            tenantId: selectedTenant.tenantId,
            parentDepartmentId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            pageNumber: schemePerformancePage,
            limit: SCHEME_PERFORMANCE_PAGE_SIZE,
            sortBy: schemeSortBy,
            sortDir: schemeSortDir,
          }
  const criticalSchemesAnalyticsParams =
    !hasCentralLandingFilters || !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            lgdId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            list: false,
          }
        : {
            tenantId: selectedTenant.tenantId,
            departmentId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            list: false,
          }
  const continuousSchemesAnalyticsParams =
    !hasCentralLandingFilters || !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            lgdId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            list: false,
          }
        : {
            tenantId: selectedTenant.tenantId,
            departmentId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            list: false,
          }
  const submissionStatusAnalyticsParams =
    !hasCentralLandingFilters || !selectedTenant?.tenantId || !hasValidSubmissionStatusParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            lgdId: submissionStatusParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
          }
        : {
            tenantId: selectedTenant.tenantId,
            departmentId: submissionStatusParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
          }
  const outageReasonsAnalyticsParams =
    !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            parentLgdId: analyticsParentId,
          }
        : {
            tenantId: selectedTenant.tenantId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            parentDepartmentId: analyticsParentId,
          }
  const outageReasonsPeriodicAnalyticsParams =
    isHierarchyLeafSelected || !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            lgdId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            scale: selectedOutageApiScale,
          }
        : {
            tenantId: selectedTenant.tenantId,
            departmentId: analyticsParentId,
            startDate: analyticsDateRange.startDate,
            endDate: analyticsDateRange.endDate,
            scale: selectedOutageApiScale,
          }
  const activePreviousPeriodSource = analyticsParams ??
    nationalDashboardParams ?? {
      startDate: analyticsDateRange.startDate,
      endDate: analyticsDateRange.endDate,
    }
  const previousAnalyticsRange = getPreviousPeriodRange(
    activePreviousPeriodSource.startDate,
    activePreviousPeriodSource.endDate
  )
  const previousNationalDashboardParams = hasCentralLandingFilters
    ? null
    : {
        startDate: previousAnalyticsRange.startDate,
        endDate: previousAnalyticsRange.endDate,
      }
  const previousWaterSupplyAnalyticsParams =
    analyticsParams === null
      ? null
      : {
          ...analyticsParams,
          startDate: previousAnalyticsRange.startDate,
          endDate: previousAnalyticsRange.endDate,
        }
  const previousCriticalSchemesAnalyticsParams =
    criticalSchemesAnalyticsParams === null
      ? null
      : {
          ...criticalSchemesAnalyticsParams,
          startDate: previousAnalyticsRange.startDate,
          endDate: previousAnalyticsRange.endDate,
        }
  const previousContinuousSchemesAnalyticsParams =
    continuousSchemesAnalyticsParams === null
      ? null
      : {
          ...continuousSchemesAnalyticsParams,
          startDate: previousAnalyticsRange.startDate,
          endDate: previousAnalyticsRange.endDate,
        }
  const currentWaterSupplyAnalyticsParams =
    analyticsParams === null || isHierarchyStateSelected
      ? null
      : {
          ...analyticsParams,
          scope: 'current' as const,
        }
  const previousRegularityAnalyticsParams =
    regularityAnalyticsParams === null
      ? null
      : {
          ...regularityAnalyticsParams,
          scope: 'current' as const,
          startDate: previousAnalyticsRange.startDate,
          endDate: previousAnalyticsRange.endDate,
        }
  const currentRegularityAnalyticsParams =
    regularityAnalyticsParams === null
      ? null
      : {
          ...regularityAnalyticsParams,
          scope: 'current' as const,
        }

  // A tenant query starts once it has its params and a widget of the layout reads its data.
  const shouldFetch = (need: DashboardDataNeed, params: object | null) =>
    params !== null && dataNeeds.has(need)
  const isAverageWaterSupplyEnabled = shouldFetch('averageWaterSupply', analyticsParams)
  const isAverageRegularityEnabled = shouldFetch('averageRegularity', regularityAnalyticsParams)
  const isWaterQuantityRegionWiseEnabled = shouldFetch(
    'waterQuantityRegionWise',
    quantityRegionWiseAnalyticsParams
  )
  const isReadingSubmissionRateEnabled = shouldFetch(
    'readingSubmissionRate',
    readingSubmissionRateAnalyticsParams
  )
  const isSchemePerformanceEnabled = shouldFetch(
    'schemePerformance',
    schemePerformanceAnalyticsParams
  )
  const isSubmissionStatusEnabled = shouldFetch('submissionStatus', submissionStatusAnalyticsParams)
  const isOutageReasonsEnabled = shouldFetch('outageReasons', outageReasonsAnalyticsParams)
  const isOutageTrendEnabled = shouldFetch('outageTrend', outageReasonsPeriodicAnalyticsParams)

  // Phased rollout: the child-region metrics below keep only onboarded children. The leaf
  // has no children to ask about.
  const {
    isLoading: isOnboardedChildrenLoading,
    isOnboardedChild,
    retainOnboarded,
  } = useOnboardedChildMetrics({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    parentId: !isHierarchyLeafSelected && hasValidAnalyticsParentId ? analyticsParentId : undefined,
  })
  const {
    data: rawAverageWaterSupplyData,
    isLoading: isAverageWaterSupplyLoading = false,
    isFetching: isAverageWaterSupplyFetching = false,
    isError: isAverageWaterSupplyErrorRaw = false,
    error: averageWaterSupplyError,
  } = useAverageWaterSupplyPerRegionQuery({
    params: analyticsParams,
    enabled: isAverageWaterSupplyEnabled,
  })
  const {
    data: tenantBoundaryData,
    isLoading: isTenantBoundariesLoading = false,
    isFetching: isTenantBoundariesFetching = false,
  } = useTenantBoundariesQuery({
    params: tenantBoundaryAnalyticsParams,
    enabled: shouldFetch('tenantBoundaries', tenantBoundaryAnalyticsParams),
  })
  const {
    data: tenantBoundaryGeoJsonData,
    isLoading: isTenantBoundaryGeoJsonLoading = false,
    isFetching: isTenantBoundaryGeoJsonFetching = false,
  } = useTenantBoundaryGeoJsonQuery({
    params: tenantBoundaryGeoJsonParams,
    enabled:
      shouldFetchTenantBoundaryGeoJson &&
      shouldFetch('tenantBoundaryGeoJson', tenantBoundaryGeoJsonParams),
  })
  const {
    data: nationalDashboardData,
    isLoading: isNationalDashboardLoading = false,
    isFetching: isNationalDashboardFetching = false,
    isError: isNationalDashboardError = false,
  } = useNationalDashboardQuery({
    params: nationalDashboardParams,
    enabled: Boolean(nationalDashboardParams),
  })
  const {
    data: nationalDashboardBoundariesData,
    isLoading: isNationalDashboardBoundariesLoading = false,
    isFetching: isNationalDashboardBoundariesFetching = false,
  } = useNationalDashboardBoundariesQuery({
    enabled: !hasCentralLandingFilters,
  })
  const {
    data: nationalSchemeQuantityPeriodicData,
    isFetching: isNationalSchemeQuantityPeriodicFetching,
    isError: isNationalSchemeQuantityPeriodicError = false,
  } = useNationalSchemeRegularityPeriodicQuery({
    params: nationalQuantityPeriodAnalyticsParams,
    enabled: Boolean(nationalQuantityPeriodAnalyticsParams),
  })
  const {
    data: nationalSchemeRegularityPeriodicData,
    isFetching: isNationalSchemeRegularityPeriodicFetching,
    isError: isNationalSchemeRegularityPeriodicError = false,
  } = useNationalSchemeRegularityPeriodicQuery({
    params: nationalRegularityPeriodAnalyticsParams,
    enabled: Boolean(nationalRegularityPeriodAnalyticsParams),
  })
  const {
    data: waterQuantityPeriodicData,
    isFetching: isWaterQuantityPeriodicFetching,
    isError: isWaterQuantityPeriodicErrorRaw = false,
    error: waterQuantityPeriodicError,
    isAwaitingParams: isWaterQuantityPeriodicAwaitingParams,
  } = useWaterQuantityPeriodicQuery({
    params: quantityTrendPeriodicAnalyticsParams,
    enabled: shouldFetch('quantityTrend', quantityTrendPeriodicAnalyticsParams),
  })
  const {
    data: schemeRegularityPeriodicData,
    isFetching: isSchemeRegularityPeriodicFetching,
    isError: isSchemeRegularityPeriodicErrorRaw = false,
    error: schemeRegularityPeriodicError,
  } = useSchemeRegularityPeriodicQuery({
    params: regularityTrendPeriodicAnalyticsParams,
    enabled: shouldFetch('regularityTrend', regularityTrendPeriodicAnalyticsParams),
  })
  const leafWaterQuantityQuery = useWaterQuantityPeriodicQuery({
    params: quantityKpiPeriodicAnalyticsParams,
    enabled: shouldFetch('leafKpiPeriodic', quantityKpiPeriodicAnalyticsParams),
  })
  const leafSchemeRegularityQuery = useSchemeRegularityPeriodicQuery({
    params: regularityKpiPeriodicAnalyticsParams,
    enabled: shouldFetch('leafKpiPeriodic', regularityKpiPeriodicAnalyticsParams),
  })
  const {
    data: outageReasonsPeriodicData,
    isLoading: isOutageReasonsPeriodicLoading = false,
    isFetching: isOutageReasonsPeriodicFetching = false,
    isError: isOutageReasonsPeriodicErrorRaw = false,
    error: outageReasonsPeriodicError,
  } = useOutageReasonsPeriodicQuery({
    params: outageReasonsPeriodicAnalyticsParams,
    enabled: isOutageTrendEnabled,
  })
  const {
    data: previousNationalDashboardData,
    isLoading: isPreviousNationalDashboardLoading = false,
    isError: isPreviousNationalDashboardError = false,
  } = useNationalDashboardQuery({
    params: previousNationalDashboardParams,
    enabled: Boolean(previousNationalDashboardParams),
  })
  const filteredNationalDashboardData = filterNationalDashboardByTenantIds(
    nationalDashboardData,
    activeTenantIds
  )
  const filteredPreviousNationalDashboardData = filterNationalDashboardByTenantIds(
    previousNationalDashboardData,
    activeTenantIds
  )
  const filteredNationalDashboardBoundaries = filterNationalDashboardBoundariesByTenantIds(
    nationalDashboardBoundariesData,
    knownTenantIds
  ) ?? {
    nationalBoundary: null,
    stateWiseBoundaries: [],
  }
  const currentWaterSupplyKpiQuery = useAverageWaterSupplyPerRegionQuery({
    params: currentWaterSupplyAnalyticsParams,
    enabled: shouldFetch('waterSupplyKpi', currentWaterSupplyAnalyticsParams),
  })
  const previousWaterSupplyKpiQuery = useAverageWaterSupplyPerRegionQuery({
    params: previousWaterSupplyAnalyticsParams,
    enabled: shouldFetch('waterSupplyKpi', previousWaterSupplyAnalyticsParams),
  })
  const {
    data: rawAverageSchemeRegularityData,
    isLoading: isAverageSchemeRegularityLoading = false,
    isFetching: isAverageSchemeRegularityFetching = false,
    isError: isAverageSchemeRegularityErrorRaw = false,
    error: averageSchemeRegularityError,
  } = useAverageSchemeRegularityQuery({
    params: regularityAnalyticsParams,
    enabled: isAverageRegularityEnabled,
  })
  const {
    data: rawWaterQuantityRegionWiseData,
    isLoading: isWaterQuantityRegionWiseLoading = false,
    isFetching: isWaterQuantityRegionWiseFetching = false,
    isError: isWaterQuantityRegionWiseErrorRaw = false,
    error: waterQuantityRegionWiseError,
  } = useWaterQuantityRegionWiseQuery({
    params: quantityRegionWiseAnalyticsParams,
    enabled: isWaterQuantityRegionWiseEnabled,
  })
  const {
    data: rawReadingSubmissionRateData,
    isLoading: isReadingSubmissionRateLoading = false,
    isFetching: isReadingSubmissionRateFetching = false,
    isError: isReadingSubmissionRateErrorRaw = false,
    error: readingSubmissionRateError,
  } = useReadingSubmissionRateQuery({
    params: readingSubmissionRateAnalyticsParams,
    enabled: isReadingSubmissionRateEnabled,
  })
  const {
    data: schemePerformanceData,
    isLoading: isSchemePerformanceLoading = false,
    isFetching: isSchemePerformanceFetching = false,
    isError: isSchemePerformanceErrorRaw = false,
    error: schemePerformanceError,
    refetch: refetchSchemePerformance,
  } = useSchemePerformanceQuery({
    params: schemePerformanceAnalyticsParams,
    enabled: isSchemePerformanceEnabled,
  })
  const criticalSchemesQuery = useCriticalSchemesQuery({
    params: criticalSchemesAnalyticsParams,
    enabled: shouldFetch('criticalSchemes', criticalSchemesAnalyticsParams),
  })
  const continuousSchemesQuery = useContinuousSchemesQuery({
    params: continuousSchemesAnalyticsParams,
    enabled: shouldFetch('continuousSchemes', continuousSchemesAnalyticsParams),
  })
  const { data: previousCriticalSchemesData } = useCriticalSchemesQuery({
    params: previousCriticalSchemesAnalyticsParams,
    enabled: shouldFetch('criticalSchemes', previousCriticalSchemesAnalyticsParams),
  })
  const previousContinuousSchemesQuery = useContinuousSchemesQuery({
    params: previousContinuousSchemesAnalyticsParams,
    enabled: shouldFetch('continuousSchemes', previousContinuousSchemesAnalyticsParams),
  })
  const totalSchemePages = Math.ceil(
    (schemePerformanceData?.totalCount ?? 0) / SCHEME_PERFORMANCE_PAGE_SIZE
  )
  const {
    data: submissionStatusData,
    isLoading: isSubmissionStatusLoading = false,
    isFetching: isSubmissionStatusFetching = false,
    isError: isSubmissionStatusErrorRaw = false,
    error: submissionStatusError,
  } = useSubmissionStatusQuery({
    params: submissionStatusAnalyticsParams,
    enabled: isSubmissionStatusEnabled,
  })
  const {
    data: rawOutageReasonsData,
    isLoading: isOutageReasonsLoading = false,
    isFetching: isOutageReasonsFetching = false,
    isError: isOutageReasonsErrorRaw = false,
    error: outageReasonsError,
  } = useOutageReasonsQuery({
    params: outageReasonsAnalyticsParams,
    enabled: isOutageReasonsEnabled,
  })
  const currentRegularityKpiQuery = useAverageSchemeRegularityQuery({
    params: currentRegularityAnalyticsParams,
    enabled: shouldFetch('regularityKpi', currentRegularityAnalyticsParams),
  })
  const previousRegularityKpiQuery = useAverageSchemeRegularityQuery({
    params: previousRegularityAnalyticsParams,
    enabled: shouldFetch('regularityKpi', previousRegularityAnalyticsParams),
  })
  const previousQuantityPeriodicAnalyticsParams =
    !isHierarchyLeafSelected || !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            lgdId: analyticsParentId,
            startDate: previousAnalyticsRange.startDate,
            endDate: previousAnalyticsRange.endDate,
            scale: resolveWaterQuantityPeriodicScale(
              previousAnalyticsRange.startDate,
              previousAnalyticsRange.endDate
            ),
          }
        : {
            tenantId: selectedTenant.tenantId,
            departmentId: analyticsParentId,
            startDate: previousAnalyticsRange.startDate,
            endDate: previousAnalyticsRange.endDate,
            scale: resolveWaterQuantityPeriodicScale(
              previousAnalyticsRange.startDate,
              previousAnalyticsRange.endDate
            ),
          }
  const previousRegularityPeriodicAnalyticsParams =
    !isHierarchyLeafSelected || !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            lgdId: analyticsParentId,
            startDate: previousAnalyticsRange.startDate,
            endDate: previousAnalyticsRange.endDate,
            scale: resolveWaterQuantityPeriodicScale(
              previousAnalyticsRange.startDate,
              previousAnalyticsRange.endDate
            ),
          }
        : {
            tenantId: selectedTenant.tenantId,
            departmentId: analyticsParentId,
            startDate: previousAnalyticsRange.startDate,
            endDate: previousAnalyticsRange.endDate,
            scale: resolveWaterQuantityPeriodicScale(
              previousAnalyticsRange.startDate,
              previousAnalyticsRange.endDate
            ),
          }
  const previousLeafWaterQuantityQuery = useWaterQuantityPeriodicQuery({
    params: previousQuantityPeriodicAnalyticsParams,
    enabled: shouldFetch('leafKpiPeriodic', previousQuantityPeriodicAnalyticsParams),
  })
  const previousLeafSchemeRegularityQuery = useSchemeRegularityPeriodicQuery({
    params: previousRegularityPeriodicAnalyticsParams,
    enabled: shouldFetch('leafKpiPeriodic', previousRegularityPeriodicAnalyticsParams),
  })
  const previousQuantityTrendPeriodicAnalyticsParams =
    !isHierarchyLeafSelected || !selectedTenant?.tenantId || !hasValidAnalyticsParentId
      ? null
      : hierarchyType === 'LGD'
        ? {
            tenantId: selectedTenant.tenantId,
            lgdId: analyticsParentId,
            startDate: previousAnalyticsRange.startDate,
            endDate: previousAnalyticsRange.endDate,
            scale: resolveWaterQuantityPeriodicScale(
              previousAnalyticsRange.startDate,
              previousAnalyticsRange.endDate
            ),
          }
        : {
            tenantId: selectedTenant.tenantId,
            departmentId: analyticsParentId,
            startDate: previousAnalyticsRange.startDate,
            endDate: previousAnalyticsRange.endDate,
            scale: resolveWaterQuantityPeriodicScale(
              previousAnalyticsRange.startDate,
              previousAnalyticsRange.endDate
            ),
          }
  const previousLeafSchemeQuantityQuery = useSchemeRegularityPeriodicQuery({
    params: previousQuantityTrendPeriodicAnalyticsParams,
    enabled: shouldFetch('leafKpiPeriodic', previousQuantityTrendPeriodicAnalyticsParams),
  })
  const isCentralLandingView = !hasCentralLandingFilters
  const nationalQuantityTenantIds = Array.from(
    new Set(
      (filteredNationalDashboardData?.stateWiseQuantityPerformance ?? [])
        .map((state) => state.tenantId)
        .filter((tenantId) => typeof tenantId === 'number' && tenantId > 0)
    )
  )
  const nationalTenantPublicConfigQueries = useQueries({
    queries: nationalQuantityTenantIds.map((tenantId) => ({
      queryKey: dashboardQueryKeys.tenantPublicConfig(tenantId),
      queryFn: () => dashboardApi.getTenantPublicConfig(tenantId),
      enabled: isCentralLandingView,
    })),
  })
  const averageWaterSupplyData = retainOnboarded(rawAverageWaterSupplyData)
  const averageSchemeRegularityData = retainOnboarded(rawAverageSchemeRegularityData)
  const waterQuantityRegionWiseData = retainOnboarded(rawWaterQuantityRegionWiseData)
  const readingSubmissionRateData = retainOnboarded(rawReadingSubmissionRateData)
  const outageReasonsData = retainOnboarded(rawOutageReasonsData)
  // A child-region metric also waits for the onboarded children it is filtered by.
  const isChildMetricPending = (enabled: boolean, isLoading: boolean, isFetching: boolean) =>
    isQueryPending(enabled, isLoading, isFetching) || (enabled && isOnboardedChildrenLoading)
  const isNationalDashboardPending = isQueryPending(
    Boolean(nationalDashboardParams),
    isNationalDashboardLoading,
    isNationalDashboardFetching
  )
  const isNationalDashboardBoundariesPending = isQueryPending(
    !hasCentralLandingFilters,
    isNationalDashboardBoundariesLoading,
    isNationalDashboardBoundariesFetching
  )
  const isNationalTenantPublicConfigPending = nationalTenantPublicConfigQueries.some(
    (query) => query.isLoading || query.isFetching
  )
  const isAverageWaterSupplyPending = isChildMetricPending(
    isAverageWaterSupplyEnabled,
    isAverageWaterSupplyLoading,
    isAverageWaterSupplyFetching
  )
  const isAverageSchemeRegularityPending = isChildMetricPending(
    isAverageRegularityEnabled,
    isAverageSchemeRegularityLoading,
    isAverageSchemeRegularityFetching
  )
  const isWaterQuantityRegionWisePending = isChildMetricPending(
    isWaterQuantityRegionWiseEnabled,
    isWaterQuantityRegionWiseLoading,
    isWaterQuantityRegionWiseFetching
  )
  const isReadingSubmissionRatePending = isChildMetricPending(
    isReadingSubmissionRateEnabled,
    isReadingSubmissionRateLoading,
    isReadingSubmissionRateFetching
  )
  const isSchemePerformancePending = isQueryPending(
    isSchemePerformanceEnabled,
    isSchemePerformanceLoading,
    isSchemePerformanceFetching
  )
  const isSubmissionStatusPending = isQueryPending(
    isSubmissionStatusEnabled,
    isSubmissionStatusLoading,
    isSubmissionStatusFetching
  )
  const isOutageReasonsPending = isChildMetricPending(
    isOutageReasonsEnabled,
    isOutageReasonsLoading,
    isOutageReasonsFetching
  )
  const isOutageReasonsPeriodicPending = isQueryPending(
    isOutageTrendEnabled,
    isOutageReasonsPeriodicLoading,
    isOutageReasonsPeriodicFetching
  )
  const isOverallPerformanceLoading = isCentralLandingView
    ? isNationalDashboardPending
    : isAverageWaterSupplyPending || isAverageSchemeRegularityPending
  const isQuantityPerformanceLoading = isCentralLandingView
    ? isNationalDashboardPending || isNationalTenantPublicConfigPending
    : isAverageWaterSupplyPending || isWaterQuantityRegionWisePending
  const isRegularityPerformanceLoading = isCentralLandingView
    ? isNationalDashboardPending
    : isAverageSchemeRegularityPending
  const isReadingSubmissionRateWidgetLoading = isCentralLandingView
    ? isNationalDashboardPending
    : isReadingSubmissionRatePending
  const isOutageReasonsWidgetLoading = isCentralLandingView
    ? isNationalDashboardPending
    : isOutageReasonsPending
  const isOutageDistributionWidgetLoading =
    isOutageReasonsWidgetLoading || isOutageReasonsPeriodicPending

  const isAverageWaterSupplyError = isQueryFailure(
    isAverageWaterSupplyErrorRaw,
    averageWaterSupplyError
  )
  const isAverageSchemeRegularityError = isQueryFailure(
    isAverageSchemeRegularityErrorRaw,
    averageSchemeRegularityError
  )
  const isWaterQuantityRegionWiseError = isQueryFailure(
    isWaterQuantityRegionWiseErrorRaw,
    waterQuantityRegionWiseError
  )
  const isReadingSubmissionRateError = isQueryFailure(
    isReadingSubmissionRateErrorRaw,
    readingSubmissionRateError
  )
  const isOutageReasonsError = isQueryFailure(isOutageReasonsErrorRaw, outageReasonsError)
  const isOutageTrendError = isQueryFailure(
    isOutageReasonsPeriodicErrorRaw,
    outageReasonsPeriodicError
  )
  const isWaterQuantityPeriodicError = isQueryFailure(
    isWaterQuantityPeriodicErrorRaw,
    waterQuantityPeriodicError
  )
  const isSchemeRegularityPeriodicError = isQueryFailure(
    isSchemeRegularityPeriodicErrorRaw,
    schemeRegularityPeriodicError
  )
  const isOverallPerformanceError = isCentralLandingView
    ? isNationalDashboardError
    : isAverageWaterSupplyError || isAverageSchemeRegularityError
  const isQuantityPerformanceError = isCentralLandingView
    ? isNationalDashboardError
    : isAverageWaterSupplyError || isWaterQuantityRegionWiseError
  const isRegularityPerformanceError = isCentralLandingView
    ? isNationalDashboardError
    : isAverageSchemeRegularityError
  const isQuantityTimeTrendError = isCentralLandingView
    ? isNationalSchemeQuantityPeriodicError
    : isWaterQuantityPeriodicError
  const isRegularityTimeTrendError = isCentralLandingView
    ? isNationalSchemeRegularityPeriodicError
    : isSchemeRegularityPeriodicError
  const isReadingSubmissionRateWidgetError = isCentralLandingView
    ? isNationalDashboardError
    : isReadingSubmissionRateError
  const isOutageReasonsWidgetError = isCentralLandingView
    ? isNationalDashboardError
    : isOutageReasonsError
  const isSchemePerformanceError = isQueryFailure(
    isSchemePerformanceErrorRaw,
    schemePerformanceError
  )
  const isSubmissionStatusError = isQueryFailure(isSubmissionStatusErrorRaw, submissionStatusError)
  const kpiQueries: CentralDashboardKpiQueries = {
    averageWaterSupply: {
      data: averageWaterSupplyData,
      isLoading: isAverageWaterSupplyLoading,
      isError: isAverageWaterSupplyError,
    },
    continuousSchemes: toKpiQuery(continuousSchemesQuery),
    criticalSchemes: toKpiQuery(criticalSchemesQuery),
    currentRegularity: toKpiQuery(currentRegularityKpiQuery),
    currentWaterSupply: toKpiQuery(currentWaterSupplyKpiQuery),
    leafSchemeRegularity: toKpiQuery(leafSchemeRegularityQuery),
    leafWaterQuantity: toKpiQuery(leafWaterQuantityQuery),
    national: {
      data: filteredNationalDashboardData,
      isLoading: isNationalDashboardLoading,
      isError: isNationalDashboardError,
    },
    previousContinuousSchemes: toKpiQuery(previousContinuousSchemesQuery),
    previousLeafSchemeQuantity: toKpiQuery(previousLeafSchemeQuantityQuery),
    previousLeafSchemeRegularity: toKpiQuery(previousLeafSchemeRegularityQuery),
    previousLeafWaterQuantity: toKpiQuery(previousLeafWaterQuantityQuery),
    previousNational: {
      data: filteredPreviousNationalDashboardData,
      isLoading: isPreviousNationalDashboardLoading,
      isError: isPreviousNationalDashboardError,
    },
    previousRegularity: toKpiQuery(previousRegularityKpiQuery),
    previousWaterSupply: {
      ...toKpiQuery(previousWaterSupplyKpiQuery),
      data: retainOnboarded(previousWaterSupplyKpiQuery.data),
    },
  }

  const nationalDemandInputsByTenantId = nationalQuantityTenantIds.reduce<
    Map<number, { averagePersonsPerHousehold: number; litersPerPersonPerDay: number }>
  >((acc, tenantId, index) => {
    const config = nationalTenantPublicConfigQueries[index]?.data
    acc.set(tenantId, {
      averagePersonsPerHousehold: resolvePositiveNumber(
        config?.averageMembersPerHousehold,
        defaultAverageMembersPerHousehold
      ),
      litersPerPersonPerDay: resolvePositiveNumber(
        config?.waterNorm,
        defaultWaterNormLitersPerPersonPerDay
      ),
    })
    return acc
  }, new Map())

  return {
    analyticsParams,
    averageSchemeRegularityData,
    averageWaterSupplyData,
    filteredNationalDashboardBoundaries,
    filteredNationalDashboardData,
    isAverageSchemeRegularityPending,
    isAverageWaterSupplyPending,
    isCentralLandingView,
    isNationalDashboardBoundariesPending,
    isNationalDashboardPending,
    isOnboardedChild,
    isOnboardedChildrenLoading,
    isOverallPerformanceError,
    isOverallPerformanceLoading,
    isOutageDistributionWidgetLoading,
    isOutageReasonsWidgetError,
    isOutageReasonsWidgetLoading,
    isOutageTrendError,
    isQuantityPerformanceError,
    isQuantityPerformanceLoading,
    isQuantityTimeTrendError,
    isReadingSubmissionRateWidgetError,
    isReadingSubmissionRateWidgetLoading,
    isRegularityPerformanceError,
    isRegularityPerformanceLoading,
    isRegularityTimeTrendError,
    isSchemePerformanceError,
    isSchemePerformancePending,
    isSubmissionStatusError,
    isSubmissionStatusPending,
    isTenantBoundariesFetching,
    isTenantBoundariesLoading,
    isTenantBoundaryGeoJsonFetching,
    isTenantBoundaryGeoJsonLoading,
    isWaterQuantityPeriodicAwaitingParams,
    isWaterQuantityPeriodicFetching,
    isNationalSchemeQuantityPeriodicFetching,
    isNationalSchemeRegularityPeriodicFetching,
    isSchemeRegularityPeriodicFetching,
    kpiQueries,
    nationalDemandInputsByTenantId,
    nationalDashboardBoundariesData,
    nationalSchemeQuantityPeriodicData,
    nationalSchemeRegularityPeriodicData,
    outageReasonsData,
    outageReasonsPeriodicData,
    previousAnalyticsRange,
    previousCriticalSchemesData,
    readingSubmissionRateData,
    refetchSchemePerformance,
    schemePerformanceAnalyticsParams,
    schemePerformanceData,
    schemeRegularityPeriodicData,
    selectedSchemeId,
    shouldFetchSchemePerformanceAnalytics,
    submissionStatusData,
    tenantBoundaryAnalyticsParams,
    tenantBoundaryData,
    tenantBoundaryGeoJsonData,
    totalSchemePages,
    waterQuantityPeriodicData,
    waterQuantityRegionWiseData,
  }
}
