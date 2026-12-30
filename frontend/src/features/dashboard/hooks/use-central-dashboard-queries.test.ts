import { createElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { StateUtOption } from '../types'
import type { DashboardDataNeed } from '../types/dashboard-layout'
import { useCentralDashboardQueries } from './use-central-dashboard-queries'

const mockRequest = jest.fn<(method: string) => Promise<unknown>>()

jest.mock('../services/api/dashboard-api', () => ({
  dashboardApi: new Proxy(
    {},
    { get: (_target, method) => (): Promise<unknown> => mockRequest(String(method)) }
  ),
}))

type QueryParams = Parameters<typeof useCentralDashboardQueries>[0]
type QueryResults = ReturnType<typeof useCentralDashboardQueries>

const ASSAM: StateUtOption = {
  value: 'assam',
  label: 'Assam',
  tenantId: 18,
  tenantCode: 'AS',
  status: 'ACTIVE',
}

/** The fields the hook itself reads, from any endpoint. */
const RESPONSE = {
  childRegions: [],
  phasedRollout: false,
  stateWiseBoundaries: [],
  stateWiseQuantityPerformance: [{ tenantId: ASSAM.tenantId }],
  stateWiseReadingSubmissionRate: [],
  stateWiseRegularity: [],
  totalCount: 40,
}

const NATIONAL_PARAMS: QueryParams = {
  activeTenantIds: new Set([18]),
  knownTenantIds: new Set([18]),
  analyticsDateRange: { startDate: '2026-03-01', endDate: '2026-03-07' },
  analyticsParentId: 0,
  dataNeeds: new Set(),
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
  performanceTrendDateRange: { startDate: '2026-02-06', endDate: '2026-03-07' },
  schemePerformancePage: 1,
  schemeSortBy: 'reportingRate',
  schemeSortDir: 'desc',
  selectedOutageApiScale: 'quarter',
  selectedQuantityApiScale: 'week',
  selectedRegularityApiScale: 'month',
  selectedScheme: '',
  selectedTenant: undefined,
  shouldFetchTenantBoundaryGeoJson: false,
  submissionStatusParentId: 0,
}

const DISTRICT_PARAMS: QueryParams = {
  ...NATIONAL_PARAMS,
  analyticsParentId: 101,
  dataNeeds: new Set<DashboardDataNeed>([
    'averageRegularity',
    'averageWaterSupply',
    'outageReasons',
    'outageTrend',
    'quantityTrend',
    'readingSubmissionRate',
    'regularityTrend',
    'schemePerformance',
    'submissionStatus',
    'waterQuantityRegionWise',
  ]),
  hasCentralLandingFilters: true,
  hasValidAnalyticsParentId: true,
  hasValidSubmissionStatusParentId: true,
  isHierarchySecondLevelSelected: true,
  isHierarchyStateSelected: true,
  selectedTenant: ASSAM,
  submissionStatusParentId: 101,
}

const SHARED_FLAGS = [
  'isOutageDistributionWidgetLoading',
  'isOutageReasonsWidgetLoading',
  'isOverallPerformanceLoading',
  'isQuantityPerformanceLoading',
  'isReadingSubmissionRateWidgetLoading',
  'isRegularityPerformanceLoading',
] as const satisfies readonly (keyof QueryResults)[]

const NATIONAL_FLAGS = [
  ...SHARED_FLAGS,
  'isNationalDashboardBoundariesPending',
  'isNationalSchemeQuantityPeriodicLoading',
  'isNationalSchemeRegularityPeriodicLoading',
] as const satisfies readonly (keyof QueryResults)[]

const DISTRICT_FLAGS = [
  ...SHARED_FLAGS,
  'isSchemePerformancePending',
  'isSchemeRegularityPeriodicLoading',
  'isSubmissionStatusPending',
  'isWaterQuantityPeriodicLoading',
] as const satisfies readonly (keyof QueryResults)[]

const neverResolves = () => new Promise<never>(() => undefined)

function renderQueries(initialProps: QueryParams) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children)
  const view = renderHook((params: QueryParams) => useCentralDashboardQueries(params), {
    initialProps,
    wrapper,
  })
  return { ...view, queryClient }
}

describe('useCentralDashboardQueries loading flags', () => {
  beforeEach(() => {
    mockRequest.mockReset().mockResolvedValue(RESPONSE)
  })

  it.each([
    { level: 'national', params: NATIONAL_PARAMS, flags: NATIONAL_FLAGS },
    { level: 'district', params: DISTRICT_PARAMS, flags: DISTRICT_FLAGS },
  ])(
    'are set for the first $level load but not for a background refetch',
    async ({ params, flags }) => {
      const { result, queryClient } = renderQueries(params)
      const raisedFlags = () => flags.filter((flag) => result.current[flag])
      expect(raisedFlags()).toEqual(flags)

      await waitFor(() => expect(raisedFlags()).toEqual([]))
      await waitFor(() => expect(queryClient.isFetching()).toBe(0))

      mockRequest.mockImplementation(neverResolves)
      act(() => void queryClient.invalidateQueries())

      const activeQueries = queryClient.getQueryCache().findAll({ type: 'active' })
      await waitFor(() => expect(queryClient.isFetching()).toBe(activeQueries.length))
      expect(raisedFlags()).toEqual([])
    }
  )

  it("keeps the national quantity chart waiting for the tenants' first config", async () => {
    mockRequest.mockImplementation((method) =>
      method === 'getTenantPublicConfig' ? neverResolves() : Promise.resolve(RESPONSE)
    )
    const { result } = renderQueries(NATIONAL_PARAMS)

    await waitFor(() => expect(result.current.isRegularityPerformanceLoading).toBe(false))
    expect(result.current.isQuantityPerformanceLoading).toBe(true)
  })

  it.each([
    { change: 'page', next: { schemePerformancePage: 2 } },
    { change: 'sort', next: { schemeSortDir: 'asc' as const } },
    {
      change: 'date range',
      next: { analyticsDateRange: { startDate: '2026-04-01', endDate: '2026-04-07' } },
    },
  ])(
    'loads the schemes of a new $change instead of drawing the previous rows',
    async ({ next }) => {
      const { result, rerender } = renderQueries(DISTRICT_PARAMS)
      await waitFor(() => expect(result.current.isSchemePerformancePending).toBe(false))

      mockRequest.mockImplementation(neverResolves)
      rerender({ ...DISTRICT_PARAMS, ...next })

      expect(result.current.schemePerformanceData).toEqual(RESPONSE)
      expect(result.current.isSchemePerformancePending).toBe(true)
    }
  )

  it('loads again when a failed scheme list is retried', async () => {
    mockRequest.mockRejectedValue(new Error('down'))
    const { result } = renderQueries(DISTRICT_PARAMS)
    await waitFor(() => expect(result.current.isSchemePerformanceError).toBe(true))

    mockRequest.mockImplementation(neverResolves)
    act(() => void result.current.refetchSchemePerformance())

    await waitFor(() => expect(result.current.isSchemePerformancePending).toBe(true))
    expect(result.current.isSchemePerformanceError).toBe(false)
  })
})
