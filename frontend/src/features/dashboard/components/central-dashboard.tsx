import { Box, Flex, Text, Heading, useBreakpointValue } from '@chakra-ui/react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useDashboardData } from '../hooks/use-dashboard-data'
import { useLocationHierarchyQuery } from '../services/query/use-location-hierarchy-query'
import { useLocationSearchQuery } from '../services/query/use-location-search-query'
import { CentralDashboardContent } from './central-dashboard/central-dashboard-content'
import type { SearchableSelectOption } from '@/shared/components/common'
import type { DashboardData, EntityPerformance, StateUtOption } from '../types'
import { buildCentralDashboardKpiMetrics } from '../hooks/use-central-dashboard-kpi-metrics'
import { useCentralDashboardLocationOptions } from '../hooks/use-central-dashboard-location-options'
import { useCentralDashboardMapPerformance } from '../hooks/use-central-dashboard-map-performance'
import { useCentralDashboardTenantConfig } from '../hooks/use-central-dashboard-tenant-config'
import { isActiveTenantStatus, toIsoDate } from '../utils/central-dashboard-helpers'
import { useCentralDashboardFilters } from '../hooks/use-central-dashboard-filters'
import { useDashboardLevelAnalytics } from '../hooks/use-dashboard-level-analytics'
import { useCentralDashboardKpis } from '../hooks/use-central-dashboard-kpis'
import { useCentralDashboardLayout } from '../hooks/use-central-dashboard-layout'
import { useCentralDashboardQueries } from '../hooks/use-central-dashboard-queries'
import { useCentralDashboardLabels } from '../hooks/use-central-dashboard-labels'
import { useCentralDashboardMapUiState } from '../hooks/use-central-dashboard-map-ui-state'
import { useCentralDashboardNavigation } from '../hooks/use-central-dashboard-navigation'
import { useOnboardedSelectionGuard } from '../hooks/use-onboarded-selection-guard'
import { buildCentralDashboardPerformanceData } from '../hooks/use-central-dashboard-performance-data'
import { buildCentralDashboardRenderProps } from '../hooks/use-central-dashboard-render-props'
import { buildCentralDashboardResolvedData } from '../hooks/use-central-dashboard-resolved-data'
import { useCentralDashboardTimeScaleState } from '../hooks/use-central-dashboard-time-scale-state'
import { useSchemePerformancePagination } from '../hooks/use-scheme-performance-pagination'
import { useSchemePerformanceDownloadMutation } from '../services/query/use-scheme-performance-query'
import { useDashboardDefaultDateRange } from '../utils/default-duration'
import { DEFAULT_PERSONS_PER_HOUSEHOLD, resolveDaysInRange } from '../utils/formulas'
import { resolvePerformanceTrendRange } from '../utils/performance-trend-range'
import { isSingleTenantMode } from '@/config/server-config'
import { trackEvent } from '@/shared/lib/analytics'
import { resolveDashboardLevel } from '../utils/dashboard-level'
import { hasHierarchyLevel } from '../utils/location-hierarchy'

const DASHBOARD_DURATION_DATE_FORMAT = 'DD/MM/YYYY'

const EMPTY_DASHBOARD_DATA: DashboardData = {
  level: 'central',
  kpis: {
    totalSchemes: 0,
    totalRuralHouseholds: 0,
    functionalTapConnections: 0,
  },
  mapData: [],
  demandSupply: [],
  readingSubmissionStatus: [],
  readingCompliance: [],
  pumpOperators: [],
  waterSupplyOutages: [],
  topPerformers: [],
  worstPerformers: [],
  regularityData: [],
  continuityData: [],
  leadingPumpOperators: [],
  bottomPumpOperators: [],
  schemeWorkStatusCounts: [],
  schemeOperatingStatusCounts: [],
}

export function CentralDashboard({
  singleTenantOverride,
}: { singleTenantOverride?: StateUtOption } = {}) {
  const { t, i18n } = useTranslation('dashboard')
  const { search: dashboardSearch } = useLocation()
  const dashboardDefaultDuration = useDashboardDefaultDateRange()
  const overallPerformanceScrollHeight =
    useBreakpointValue({ base: '320px', sm: '420px', lg: '620px' }) ?? '620px'
  const { data } = useDashboardData('central')
  const {
    activeHierarchy,
    activeHierarchySelectedBlock,
    activeHierarchySelectedDistrict,
    activeHierarchySelectedGramPanchayat,
    activeHierarchySelectedState,
    activeLeafSelection,
    clearSelectionFrom,
    effectiveSelectedBlock,
    effectiveSelectedDepartmentState,
    effectiveSelectedDistrict,
    effectiveSelectedDuration,
    effectiveSelectedGramPanchayat,
    effectiveSelectedHabitation,
    effectiveSelectedState,
    effectiveSelectedVillage,
    effectiveTrailIndex,
    filterTabIndex,
    handleBlockChange,
    handleClearFilters,
    handleDepartmentCircleChange,
    handleDepartmentDivisionChange,
    handleDepartmentStateChange,
    handleDepartmentSubdivisionChange,
    handleDepartmentVillageChange,
    handleDepartmentZoneChange,
    handleDistrictChange,
    handleFilterTabChange,
    handleGramPanchayatChange,
    handleHabitationChange,
    handleSelectedDurationChange,
    handleStateChange,
    handleVillageChange,
    hasCentralLandingFilters,
    hierarchyType,
    isAdvancedEnabled,
    isBlockSelected,
    isDepartmentCircleSelected,
    isDepartmentDivisionSelected,
    isDepartmentStateSelected,
    isDepartmentSubdivisionSelected,
    isDepartmentTabActive,
    isDepartmentVillageSelected,
    isDepartmentZoneSelected,
    isDistrictSelected,
    isGramPanchayatSelected,
    isHabitationSelected,
    isHierarchyFourthLevelSelected,
    isHierarchyLeafSelected,
    isHierarchySecondLevelSelected,
    isHierarchyStateSelected,
    isHierarchyThirdLevelSelected,
    isStateSelected,
    isVillageSelected,
    selectedBlock,
    selectedDepartmentCircle,
    selectedDepartmentDivision,
    selectedDepartmentState,
    selectedDepartmentSubdivision,
    selectedDepartmentVillage,
    selectedDepartmentZone,
    selectedDistrict,
    selectedGramPanchayat,
    selectedHabitation,
    selectedScheme,
    selectedState,
    selectedVillage,
    setActiveTrailIndex,
    setFilterTabIndex,
    setSelectedScheme,
    updateFilterUrl,
  } = useCentralDashboardFilters({
    durationDateFormat: DASHBOARD_DURATION_DATE_FORMAT,
    singleTenantOverride,
  })
  // Reports one dashboard_level_view per level the user lands on, including deep links and
  // back/forward navigation. No-op unless analytics is configured. Called after the filter
  // hook so it can be told which hierarchy tab is open — the URL alone cannot say.
  useDashboardLevelAnalytics(activeHierarchy)
  const {
    hoveredOverallPerformanceRow,
    isMapDistrictView,
    isMapFullscreen,
    isMapRegularityView,
    setHoveredOverallPerformanceRow,
    setIsMapDistrictView,
    setIsMapFullscreen,
    setIsMapRegularityView,
  } = useCentralDashboardMapUiState()
  const {
    outageDistributionTimeScaleTab,
    quantityTimeScaleTab,
    regularityTimeScaleTab,
    setOutageDistributionTimeScaleTab,
    setQuantityTimeScaleTab,
    setRegularityTimeScaleTab,
  } = useCentralDashboardTimeScaleState()
  const dashboardData = data ?? EMPTY_DASHBOARD_DATA
  const emptyOptions: SearchableSelectOption[] = []
  const emptyEntityPerformance: EntityPerformance[] = []
  const { data: locationSearchData, isPending: isLocationSearchPending } = useLocationSearchQuery()
  const locationSearchStates = locationSearchData?.states ?? []
  const hasCompleteTenantIds =
    locationSearchStates.length > 0 &&
    locationSearchStates.every((option) => typeof option.tenantId === 'number')
  // All known tenants (regardless of status) — used for map boundaries so non-ACTIVE
  // tenants keep their geometry and render grayed rather than disappearing.
  const knownTenantIds = hasCompleteTenantIds
    ? new Set(locationSearchStates.map((option) => option.tenantId as number))
    : new Set<number>()
  // Only ACTIVE tenants — used for metrics so non-ACTIVE tenants have no data (map value
  // falls back to -1 → grayed + non-interactive, and they never appear in the table).
  const activeTenantIds = hasCompleteTenantIds
    ? new Set(
        locationSearchStates
          .filter((option) => isActiveTenantStatus(option.status))
          .map((option) => option.tenantId as number)
      )
    : new Set<number>()
  const {
    averagePersonsPerHousehold,
    defaultAverageMembersPerHousehold,
    defaultWaterNormLitersPerPersonPerDay,
    hasResolvedTenantPublicConfig,
    litersPerPersonPerDay,
    screenDateFormat,
    selectedTenant,
    shouldFetchTenantBoundaryGeoJson,
    shouldShowMapAlongsidePerformance,
    tableDateFormat,
    tenantPublicConfig,
  } = useCentralDashboardTenantConfig({
    singleTenantOverride,
    locationSearchStates,
    selectedState,
    isDepartmentTabActive,
    effectiveSelectedDepartmentState,
    isVillageSelected,
    isGramPanchayatSelected,
    isBlockSelected,
    isDistrictSelected,
    isDepartmentDivisionSelected,
    isDepartmentCircleSelected,
    isDepartmentZoneSelected,
  })
  // A tenant URL has no tenant until the tenant list loads, so its config can't have been read yet.
  // `isPending`, not `isLoading`: a first request paused offline isn't fetching, yet still pending.
  const isSelectedTenantPending = !selectedTenant && isLocationSearchPending
  const { layout, dataNeeds, isLayoutResolving } = useCentralDashboardLayout({
    // The landing view of `useCentralDashboardQueries`.
    isCentralLandingView: !hasCentralLandingFilters,
    hierarchyType,
    isHierarchySecondLevelSelected,
    isHierarchyThirdLevelSelected,
    isHierarchyFourthLevelSelected,
    isHierarchyLeafSelected,
    isHabitationSelected,
    isDepartmentVillageSelected,
    dashboardLayout: tenantPublicConfig?.dashboardLayout ?? null,
    hasResolvedTenantPublicConfig: hasResolvedTenantPublicConfig && !isSelectedTenantPending,
  })
  const nationalDefaultAverageMembersPerHousehold = DEFAULT_PERSONS_PER_HOUSEHOLD
  const nationalDefaultWaterNormLitersPerPersonPerDay = defaultWaterNormLitersPerPersonPerDay
  const durationDateFormat = DASHBOARD_DURATION_DATE_FORMAT
  const performanceSummaryCardMaxHeight = { base: '420px', sm: '520px', lg: '710px' } as const
  const { data: locationHierarchyData } = useLocationHierarchyQuery({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    tenantCode: selectedTenant?.tenantCode,
    enabled: Boolean(selectedTenant?.tenantId),
  })
  const { overallPerformanceEntityLabel, supplySubmissionRateLabel } = useCentralDashboardLabels({
    i18n,
    isDepartmentCircleSelected,
    isDepartmentDivisionSelected,
    isDepartmentStateSelected,
    isDepartmentTabActive,
    isDepartmentZoneSelected,
    isHierarchyFourthLevelSelected,
    isHierarchySecondLevelSelected,
    isHierarchyStateSelected,
    isHierarchyThirdLevelSelected,
    locationHierarchyData,
    t,
  })
  const districtOptions = emptyOptions
  const blockOptions = emptyOptions
  const gramPanchayatOptions = emptyOptions
  const villageOptions = emptyOptions
  const {
    analyticsParentId,
    blockApiOptions,
    departmentAnalyticsParentId,
    districtApiOptions,
    gramPanchayatApiOptions,
    isOnboardedByLevel,
    lgdAnalyticsParentId,
    tenantBoundaryLocationOptions,
    villageApiOptions,
  } = useCentralDashboardLocationOptions({
    selectedTenant,
    hierarchyType,
    hasSixthLevel: hasHierarchyLevel(locationHierarchyData, 6),
    activeHierarchySelectedState,
    activeHierarchySelectedDistrict,
    activeHierarchySelectedBlock,
    activeHierarchySelectedGramPanchayat,
    effectiveSelectedDistrict,
    effectiveSelectedBlock,
    effectiveSelectedGramPanchayat,
    effectiveSelectedVillage,
    effectiveSelectedHabitation,
    selectedVillage,
    selectedDepartmentVillage,
    selectedDepartmentSubdivision,
    selectedDepartmentDivision,
    selectedDepartmentCircle,
    selectedDepartmentZone,
    effectiveSelectedDepartmentState,
    isDepartmentTabActive,
    isDepartmentStateSelected,
    isDepartmentZoneSelected,
    isDepartmentCircleSelected,
    isDepartmentDivisionSelected,
  })
  // Phased rollout: drops a deep-linked or restored region the dashboard must not show.
  useOnboardedSelectionGuard({
    hierarchyType,
    selections: {
      district: selectedDistrict,
      block: selectedBlock,
      gramPanchayat: selectedGramPanchayat,
      village: selectedVillage,
      habitation: selectedHabitation,
      departmentZone: selectedDepartmentZone,
      departmentCircle: selectedDepartmentCircle,
      departmentDivision: selectedDepartmentDivision,
      departmentSubdivision: selectedDepartmentSubdivision,
      departmentVillage: selectedDepartmentVillage,
    },
    isOnboardedByLevel,
    clearSelectionFrom,
  })
  const hasValidAnalyticsParentId = analyticsParentId > 0
  const hasValidDepartmentAnalyticsParentId = departmentAnalyticsParentId > 0
  const submissionStatusParentId =
    hierarchyType === 'LGD' ? lgdAnalyticsParentId : departmentAnalyticsParentId
  const hasValidSubmissionStatusParentId =
    hierarchyType === 'LGD' ? hasValidAnalyticsParentId : hasValidDepartmentAnalyticsParentId
  const defaultAnalyticsRange = dashboardDefaultDuration
  const analyticsDateRange = {
    startDate:
      toIsoDate(effectiveSelectedDuration?.startDate, durationDateFormat) ??
      defaultAnalyticsRange.startDate,
    endDate:
      toIsoDate(effectiveSelectedDuration?.endDate, durationDateFormat) ??
      defaultAnalyticsRange.endDate,
  }
  // The Regularity / Quantity Performance trend charts fall back to a 30-day look-back when a
  // single day is selected, so their Time view stays available regardless of the duration.
  // Supply Outage Distribution has no such fallback and keeps the single-day restriction.
  const isOutageTimeViewEnabled =
    resolveDaysInRange(undefined, analyticsDateRange.startDate, analyticsDateRange.endDate) > 1
  const performanceTrendDateRange = resolvePerformanceTrendRange(analyticsDateRange)
  const { handleSchemePageChange, handleSchemeSortChange, schemePerformancePage, schemeSort } =
    useSchemePerformancePagination({
      analyticsParentId,
      endDate: analyticsDateRange.endDate,
      startDate: analyticsDateRange.startDate,
    })
  const {
    averageSchemeRegularityData,
    averageWaterSupplyData,
    continuousSchemesData,
    criticalSchemesData,
    currentRegularityKpiData,
    currentWaterSupplyKpiData,
    filteredNationalDashboardBoundaries,
    filteredNationalDashboardData,
    filteredPreviousNationalDashboardData,
    isCentralLandingView,
    isOverallPerformanceError,
    isOverallPerformanceLoading,
    isNationalDashboardBoundariesPending,
    isOnboardedChild,
    isOnboardedChildrenLoading,
    isOutageDistributionWidgetLoading,
    isOutageReasonsWidgetLoading,
    isOutageReasonsWidgetError,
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
    kpiSchemeRegularityPeriodicData,
    kpiWaterQuantityPeriodicData,
    nationalDemandInputsByTenantId,
    nationalSchemeQuantityPeriodicData,
    nationalSchemeRegularityPeriodicData,
    nationalDashboardBoundariesData,
    outageReasonsData,
    outageReasonsPeriodicData,
    previousAnalyticsRange,
    previousContinuousSchemesData,
    previousRegularityKpiData,
    previousSchemeQuantityPeriodicData,
    previousSchemeRegularityPeriodicData,
    previousWaterQuantityPeriodicData,
    previousWaterSupplyKpiData,
    readingSubmissionRateData,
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
  } = useCentralDashboardQueries({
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
    schemeSortBy: schemeSort.by,
    schemeSortDir: schemeSort.dir,
    selectedOutageApiScale: outageDistributionTimeScaleTab,
    selectedQuantityApiScale: quantityTimeScaleTab,
    selectedRegularityApiScale: regularityTimeScaleTab,
    selectedScheme,
    selectedTenant,
    shouldFetchTenantBoundaryGeoJson,
    submissionStatusParentId,
  })
  const expectedOverallPerformanceOptions = isDepartmentTabActive
    ? isDepartmentDivisionSelected
      ? villageApiOptions
      : isDepartmentCircleSelected
        ? gramPanchayatApiOptions
        : isDepartmentZoneSelected
          ? blockApiOptions
          : isDepartmentStateSelected
            ? districtApiOptions
            : emptyOptions
    : isHierarchyFourthLevelSelected
      ? villageApiOptions
      : isHierarchyThirdLevelSelected
        ? gramPanchayatApiOptions
        : isHierarchySecondLevelSelected
          ? blockApiOptions
          : isHierarchyStateSelected
            ? districtApiOptions
            : emptyOptions
  const {
    boundaryOverallPerformanceOptions,
    districtMapChartData,
    districtToStateMap,
    effectiveHoveredOverallPerformanceRow,
    isDistrictMapLoading,
    isMapDataLoading,
    mapChartData,
    overallPerformanceLocationOptions,
    overallPerformanceTableData,
  } = useCentralDashboardMapPerformance({
    averagePersonsPerHousehold,
    averageSchemeRegularityData,
    averageWaterSupplyData,
    emptyEntityPerformance,
    expectedOverallPerformanceOptions,
    filteredNationalDashboardBoundaries,
    filteredNationalDashboardData,
    hoveredOverallPerformanceRow,
    isCentralLandingView,
    isDepartmentCircleSelected,
    isDepartmentDivisionSelected,
    isDepartmentStateSelected,
    isDepartmentTabActive,
    isDepartmentZoneSelected,
    isHierarchyFourthLevelSelected,
    isHierarchySecondLevelSelected,
    isHierarchyStateSelected,
    isHierarchyThirdLevelSelected,
    isMapDistrictView,
    isNationalDashboardBoundariesPending,
    isOnboardedChild,
    isOnboardedChildrenLoading,
    isTenantBoundariesFetching,
    isTenantBoundariesLoading,
    isTenantBoundaryGeoJsonFetching,
    isTenantBoundaryGeoJsonLoading,
    nationalDashboardBoundariesData,
    nationalDefaultAverageMembersPerHousehold,
    shouldFetchTenantBoundaryGeoJson,
    tenantBoundaryAnalyticsParams,
    tenantBoundaryData,
    tenantBoundaryGeoJsonData,
    tenantBoundaryLocationOptions,
    waterQuantityRegionWiseData,
  })
  const {
    derivedVillageSchemeId,
    operatorsPerformanceAnalyticsTable,
    outageReasonsTimeTrendData,
    schemeStatusData,
    quantityPerformanceData,
    quantityTimeTrendData,
    readingSubmissionStatusData,
    regularityPerformanceData,
    regularityTimeTrendData,
    supplySubmissionRateData,
    villagePumpOperatorDetails,
  } = buildCentralDashboardPerformanceData({
    averagePersonsPerHousehold,
    averageSchemeRegularityData,
    averageWaterSupplyData,
    emptyEntityPerformance,
    filteredNationalDashboardData,
    hierarchyType,
    isCentralLandingView,
    isHierarchyLeafSelected,
    litersPerPersonPerDay,
    nationalDefaultAverageMembersPerHousehold,
    nationalDefaultWaterNormLitersPerPersonPerDay,
    nationalDemandInputsByTenantId,
    nationalSchemeQuantityPeriodicData,
    nationalSchemeRegularityPeriodicData,
    outageReasonsPeriodicData,
    readingSubmissionRateData,
    schemePerformanceData,
    schemeRegularityPeriodicData,
    screenDateFormat,
    selectedSchemeId,
    submissionStatusData,
    tenantBoundaryRegions: tenantBoundaryData?.childRegions,
    waterQuantityPeriodicData,
  })
  const {
    comparisonDays,
    currentRegularityKpi,
    currentWaterSupplyKpis,
    previousRegularityKpi,
    previousWaterSupplyKpis,
  } = useCentralDashboardKpis({
    averagePersonsPerHousehold,
    averageWaterSupplyData,
    currentRegularityKpiData,
    currentWaterSupplyKpiData,
    filteredNationalDashboardData,
    filteredPreviousNationalDashboardData,
    isCentralLandingView,
    isHierarchyLeafSelected,
    nationalDefaultAverageMembersPerHousehold,
    previousAnalyticsRange,
    previousRegularityKpiData,
    previousSchemeQuantityPeriodicData,
    previousSchemeRegularityPeriodicData,
    previousWaterQuantityPeriodicData,
    previousWaterSupplyKpiData,
    // Duration-scoped copies: the trend payloads may cover a widened 30-day window, which
    // would silently change the village KPI tiles.
    schemeRegularityPeriodicData: kpiSchemeRegularityPeriodicData,
    waterQuantityPeriodicData: kpiWaterQuantityPeriodicData,
  })
  const { handleMapRegionClick, handleOverallPerformanceRowClick, handleStateHover } =
    useCentralDashboardNavigation({
      boundaryOverallPerformanceOptions,
      districtToStateMap,
      expectedOverallPerformanceOptions,
      handleBlockChange,
      handleDepartmentCircleChange,
      handleDepartmentDivisionChange,
      handleDepartmentSubdivisionChange,
      handleDepartmentVillageChange,
      handleDepartmentZoneChange,
      handleDistrictChange,
      handleGramPanchayatChange,
      handleHabitationChange,
      handleVillageChange,
      isCentralLandingView,
      isDepartmentCircleSelected,
      isDepartmentDivisionSelected,
      isDepartmentStateSelected,
      isDepartmentSubdivisionSelected,
      isDepartmentTabActive,
      isDepartmentZoneSelected,
      isHierarchyFourthLevelSelected,
      isHierarchySecondLevelSelected,
      isHierarchyStateSelected,
      isHierarchyThirdLevelSelected,
      isMapDistrictView,
      isOnboardedByLevel,
      locationSearchStates,
      mapChartData,
      overallPerformanceLocationOptions,
      overallPerformanceTableData,
      setActiveTrailIndex,
      setFilterTabIndex,
      setHoveredOverallPerformanceRow,
      setSelectedScheme,
      updateFilterUrl,
    })

  const { mutate: downloadSchemeReport, isPending: isSchemeDownloading } =
    useSchemePerformanceDownloadMutation()

  if (
    !dashboardData.kpis ||
    !dashboardData.mapData ||
    !dashboardData.demandSupply ||
    !dashboardData.readingSubmissionStatus ||
    !dashboardData.pumpOperators ||
    !dashboardData.readingCompliance ||
    !dashboardData.waterSupplyOutages ||
    !dashboardData.topPerformers ||
    !dashboardData.worstPerformers ||
    !dashboardData.regularityData ||
    !dashboardData.continuityData
  ) {
    return (
      <Flex h="100vh" align="center" justify="center">
        <Box textAlign="center">
          <Heading fontSize="2xl" fontWeight="bold" color="red.600">
            {t('invalidDataStructure')}
          </Heading>
          <Text mt={2} color="gray.600">
            {t('dashboardDataIncomplete')}
          </Text>
        </Box>
      </Flex>
    )
  }

  const {
    operatorsPerformanceTable,
    pumpOperatorsTotal,
    resolvedDashboardData,
    waterSupplyOutageDistributionData,
    waterSupplyOutagesData,
  } = buildCentralDashboardResolvedData({
    dashboardData,
    filteredNationalDashboardData,
    isCentralLandingView,
    operatorsPerformanceAnalyticsTable,
    outageReasonsData,
    outageReasonsTimeTrendData,
    schemeStatusData,
    readingSubmissionStatusData,
    shouldFetchSchemePerformanceAnalytics,
  })

  const continuousSchemesCount = continuousSchemesData?.continuousSchemeCount ?? 0
  const previousContinuousSchemesCount = previousContinuousSchemesData?.continuousSchemeCount ?? 0
  const criticalSchemesCount = criticalSchemesData?.criticalSchemeCount ?? 0
  const visibleCoreMetrics = buildCentralDashboardKpiMetrics({
    comparisonDays,
    continuousSchemesCount,
    criticalSchemesCount,
    currentRegularityKpi,
    currentWaterSupplyKpis,
    isCentralLandingView,
    numberLocale: i18n.resolvedLanguage === 'hi' ? 'hi-IN' : 'en-IN',
    previousContinuousSchemesCount,
    previousRegularityKpi,
    previousWaterSupplyKpis,
    t,
  })
  const inSingleTenantMode = isSingleTenantMode()

  const handleSchemeDownload = () => {
    if (!schemePerformanceAnalyticsParams) return

    const { level, hierarchy } = resolveDashboardLevel({
      searchParams: new URLSearchParams(dashboardSearch),
      stateSlug: effectiveSelectedState,
      isSingleTenant: inSingleTenantMode,
      activeHierarchy,
    })
    trackEvent('export_data', { level, hierarchy, format: 'csv' })

    const { pageNumber: _page, limit: _limit, ...downloadParams } = schemePerformanceAnalyticsParams
    downloadSchemeReport(downloadParams, {
      onSuccess: (blobUrl) => {
        const ts = new Date().toISOString().replace(/[-:]/g, '').replace('T', '_').slice(0, 15)
        const a = document.createElement('a')
        a.href = blobUrl
        a.download = `schemes-performance_${ts}.csv`
        document.body.appendChild(a)
        a.click()
        a.remove()
        URL.revokeObjectURL(blobUrl)
      },
    })
  }

  const renderProps = buildCentralDashboardRenderProps({
    layout,
    isLayoutResolving,
    activeLeafSelection,
    activeTrailIndex: effectiveTrailIndex,
    analyticsParentId,
    blockOptions,
    districtMapChartData,
    districtOptions,
    durationDateFormat,
    effectiveHoveredOverallPerformanceRow,
    effectiveSelectedState,
    emptyOptions,
    filterTabIndex,
    filteredNationalDashboardBoundary: filteredNationalDashboardBoundaries.nationalBoundary,
    gramPanchayatOptions,
    handleMapRegionClick,
    handleOverallPerformanceRowClick,
    handleStateHover,
    hierarchyType,
    isAdvancedEnabled,
    isBlockSelected,
    isCentralLandingView,
    isDepartmentStateSelected,
    isDistrictMapLoading,
    isDistrictSelected,
    isGramPanchayatSelected,
    isMapDataLoading,
    isMapDistrictView,
    isMapFullscreen,
    isMapRegularityView,
    isNationalSchemeQuantityPeriodicFetching,
    isNationalSchemeRegularityPeriodicFetching,
    isOutageDistributionLoading: isOutageDistributionWidgetLoading,
    isOutageReasonsError: isOutageReasonsWidgetError,
    isOutageReasonsLoading: isOutageReasonsWidgetLoading,
    isOutageTrendError,
    isOverallPerformanceLoading,
    isOverallPerformanceError,
    isQuantityPerformanceError,
    isQuantityPerformanceLoading,
    isQuantityTimeTrendError,
    isReadingSubmissionRateError: isReadingSubmissionRateWidgetError,
    isReadingSubmissionRateLoading: isReadingSubmissionRateWidgetLoading,
    isReadingSubmissionStatusError: isSubmissionStatusError,
    isReadingSubmissionStatusLoading: isSubmissionStatusPending,
    isRegularityPerformanceError,
    isRegularityPerformanceLoading,
    isRegularityTimeTrendError,
    isSchemePerformanceError,
    isSchemePerformanceLoading: isSchemePerformancePending,
    isSchemeRegularityPeriodicFetching,
    isSingleTenantMode: inSingleTenantMode,
    isStateSelected,
    isOutageTimeViewEnabled,
    isWaterQuantityPeriodicAwaitingParams,
    isWaterQuantityPeriodicFetching,
    mapChartData,
    onActiveTrailChange: setActiveTrailIndex,
    onBlockChange: handleBlockChange,
    onClear: handleClearFilters,
    onDepartmentCircleChange: handleDepartmentCircleChange,
    onDepartmentDivisionChange: handleDepartmentDivisionChange,
    onDepartmentStateChange: handleDepartmentStateChange,
    onDepartmentSubdivisionChange: handleDepartmentSubdivisionChange,
    onDepartmentVillageChange: handleDepartmentVillageChange,
    onDepartmentZoneChange: handleDepartmentZoneChange,
    onDistrictChange: handleDistrictChange,
    onGramPanchayatChange: handleGramPanchayatChange,
    onHabitationChange: handleHabitationChange,
    onOutageDistributionTimeScaleTabChange: setOutageDistributionTimeScaleTab,
    onQuantityTimeScaleTabChange: setQuantityTimeScaleTab,
    onRegularityTimeScaleTabChange: setRegularityTimeScaleTab,
    onSchemeDownload: handleSchemeDownload,
    isSchemeDownloading,
    onSchemePageChange: handleSchemePageChange,
    onSchemeSortChange: handleSchemeSortChange,
    schemeSortBy: schemeSort.by,
    schemeSortDir: schemeSort.dir,
    onStateChange: handleStateChange,
    onTabChange: handleFilterTabChange,
    operatorsPerformanceTable,
    outageDistributionTimeScaleTab,
    overallPerformanceEntityLabel,
    overallPerformanceScrollHeight,
    overallPerformanceTableData,
    performanceSummaryCardMaxHeight,
    performanceSummaryTitle: t('overallPerformance.title', {
      defaultValue: 'Performance Summary',
    }),
    pumpOperatorsTotal,
    quantityPerformanceData,
    quantityTimeScaleTab,
    quantityTimeTrendData,
    regularityPerformanceData,
    regularityTimeScaleTab,
    regularityTimeTrendData,
    resolvedDashboardData,
    schemePerformancePage,
    screenDateFormat,
    selectedBlock,
    selectedDepartmentCircle,
    selectedDepartmentDivision,
    selectedDepartmentState,
    selectedDepartmentSubdivision,
    selectedDepartmentVillage,
    selectedDepartmentZone,
    selectedDistrict,
    selectedDuration: effectiveSelectedDuration,
    selectedGramPanchayat,
    selectedHabitation,
    selectedScheme,
    selectedState,
    selectedVillage,
    setHoveredOverallPerformanceRow,
    setIsMapDistrictView,
    setIsMapFullscreen,
    setIsMapRegularityView,
    setSelectedDuration: handleSelectedDurationChange,
    setSelectedScheme,
    setSelectedVillage: handleVillageChange,
    shouldShowMapAlongsidePerformance,
    supplySubmissionRateData,
    supplySubmissionRateLabel,
    tableDateFormat,
    tenantBoundaryParentGeoJson:
      tenantBoundaryGeoJsonData?.parsedParentBoundaryGeoJson ?? undefined,
    tenantCode: selectedTenant?.tenantCode,
    totalSchemePages,
    allSchemeIds: schemePerformanceData?.topSchemes?.map((s) => s.schemeId) ?? [],
    startDate: analyticsDateRange.startDate,
    endDate: analyticsDateRange.endDate,
    villageOptions,
    villagePumpOperatorDetails,
    visibleCoreMetrics,
    waterSupplyOutageDistributionData,
    waterSupplyOutagesData,
    derivedVillageSchemeId,
  })

  return <CentralDashboardContent {...renderProps} />
}
