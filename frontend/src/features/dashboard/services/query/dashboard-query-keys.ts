import type {
  AverageSchemeRegularityQueryParams,
  AverageWaterSupplyPerRegionQueryParams,
  ContinuousSchemesQueryParams,
  CriticalSchemesQueryParams,
  DashboardLevel,
  NationalSchemeRegularityPeriodicQueryParams,
  NationalDashboardQueryParams,
  OnboardedRegionsQueryParams,
  OutageReasonsPeriodicQueryParams,
  OutageReasonsQueryParams,
  ReadingComplianceQueryParams,
  PumpOperatorDetailsQueryParams,
  PumpOperatorsBySchemeQueryParams,
  ReadingSubmissionRateQueryParams,
  SchemeRegularityPeriodicQueryParams,
  SchemePerformanceQueryParams,
  SubmissionStatusQueryParams,
  TenantBoundaryGeoJsonQueryParams,
  WaterQuantityPeriodicQueryParams,
  TenantBoundaryQueryParams,
  WaterQuantityRegionWiseQueryParams,
} from '../../types'

const DEFAULT_ANALYTICS_SCOPE = 'child'

const normalizeAnalyticsScope = <T extends { scope?: 'current' | 'child' } | null>(params: T) =>
  params?.scope ?? DEFAULT_ANALYTICS_SCOPE

export const dashboardQueryKeys = {
  all: ['dashboard'] as const,
  data: (level: DashboardLevel, entityId?: string) =>
    ['dashboard', 'data', level, entityId] as const,
  tenantPublicConfig: (tenantId?: number) =>
    ['dashboard', 'tenant-public-config', tenantId] as const,
  nationalDashboard: (params: NationalDashboardQueryParams | null) =>
    ['dashboard', 'analytics', 'national-dashboard', params?.startDate, params?.endDate] as const,
  nationalDashboardBoundaries: () =>
    ['dashboard', 'analytics', 'national-dashboard-boundaries'] as const,
  nationalDashboardDistrictBoundaries: () =>
    ['dashboard', 'analytics', 'national-dashboard-district-boundaries'] as const,
  nationalOnboardedDistricts: () =>
    ['dashboard', 'analytics', 'national-onboarded-districts'] as const,
  averageWaterSupplyPerRegion: (params: AverageWaterSupplyPerRegionQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'average-water-supply-per-region',
      params?.tenantId,
      params?.parentLgdId,
      params?.parentDepartmentId,
      normalizeAnalyticsScope(params),
      params?.startDate,
      params?.endDate,
    ] as const,
  waterQuantityPeriodic: (params: WaterQuantityPeriodicQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'water-quantity-periodic',
      params?.tenantId,
      params?.lgdId,
      params?.departmentId,
      params?.scale,
      params?.startDate,
      params?.endDate,
    ] as const,
  waterQuantityRegionWise: (params: WaterQuantityRegionWiseQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'water-quantity-region-wise',
      params?.tenantId,
      params?.parentLgdId,
      params?.parentDepartmentId,
      normalizeAnalyticsScope(params),
      params?.startDate,
      params?.endDate,
    ] as const,
  schemeRegularityPeriodic: (params: SchemeRegularityPeriodicQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'scheme-regularity-periodic',
      params?.tenantId,
      params?.lgdId,
      params?.departmentId,
      params?.scale,
      params?.startDate,
      params?.endDate,
    ] as const,
  nationalSchemeRegularityPeriodic: (params: NationalSchemeRegularityPeriodicQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'national-scheme-regularity-periodic',
      params?.scale,
      params?.startDate,
      params?.endDate,
    ] as const,
  averageSchemeRegularity: (params: AverageSchemeRegularityQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'average-scheme-regularity',
      params?.tenantId,
      params?.parentLgdId,
      params?.parentDepartmentId,
      normalizeAnalyticsScope(params),
      params?.startDate,
      params?.endDate,
    ] as const,
  tenantBoundaries: (params: TenantBoundaryQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'tenant-boundaries',
      params?.tenantId,
      params?.parentLgdId,
      params?.parentDepartmentId,
      params?.startDate,
      params?.endDate,
    ] as const,
  tenantBoundaryGeoJson: (params: TenantBoundaryGeoJsonQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'tenant-boundary-geojson',
      params?.tenantId,
      params?.parentLgdId,
      params?.parentDepartmentId,
    ] as const,
  onboardedRegions: (params: OnboardedRegionsQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'onboarded-regions',
      params?.tenantId,
      params?.parentLgdId,
      params?.parentDepartmentId,
    ] as const,
  readingSubmissionRate: (params: ReadingSubmissionRateQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'reading-submission-rate',
      params?.tenantId,
      params?.parentLgdId,
      params?.parentDepartmentId,
      normalizeAnalyticsScope(params),
      params?.startDate,
      params?.endDate,
    ] as const,
  /** Every scheme-performance query of one tenant's area, whatever its dates, page or sort. */
  schemePerformanceArea: (params: SchemePerformanceQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'scheme-performance',
      params?.tenantId,
      params?.parentLgdId,
      params?.parentDepartmentId,
    ] as const,
  schemePerformance: (params: SchemePerformanceQueryParams | null) =>
    [
      ...dashboardQueryKeys.schemePerformanceArea(params),
      params?.startDate,
      params?.endDate,
      params?.pageNumber ?? 1,
      params?.limit ?? 15,
      params?.sortBy ?? 'reportingRate',
      params?.sortDir ?? 'desc',
    ] as const,
  criticalSchemes: (params: CriticalSchemesQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'critical-schemes',
      params?.tenantId,
      params?.lgdId,
      params?.departmentId,
      params?.startDate,
      params?.endDate,
      params?.list ?? false,
      params?.page,
      params?.limit,
    ] as const,
  continuousSchemes: (params: ContinuousSchemesQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'continuous-schemes',
      params?.tenantId,
      params?.lgdId,
      params?.departmentId,
      params?.startDate,
      params?.endDate,
      params?.list ?? false,
      params?.page,
      params?.limit,
    ] as const,
  pumpOperatorsByScheme: (params: PumpOperatorsBySchemeQueryParams | null) =>
    ['dashboard', 'pump-operator', 'by-scheme', params?.tenant_code, params?.scheme_id] as const,
  pumpOperatorDetails: (params: PumpOperatorDetailsQueryParams | null) =>
    [
      'dashboard',
      'pump-operator',
      'details',
      params?.pumpOperatorUuid,
      params?.tenant_code,
      params?.scheme_id,
      params?.startDate,
      params?.endDate,
    ] as const,
  // One infinite query holds every page, so the page number is not part of the key.
  readingCompliance: (params: Omit<ReadingComplianceQueryParams, 'page'> | null) =>
    [
      'dashboard',
      'pump-operator',
      'reading-compliance',
      params?.tenant_code,
      params?.scheme_id,
      params?.pump_operator_id,
      params?.startDate,
      params?.endDate,
      params?.size,
    ] as const,
  submissionStatus: (params: SubmissionStatusQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'submission-status',
      params?.tenantId,
      params?.lgdId,
      params?.departmentId,
      params?.startDate,
      params?.endDate,
    ] as const,
  outageReasons: (params: OutageReasonsQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'outage-reasons',
      params?.tenantId,
      params?.parentLgdId,
      params?.parentDepartmentId,
      params?.startDate,
      params?.endDate,
    ] as const,
  outageReasonsPeriodic: (params: OutageReasonsPeriodicQueryParams | null) =>
    [
      'dashboard',
      'analytics',
      'outage-reasons-periodic',
      params?.tenantId,
      params?.lgdId,
      params?.departmentId,
      params?.scale,
      params?.startDate,
      params?.endDate,
    ] as const,
}
