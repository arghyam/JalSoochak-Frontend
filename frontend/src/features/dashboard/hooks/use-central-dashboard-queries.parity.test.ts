/**
 * Query oracle for the public dashboard.
 *
 * Records, per dashboard level, which analytics queries `useCentralDashboardQueries` starts
 * (`enabled: true`). Each call is named from its parameters — not its position — so the oracle
 * stays correct if the hook's calls are reordered. The analytics, trend and previous-period
 * date ranges and the three time scales are all distinct, which makes every call identifiable.
 */
import { createElement, type ReactNode } from 'react'
import { describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import { normalizeDashboardLayout } from '../services/api/normalizers/dashboard-layout-normalizer'
import type { StateUtOption } from '../types'
import type {
  DashboardKpi,
  DashboardLayoutWidget,
  DashboardWidgetType,
} from '../types/dashboard-layout'
import withOutageChartsLayout from '../utils/dashboard-layout/__fixtures__/with-outage-charts-layout.json'
import { NO_DATA_NEEDS, collectDataNeeds } from '../utils/dashboard-layout/dashboard-data-needs'
import { DEFAULT_LAYOUTS } from '../utils/dashboard-layout/default-layouts'
import { resolveLevelLayout } from '../utils/dashboard-layout/resolve-level-layout'
import { getPreviousPeriodRange } from '../utils/formulas'
import { useCentralDashboardQueries } from './use-central-dashboard-queries'

type QueryOptions = { params?: Record<string, unknown> | null; enabled?: boolean }
type QueryCall = { hook: string; options: QueryOptions }

const mockQueryCalls: QueryCall[] = []
const mockRecordQuery = (hook: string, options: QueryOptions) => {
  mockQueryCalls.push({ hook, options })
  return {
    data: undefined,
    isLoading: false,
    isFetching: false,
    isError: false,
    error: null,
    isAwaitingParams: false,
  }
}

jest.mock('../services/query/use-average-scheme-regularity-query', () => ({
  useAverageSchemeRegularityQuery: (options: QueryOptions) =>
    mockRecordQuery('useAverageSchemeRegularityQuery', options),
}))
jest.mock('../services/query/use-average-water-supply-per-region-query', () => ({
  useAverageWaterSupplyPerRegionQuery: (options: QueryOptions) =>
    mockRecordQuery('useAverageWaterSupplyPerRegionQuery', options),
}))
jest.mock('../services/query/use-continuous-schemes-query', () => ({
  useContinuousSchemesQuery: (options: QueryOptions) =>
    mockRecordQuery('useContinuousSchemesQuery', options),
}))
jest.mock('../services/query/use-critical-schemes-query', () => ({
  useCriticalSchemesQuery: (options: QueryOptions) =>
    mockRecordQuery('useCriticalSchemesQuery', options),
}))
jest.mock('../services/query/use-national-dashboard-boundaries-query', () => ({
  useNationalDashboardBoundariesQuery: (options: QueryOptions) =>
    mockRecordQuery('useNationalDashboardBoundariesQuery', options),
}))
jest.mock('../services/query/use-national-dashboard-query', () => ({
  useNationalDashboardQuery: (options: QueryOptions) =>
    mockRecordQuery('useNationalDashboardQuery', options),
}))
jest.mock('../services/query/use-national-scheme-regularity-periodic-query', () => ({
  useNationalSchemeRegularityPeriodicQuery: (options: QueryOptions) =>
    mockRecordQuery('useNationalSchemeRegularityPeriodicQuery', options),
}))
jest.mock('../services/query/use-outage-reasons-periodic-query', () => ({
  useOutageReasonsPeriodicQuery: (options: QueryOptions) =>
    mockRecordQuery('useOutageReasonsPeriodicQuery', options),
}))
jest.mock('../services/query/use-outage-reasons-query', () => ({
  useOutageReasonsQuery: (options: QueryOptions) =>
    mockRecordQuery('useOutageReasonsQuery', options),
}))
jest.mock('../services/query/use-reading-submission-rate-query', () => ({
  useReadingSubmissionRateQuery: (options: QueryOptions) =>
    mockRecordQuery('useReadingSubmissionRateQuery', options),
}))
jest.mock('../services/query/use-scheme-performance-query', () => ({
  useSchemePerformanceQuery: (options: QueryOptions) =>
    mockRecordQuery('useSchemePerformanceQuery', options),
}))
jest.mock('../services/query/use-scheme-regularity-periodic-query', () => ({
  useSchemeRegularityPeriodicQuery: (options: QueryOptions) =>
    mockRecordQuery('useSchemeRegularityPeriodicQuery', options),
}))
jest.mock('../services/query/use-submission-status-query', () => ({
  useSubmissionStatusQuery: (options: QueryOptions) =>
    mockRecordQuery('useSubmissionStatusQuery', options),
}))
jest.mock('../services/query/use-tenant-boundaries-query', () => ({
  useTenantBoundariesQuery: (options: QueryOptions) =>
    mockRecordQuery('useTenantBoundariesQuery', options),
}))
jest.mock('../services/query/use-tenant-boundary-geojson-query', () => ({
  useTenantBoundaryGeoJsonQuery: (options: QueryOptions) =>
    mockRecordQuery('useTenantBoundaryGeoJsonQuery', options),
}))
jest.mock('../services/query/use-water-quantity-periodic-query', () => ({
  useWaterQuantityPeriodicQuery: (options: QueryOptions) =>
    mockRecordQuery('useWaterQuantityPeriodicQuery', options),
}))
jest.mock('../services/query/use-water-quantity-region-wise-query', () => ({
  useWaterQuantityRegionWiseQuery: (options: QueryOptions) =>
    mockRecordQuery('useWaterQuantityRegionWiseQuery', options),
}))
// Onboarded-children lookups are always on and outside this oracle.
jest.mock('./use-onboarded-child-metrics', () => ({
  useOnboardedChildMetrics: () => ({
    isLoading: false,
    isOnboardedChild: () => true,
    retainOnboarded: <T>(data: T) => data,
  }),
}))

const ANALYTICS_RANGE = { startDate: '2026-03-01', endDate: '2026-03-07' }
const TREND_RANGE = { startDate: '2026-02-06', endDate: '2026-03-07' }
const PREVIOUS_RANGE = getPreviousPeriodRange(ANALYTICS_RANGE.startDate, ANALYTICS_RANGE.endDate)
const QUANTITY_SCALE = 'week'
const REGULARITY_SCALE = 'month'
const OUTAGE_SCALE = 'quarter'
const PARENT_ID = 101

const ASSAM: StateUtOption = {
  value: 'assam',
  label: 'Assam',
  tenantId: 18,
  tenantCode: 'AS',
  status: 'ACTIVE',
}

type Range = 'current' | 'trend' | 'previous'

function rangeOf(params: Record<string, unknown>): Range {
  if (params.startDate === ANALYTICS_RANGE.startDate) return 'current'
  if (params.startDate === TREND_RANGE.startDate) return 'trend'
  if (params.startDate === PREVIOUS_RANGE.startDate) return 'previous'
  throw new Error(`Unrecognised date range starting ${String(params.startDate)}`)
}

const byRange =
  (labels: Partial<Record<Range, string>>) =>
  (params: Record<string, unknown>): string => {
    const label = labels[rangeOf(params)]
    if (!label) throw new Error(`Unexpected ${rangeOf(params)} range`)
    return label
  }

/** Names each call after the data it fetches (the plan's §6.4 vocabulary). */
const QUERY_LABELS: Record<string, (params: Record<string, unknown>) => string> = {
  useNationalDashboardBoundariesQuery: () => 'nationalBoundaries',
  useNationalDashboardQuery: byRange({
    current: 'nationalDashboard',
    previous: 'previousNationalDashboard',
  }),
  useNationalSchemeRegularityPeriodicQuery: (params) =>
    params.scale === QUANTITY_SCALE ? 'nationalQuantityTrend' : 'nationalRegularityTrend',
  useAverageWaterSupplyPerRegionQuery: (params) =>
    rangeOf(params) === 'previous'
      ? 'previousWaterSupplyKpi'
      : params.scope === 'current'
        ? 'currentWaterSupplyKpi'
        : 'averageWaterSupply',
  useAverageSchemeRegularityQuery: (params) =>
    params.scope === 'child'
      ? 'averageRegularity'
      : rangeOf(params) === 'previous'
        ? 'previousRegularityKpi'
        : 'currentRegularityKpi',
  useWaterQuantityRegionWiseQuery: () => 'waterQuantityRegionWise',
  useTenantBoundariesQuery: () => 'tenantBoundaries',
  useTenantBoundaryGeoJsonQuery: () => 'tenantBoundaryGeoJson',
  useWaterQuantityPeriodicQuery: byRange({
    trend: 'quantityTrend',
    current: 'leafQuantityKpiPeriodic',
    previous: 'leafPreviousQuantityKpiPeriodic',
  }),
  // The leaf's previous quantity and regularity KPI calls share one set of params (one request).
  useSchemeRegularityPeriodicQuery: byRange({
    trend: 'regularityTrend',
    current: 'leafRegularityKpiPeriodic',
    previous: 'leafPreviousKpiPeriodic',
  }),
  useContinuousSchemesQuery: byRange({
    current: 'continuousSchemes',
    previous: 'previousContinuousSchemes',
  }),
  useCriticalSchemesQuery: byRange({
    current: 'criticalSchemes',
    previous: 'previousCriticalSchemes',
  }),
  useSubmissionStatusQuery: () => 'submissionStatus',
  useReadingSubmissionRateQuery: () => 'readingSubmissionRate',
  useSchemePerformanceQuery: () => 'schemePerformance',
  useOutageReasonsQuery: () => 'outageReasons',
  useOutageReasonsPeriodicQuery: () => 'outageTrend',
}

function labelCall({ hook, options }: QueryCall): string {
  const label = QUERY_LABELS[hook]
  if (!label) throw new Error(`No label for ${hook}`)
  return label(options.params ?? {})
}

type OracleLevel =
  | 'NATIONAL'
  | 'LGD_1'
  | 'LGD_2'
  | 'LGD_3'
  | 'LGD_4'
  | 'LGD_5'
  | 'DEPARTMENT_1'
  | 'DEPARTMENT_2'
  | 'DEPARTMENT_3'
  | 'DEPARTMENT_4'
  | 'DEPARTMENT_5'
  | 'DEPARTMENT_6'

type QueryParams = Omit<Parameters<typeof useCentralDashboardQueries>[0], 'dataNeeds'>

/** What the dashboard passes for a tenant without `DASHBOARD_LAYOUT`: its built-in layout's needs. */
const builtInDataNeeds = (level: OracleLevel) =>
  collectDataNeeds(resolveLevelLayout(level, null, { showNationalSupplyOutageCharts: false }))

const NATIONAL_PARAMS: QueryParams = {
  activeTenantIds: new Set([ASSAM.tenantId as number]),
  knownTenantIds: new Set([ASSAM.tenantId as number]),
  analyticsDateRange: ANALYTICS_RANGE,
  analyticsParentId: 0,
  defaultAverageMembersPerHousehold: 5,
  defaultWaterNormLitersPerPersonPerDay: 55,
  hasCentralLandingFilters: false,
  hasValidAnalyticsParentId: false,
  hasValidSubmissionStatusParentId: false,
  hierarchyType: 'LGD',
  isHierarchyFourthLevelSelected: false,
  isHierarchyLeafSelected: false,
  isHierarchySecondLevelSelected: false,
  isHierarchyStateSelected: false,
  isHierarchyThirdLevelSelected: false,
  performanceTrendDateRange: TREND_RANGE,
  schemePerformancePage: 1,
  schemeSortBy: 'reportingRate',
  schemeSortDir: 'desc',
  selectedOutageApiScale: OUTAGE_SCALE,
  selectedQuantityApiScale: QUANTITY_SCALE,
  selectedRegularityApiScale: REGULARITY_SCALE,
  selectedScheme: '',
  selectedTenant: undefined,
  // What `useCentralDashboardTenantConfig` computes with no map keys configured.
  shouldFetchTenantBoundaryGeoJson: true,
  submissionStatusParentId: 0,
}

/** Mirrors `useCentralDashboardFilters`: every level keeps its ancestors' flags set. */
function tenantLevelParams(hierarchyType: 'LGD' | 'DEPARTMENT', depth: number): QueryParams {
  return {
    ...NATIONAL_PARAMS,
    analyticsParentId: PARENT_ID,
    hasCentralLandingFilters: true,
    hasValidAnalyticsParentId: true,
    hasValidSubmissionStatusParentId: true,
    hierarchyType,
    isHierarchyStateSelected: depth >= 1,
    isHierarchySecondLevelSelected: depth >= 2,
    isHierarchyThirdLevelSelected: depth >= 3,
    isHierarchyFourthLevelSelected: depth >= 4,
    isHierarchyLeafSelected: depth >= 5,
    selectedTenant: ASSAM,
    submissionStatusParentId: PARENT_ID,
  }
}

const LEVEL_PARAMS: Record<OracleLevel, QueryParams> = {
  NATIONAL: NATIONAL_PARAMS,
  LGD_1: tenantLevelParams('LGD', 1),
  LGD_2: tenantLevelParams('LGD', 2),
  LGD_3: tenantLevelParams('LGD', 3),
  LGD_4: tenantLevelParams('LGD', 4),
  LGD_5: tenantLevelParams('LGD', 5),
  DEPARTMENT_1: tenantLevelParams('DEPARTMENT', 1),
  DEPARTMENT_2: tenantLevelParams('DEPARTMENT', 2),
  DEPARTMENT_3: tenantLevelParams('DEPARTMENT', 3),
  DEPARTMENT_4: tenantLevelParams('DEPARTMENT', 4),
  DEPARTMENT_5: tenantLevelParams('DEPARTMENT', 5),
  DEPARTMENT_6: tenantLevelParams('DEPARTMENT', 6),
}

function enabledQueries(level: OracleLevel, dataNeeds = builtInDataNeeds(level)): string[] {
  mockQueryCalls.length = 0
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children)

  renderHook(() => useCentralDashboardQueries({ ...LEVEL_PARAMS[level], dataNeeds }), { wrapper })

  const labels = mockQueryCalls.filter(({ options }) => options.enabled).map(labelCall)
  return [...new Set(labels)].sort()
}

// ---------------------------------------------------------------------------------------------
// Expected query sets (captured on dev 2597c1e). Since queries follow the layout's data needs,
// the built-in tenant layouts start no outage query, and the state's starts no scheme query.
// ---------------------------------------------------------------------------------------------

const NATIONAL_QUERIES = [
  'nationalBoundaries',
  'nationalDashboard',
  'nationalQuantityTrend',
  'nationalRegularityTrend',
  'previousNationalDashboard',
]

// `currentWaterSupplyKpi` never starts at a tenant level: its params are null whenever the
// state is selected, and every tenant level keeps the state selected.
const NON_LEAF_QUERIES = [
  'averageRegularity',
  'averageWaterSupply',
  'continuousSchemes',
  'criticalSchemes',
  'currentRegularityKpi',
  'previousContinuousSchemes',
  'previousCriticalSchemes',
  'previousRegularityKpi',
  'previousWaterSupplyKpi',
  'quantityTrend',
  'readingSubmissionRate',
  'regularityTrend',
  'schemePerformance',
  'submissionStatus',
  'tenantBoundaries',
  'tenantBoundaryGeoJson',
  'waterQuantityRegionWise',
]

const STATE_QUERIES = NON_LEAF_QUERIES.filter((query) => query !== 'schemePerformance')

const LEAF_QUERIES = [
  'continuousSchemes',
  'criticalSchemes',
  'leafPreviousKpiPeriodic',
  'leafPreviousQuantityKpiPeriodic',
  'leafQuantityKpiPeriodic',
  'leafRegularityKpiPeriodic',
  'previousContinuousSchemes',
  'previousCriticalSchemes',
  'quantityTrend',
  'regularityTrend',
  'schemePerformance',
  'submissionStatus',
]

const EXPECTED_QUERIES: Record<OracleLevel, string[]> = {
  NATIONAL: NATIONAL_QUERIES,
  LGD_1: STATE_QUERIES,
  LGD_2: NON_LEAF_QUERIES,
  LGD_3: NON_LEAF_QUERIES,
  LGD_4: NON_LEAF_QUERIES,
  LGD_5: LEAF_QUERIES,
  DEPARTMENT_1: STATE_QUERIES,
  DEPARTMENT_2: NON_LEAF_QUERIES,
  DEPARTMENT_3: NON_LEAF_QUERIES,
  DEPARTMENT_4: NON_LEAF_QUERIES,
  DEPARTMENT_5: LEAF_QUERIES,
  DEPARTMENT_6: LEAF_QUERIES,
}

describe('useCentralDashboardQueries parity', () => {
  it.each(Object.keys(LEVEL_PARAMS) as OracleLevel[])('%s starts its queries', (level) => {
    expect(enabledQueries(level)).toEqual(EXPECTED_QUERIES[level])
  })

  it('can name every call that has params, enabled or not', () => {
    for (const level of Object.keys(LEVEL_PARAMS) as OracleLevel[]) {
      enabledQueries(level)
      const callsWithParams = mockQueryCalls.filter(({ options }) => options.params)
      expect(() => callsWithParams.map(labelCall)).not.toThrow()
    }
  })
})

// ---------------------------------------------------------------------------------------------
// Data-needs gating: a tenant query starts only when a widget of the layout reads its data
// ---------------------------------------------------------------------------------------------

type TenantLevel = Exclude<OracleLevel, 'NATIONAL'>

const TENANT_LEVELS = (Object.keys(LEVEL_PARAMS) as OracleLevel[]).filter(
  (level): level is TenantLevel => level !== 'NATIONAL'
)

type WidgetEdit = (widget: DashboardLayoutWidget) => DashboardLayoutWidget | null

/** The data needs of a level's built-in layout after `edit` drops (null) or changes its widgets. */
function editedBuiltInNeeds(level: TenantLevel, edit: WidgetEdit) {
  const rows = DEFAULT_LAYOUTS[level]
    .map((row) => ({ ...row, widgets: row.widgets.flatMap((widget) => edit(widget) ?? []) }))
    .filter((row) => row.widgets.length > 0)
  return collectDataNeeds({ levelKey: level, rows, source: 'tenant' })
}

const hiding =
  (...hidden: DashboardWidgetType[]): WidgetEdit =>
  (widget) =>
    hidden.includes(widget.type) ? null : widget

const showingKpis =
  (kpis: DashboardKpi[]): WidgetEdit =>
  (widget) =>
    widget.type === 'KPI_SUMMARY' ? { type: 'KPI_SUMMARY', options: { kpis } } : widget

const without = (queries: string[], dropped: string[]) =>
  queries.filter((query) => !dropped.includes(query))

const KPI_SCHEME_COUNT_QUERIES = [
  'continuousSchemes',
  'criticalSchemes',
  'previousContinuousSchemes',
  'previousCriticalSchemes',
]

describe('useCentralDashboardQueries data-needs gating', () => {
  it.each(TENANT_LEVELS)('%s starts no query while its layout resolves', (level) => {
    expect(enabledQueries(level, NO_DATA_NEEDS)).toEqual([])
  })

  it("keeps the national page's queries, which no layout gates", () => {
    expect(enabledQueries('NATIONAL', NO_DATA_NEEDS)).toEqual(NATIONAL_QUERIES)
  })

  it.each<[TenantLevel, DashboardWidgetType[], string[]]>([
    [
      'LGD_1',
      ['KPI_SUMMARY'],
      [
        ...KPI_SCHEME_COUNT_QUERIES,
        'currentRegularityKpi',
        'previousRegularityKpi',
        'previousWaterSupplyKpi',
      ],
    ],
    ['LGD_3', ['MAP_PERFORMANCE'], ['tenantBoundaryGeoJson', 'waterQuantityRegionWise']],
    [
      'LGD_3',
      ['MAP_PERFORMANCE', 'SCHEME_PERFORMANCE_TABLE'],
      ['tenantBoundaries', 'tenantBoundaryGeoJson', 'waterQuantityRegionWise'],
    ],
    ['LGD_3', ['SCHEME_STATUS', 'SCHEME_PERFORMANCE_TABLE'], ['schemePerformance']],
    ['LGD_4', ['QUANTITY_PERFORMANCE'], ['quantityTrend']],
    [
      'LGD_4',
      ['READING_SUBMISSION_STATUS', 'READING_SUBMISSION_RATE'],
      ['readingSubmissionRate', 'submissionStatus'],
    ],
    ['DEPARTMENT_2', ['REGULARITY_PERFORMANCE'], ['regularityTrend']],
    [
      'DEPARTMENT_2',
      ['MAP_PERFORMANCE', 'REGULARITY_PERFORMANCE'],
      ['averageRegularity', 'regularityTrend', 'tenantBoundaryGeoJson', 'waterQuantityRegionWise'],
    ],
    [
      'LGD_5',
      ['KPI_SUMMARY'],
      [
        ...KPI_SCHEME_COUNT_QUERIES,
        'leafPreviousKpiPeriodic',
        'leafPreviousQuantityKpiPeriodic',
        'leafQuantityKpiPeriodic',
        'leafRegularityKpiPeriodic',
      ],
    ],
    ['LGD_5', ['READING_COMPLIANCE'], ['schemePerformance']],
    [
      'DEPARTMENT_5',
      ['REGULARITY_PERFORMANCE', 'QUANTITY_PERFORMANCE'],
      ['quantityTrend', 'regularityTrend'],
    ],
  ])('%s without %j turns off exactly %j', (level, hidden, turnedOff) => {
    expect(EXPECTED_QUERIES[level]).toEqual(expect.arrayContaining(turnedOff))

    expect(enabledQueries(level, editedBuiltInNeeds(level, hiding(...hidden)))).toEqual(
      without(EXPECTED_QUERIES[level], turnedOff)
    )
  })

  it.each<[TenantLevel, DashboardKpi[], string[]]>([
    ['LGD_2', ['QUANTITY_MLD', 'REGULARITY'], KPI_SCHEME_COUNT_QUERIES],
    ['DEPARTMENT_5', ['QUANTITY_LPCD'], KPI_SCHEME_COUNT_QUERIES],
    // The map and the quantity chart still read the average water supply.
    [
      'LGD_2',
      ['SCHEMES_SUPPLYING_WATER'],
      [
        'criticalSchemes',
        'currentRegularityKpi',
        'previousCriticalSchemes',
        'previousRegularityKpi',
        'previousWaterSupplyKpi',
      ],
    ],
  ])('%s with only the KPIs %j turns off exactly %j', (level, kpis, turnedOff) => {
    expect(EXPECTED_QUERIES[level]).toEqual(expect.arrayContaining(turnedOff))

    expect(enabledQueries(level, editedBuiltInNeeds(level, showingKpis(kpis)))).toEqual(
      without(EXPECTED_QUERIES[level], turnedOff)
    )
  })

  const WITH_OUTAGE_CHARTS = normalizeDashboardLayout(withOutageChartsLayout, 18)

  // Dev's document (levels 1-5): each built-in layout plus its level's outage charts.
  it.each(TENANT_LEVELS.filter((level) => level !== 'DEPARTMENT_6'))(
    '%s starts the outage queries with the outage-charts layout',
    (level) => {
      const layout = resolveLevelLayout(level, WITH_OUTAGE_CHARTS, {
        showNationalSupplyOutageCharts: false,
      })
      const outageQueries = LEVEL_PARAMS[level].isHierarchyLeafSelected
        ? ['outageReasons']
        : ['outageReasons', 'outageTrend']

      expect(layout.source).toBe('tenant')
      expect(enabledQueries(level, collectDataNeeds(layout))).toEqual(
        [...EXPECTED_QUERIES[level], ...outageQueries].sort()
      )
    }
  )
})
