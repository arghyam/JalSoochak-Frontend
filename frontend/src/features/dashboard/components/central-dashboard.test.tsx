import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { ComponentProps } from 'react'
import type { DashboardData } from '../types'
import type { DashboardLayoutDocument } from '../types/dashboard-layout'
import type { DashboardLayoutRenderer } from './layout/dashboard-layout-renderer'
import { CentralDashboard } from './central-dashboard'
import { useDashboardData } from '../hooks/use-dashboard-data'
import { useLocationSearchQuery } from '../services/query/use-location-search-query'
import { useLocationChildrenQuery } from '../services/query/use-location-children-query'
import { useDistrictSchemeBlockLookupQuery } from '../services/query/use-district-scheme-block-lookup-query'
import { useLocationHierarchyQuery } from '../services/query/use-location-hierarchy-query'
import { useAverageWaterSupplyPerRegionQuery } from '../services/query/use-average-water-supply-per-region-query'
import { useAverageSchemeRegularityQuery } from '../services/query/use-average-scheme-regularity-query'
import { useContinuousSchemesQuery } from '../services/query/use-continuous-schemes-query'
import { useCriticalSchemesQuery } from '../services/query/use-critical-schemes-query'
import { useNationalDashboardQuery } from '../services/query/use-national-dashboard-query'
import { useNationalDashboardBoundariesQuery } from '../services/query/use-national-dashboard-boundaries-query'
import { useNationalSchemeRegularityPeriodicQuery } from '../services/query/use-national-scheme-regularity-periodic-query'
import { useOutageReasonsPeriodicQuery } from '../services/query/use-outage-reasons-periodic-query'
import { useOutageReasonsQuery } from '../services/query/use-outage-reasons-query'
import { useReadingComplianceQuery } from '../services/query/use-reading-compliance-query'
import { useReadingSubmissionRateQuery } from '../services/query/use-reading-submission-rate-query'
import { useSchemeRegularityPeriodicQuery } from '../services/query/use-scheme-regularity-periodic-query'
import {
  useSchemePerformanceQuery,
  useSchemePerformanceDownloadMutation,
} from '../services/query/use-scheme-performance-query'
import { useSubmissionStatusQuery } from '../services/query/use-submission-status-query'
import { useTenantPublicConfigQuery } from '../services/query/use-tenant-public-config-query'
import { useWaterQuantityPeriodicQuery } from '../services/query/use-water-quantity-periodic-query'
import { useWaterQuantityRegionWiseQuery } from '../services/query/use-water-quantity-region-wise-query'
import { useTenantBoundariesQuery } from '../services/query/use-tenant-boundaries-query'
import { useTenantBoundaryGeoJsonQuery } from '../services/query/use-tenant-boundary-geojson-query'
import { normalizeDashboardLayout } from '../services/api/normalizers/dashboard-layout-normalizer'
import { DEFAULT_LAYOUTS } from '../utils/dashboard-layout/default-layouts'
import withOutageChartsLayout from '../utils/dashboard-layout/__fixtures__/with-outage-charts-layout.json'
import { getPreviousPeriodRange } from '../utils/formulas'
import { getCurrentIsoDate } from '../utils/central-dashboard-helpers'
import { stateSlugToCode } from '@/shared/constants/states'

const mockNavigate = jest.fn()
const mockUseParams = jest.fn(() => ({}))
const mockUseSearchParams = jest.fn(() => [new URLSearchParams(), jest.fn()])
const mockUseLocation = jest.fn(() => ({ pathname: '/', search: '', hash: '', state: null }))
const mockDashboardFilters = jest.fn((_props: unknown) => <div data-testid="dashboard-filters" />)
type DashboardLayoutRendererProps = ComponentProps<typeof DashboardLayoutRenderer>
const mockDashboardLayoutRenderer = jest.fn((_props: DashboardLayoutRendererProps) => undefined)
const mockIndiaMapChart = jest.fn((_props: unknown) => <div data-testid="india-map-chart" />)
const mockOverallPerformanceTable = jest.fn((_props: unknown) => (
  <div data-testid="overall-performance-table" />
))
const mockKPICard = jest.fn((_props: unknown) => <div data-testid="kpi-card" />)

const getLatestDashboardFilterProps = <T extends object>() => {
  const calls = mockDashboardFilters.mock.calls as unknown[][]
  return calls[calls.length - 1]?.[0] as T
}

const getLatestLayoutProps = (): DashboardLayoutRendererProps => {
  const props = mockDashboardLayoutRenderer.mock.calls.at(-1)?.[0]
  if (!props) throw new Error('The dashboard layout was not drawn')
  return props
}

const getLatestWidgetData = () => getLatestLayoutProps().data

const getLatestIndiaMapChartProps = <T extends object>() => {
  const calls = mockIndiaMapChart.mock.calls as unknown[][]
  return calls[calls.length - 1]?.[0] as T
}

jest.mock('react-router-dom', () => ({
  ...jest.requireActual<typeof import('react-router-dom')>('react-router-dom'),
  useNavigate: () => mockNavigate,
  useParams: () => mockUseParams(),
  useSearchParams: () => mockUseSearchParams(),
  useLocation: () => mockUseLocation(),
}))

jest.mock('../hooks/use-dashboard-data', () => ({
  useDashboardData: jest.fn(),
}))

jest.mock('../services/query/use-location-search-query', () => ({
  useLocationSearchQuery: jest.fn(),
}))

jest.mock('../services/query/use-location-children-query', () => ({
  useLocationChildrenQuery: jest.fn(),
}))

// Phased rollout off by default: every region is onboarded, so the dashboard behaves as before.
const ROLLOUT_OFF_ONBOARDED_REGIONS = {
  data: {
    tenantId: 0,
    parentLgdId: null,
    parentDepartmentId: null,
    phasedRollout: false,
    onboardedChildIds: null,
  },
}
const mockUseOnboardedRegionsQuery = jest.fn()

jest.mock('../services/query/use-onboarded-regions-query', () => ({
  useOnboardedRegionsQuery: (...args: unknown[]) => mockUseOnboardedRegionsQuery(...args),
}))

jest.mock('../services/query/use-district-scheme-block-lookup-query', () => ({
  useDistrictSchemeBlockLookupQuery: jest.fn(),
}))

jest.mock('../services/query/use-location-hierarchy-query', () => ({
  useLocationHierarchyQuery: jest.fn(),
}))

jest.mock('../services/query/use-average-water-supply-per-region-query', () => ({
  useAverageWaterSupplyPerRegionQuery: jest.fn(),
}))

jest.mock('../services/query/use-average-scheme-regularity-query', () => ({
  useAverageSchemeRegularityQuery: jest.fn(),
}))

jest.mock('../services/query/use-continuous-schemes-query', () => ({
  useContinuousSchemesQuery: jest.fn(),
}))

jest.mock('../services/query/use-critical-schemes-query', () => ({
  useCriticalSchemesQuery: jest.fn(),
}))

jest.mock('../services/query/use-national-dashboard-query', () => ({
  useNationalDashboardQuery: jest.fn(),
}))

jest.mock('../services/query/use-national-dashboard-boundaries-query', () => ({
  useNationalDashboardBoundariesQuery: jest.fn(),
}))

jest.mock('../services/query/use-national-scheme-regularity-periodic-query', () => ({
  useNationalSchemeRegularityPeriodicQuery: jest.fn(),
}))

jest.mock('../services/query/use-outage-reasons-periodic-query', () => ({
  useOutageReasonsPeriodicQuery: jest.fn(),
}))

jest.mock('../services/query/use-outage-reasons-query', () => ({
  useOutageReasonsQuery: jest.fn(),
}))

jest.mock('../services/query/use-reading-compliance-query', () => ({
  useReadingComplianceQuery: jest.fn(),
}))

jest.mock('../services/query/use-reading-submission-rate-query', () => ({
  useReadingSubmissionRateQuery: jest.fn(),
}))

jest.mock('../services/query/use-scheme-regularity-periodic-query', () => ({
  useSchemeRegularityPeriodicQuery: jest.fn(),
}))

jest.mock('../services/query/use-scheme-performance-query', () => ({
  useSchemePerformanceQuery: jest.fn(),
  useSchemePerformanceDownloadMutation: jest.fn(),
}))

jest.mock('../services/query/use-submission-status-query', () => ({
  useSubmissionStatusQuery: jest.fn(),
}))

jest.mock('../services/query/use-tenant-public-config-query', () => ({
  useTenantPublicConfigQuery: jest.fn(),
}))

jest.mock('../hooks/use-central-dashboard-tenant-config', () => ({
  useCentralDashboardTenantConfig: jest.fn(
    (params: {
      singleTenantOverride?: {
        value: string
        label: string
        tenantId?: number
        tenantCode?: string
      }
      locationSearchStates: Array<{
        value: string
        label: string
        tenantId?: number
        tenantCode?: string
      }>
      selectedState: string
      isDepartmentTabActive: boolean
      effectiveSelectedDepartmentState: string
      isVillageSelected: boolean
      isGramPanchayatSelected: boolean
      isBlockSelected: boolean
      isDistrictSelected: boolean
      isDepartmentDivisionSelected: boolean
      isDepartmentCircleSelected: boolean
      isDepartmentZoneSelected: boolean
    }) => {
      const { useTenantPublicConfigQuery } = jest.requireMock<{
        useTenantPublicConfigQuery: jest.Mock
      }>('../services/query/use-tenant-public-config-query')
      const selectedTenant =
        params.singleTenantOverride ??
        params.locationSearchStates.find((option) => option.value === params.selectedState) ??
        (params.isDepartmentTabActive ? params.locationSearchStates[0] : undefined)
      const tenantPublicConfigResult = useTenantPublicConfigQuery({
        tenantId: selectedTenant?.tenantId,
        enabled: Boolean(selectedTenant?.tenantId),
      }) as {
        data?: {
          averageMembersPerHousehold?: number
          waterNorm?: number
          dateFormatScreen?: { dateFormat?: string | null }
          dateFormatTable?: { dateFormat?: string | null }
          displayDepartmentMaps?: boolean
          displayDepartmentMapLevels?: boolean[]
          displayMapLgdLevels?: boolean[]
          dashboardLayout?: DashboardLayoutDocument | null
        } | null
        isPending?: boolean
      }
      const { data: tenantPublicConfig, isPending = false } = tenantPublicConfigResult
      const hasResolvedTenantPublicConfig = !selectedTenant?.tenantId || !isPending
      const shouldShowDepartmentMaps = tenantPublicConfig?.displayDepartmentMaps !== false
      const lgdMapLevelVisibility = tenantPublicConfig?.displayMapLgdLevels ?? [
        true,
        true,
        true,
        true,
        true,
        true,
      ]
      const departmentMapLevelVisibility = tenantPublicConfig?.displayDepartmentMapLevels ?? [
        true,
        true,
        true,
        true,
        true,
        true,
      ]
      const currentLgdMapLevel = params.isVillageSelected
        ? 5
        : params.isGramPanchayatSelected
          ? 4
          : params.isBlockSelected
            ? 3
            : params.isDistrictSelected
              ? 2
              : 1
      const currentDepartmentMapLevel = params.isDepartmentDivisionSelected
        ? 4
        : params.isDepartmentCircleSelected
          ? 3
          : params.isDepartmentZoneSelected
            ? 2
            : 1
      const shouldShowMapAlongsidePerformance =
        shouldShowDepartmentMaps &&
        (params.isDepartmentTabActive
          ? departmentMapLevelVisibility[currentDepartmentMapLevel - 1] !== false
          : lgdMapLevelVisibility[currentLgdMapLevel - 1] !== false)

      return {
        averagePersonsPerHousehold: tenantPublicConfig?.averageMembersPerHousehold || 5,
        criticalSchemeStatusAfterDays: 5,
        defaultAverageMembersPerHousehold: 5,
        defaultWaterNormLitersPerPersonPerDay: 55,
        hasResolvedTenantPublicConfig,
        litersPerPersonPerDay: tenantPublicConfig?.waterNorm || 55,
        screenDateFormat: tenantPublicConfig?.dateFormatScreen?.dateFormat ?? 'DD/MM/YYYY',
        selectedTenant,
        shouldFetchTenantBoundaryGeoJson:
          hasResolvedTenantPublicConfig &&
          shouldShowDepartmentMaps &&
          shouldShowMapAlongsidePerformance,
        shouldShowMapAlongsidePerformance,
        tableDateFormat: tenantPublicConfig?.dateFormatTable?.dateFormat ?? 'DD/MM/YYYY',
        tenantPublicConfig,
      }
    }
  ),
}))

jest.mock('../services/query/use-water-quantity-periodic-query', () => ({
  useWaterQuantityPeriodicQuery: jest.fn(),
}))

jest.mock('../services/query/use-water-quantity-region-wise-query', () => ({
  useWaterQuantityRegionWiseQuery: jest.fn(),
}))

jest.mock('../services/query/use-tenant-boundaries-query', () => ({
  useTenantBoundariesQuery: jest.fn(),
}))

jest.mock('../services/query/use-tenant-boundary-geojson-query', () => ({
  useTenantBoundaryGeoJsonQuery: jest.fn(),
}))

jest.mock('./filters/dashboard-filters', () => ({
  DashboardFilters: (props: unknown) => mockDashboardFilters(props),
}))

jest.mock('./kpi-card', () => ({
  KPICard: (props: unknown) => mockKPICard(props),
}))

jest.mock('./charts', () => ({
  IndiaMapChart: (props: unknown) => mockIndiaMapChart(props),
}))

// Pass-through spy: the layout draws for real; its props give the widget data.
jest.mock('./layout/dashboard-layout-renderer', () => {
  const actual = jest.requireActual<typeof import('./layout/dashboard-layout-renderer')>(
    './layout/dashboard-layout-renderer'
  )
  return {
    DashboardLayoutRenderer: (props: DashboardLayoutRendererProps) => {
      mockDashboardLayoutRenderer(props)
      return <actual.DashboardLayoutRenderer {...props} />
    },
  }
})

// The KPI tiles and the map draw for real; every other widget is a stub named after its type.
jest.mock('./widgets/widget-registry', () => {
  const actual = jest.requireActual<typeof import('./widgets/widget-registry')>(
    './widgets/widget-registry'
  )
  const stubs = Object.fromEntries(
    Object.keys(actual.WIDGET_REGISTRY).map((type) => [
      type,
      () => <div data-testid={`widget-${type}`} />,
    ])
  )
  return {
    WIDGET_REGISTRY: {
      ...stubs,
      KPI_SUMMARY: actual.WIDGET_REGISTRY.KPI_SUMMARY,
      MAP_PERFORMANCE: actual.WIDGET_REGISTRY.MAP_PERFORMANCE,
    },
  }
})

jest.mock('./tables', () => ({
  OverallPerformanceTable: (props: unknown) => mockOverallPerformanceTable(props),
}))

const mockDashboardData: DashboardData = {
  level: 'central',
  kpis: {
    totalSchemes: 100,
    totalRuralHouseholds: 1000,
    functionalTapConnections: 800,
  },
  mapData: [
    {
      id: 'st-1',
      name: 'Alpha',
      coverage: 65,
      regularity: 72,
      continuity: 0,
      quantity: 54,
      compositeScore: 64,
      status: 'needs-attention',
    },
  ],
  demandSupply: [{ period: 'Jan', demand: 100, supply: 90 }],
  readingSubmissionStatus: [{ label: 'On time', value: 80 }],
  readingCompliance: [
    {
      id: 'pe-1',
      name: 'Operator 1',
      village: 'Village 1',
      lastSubmission: '2026-02-20',
      readingAt: '2026-02-20',
      readingValue: '123',
    },
  ],
  pumpOperators: [{ label: 'Active', value: 12 }],
  waterSupplyOutages: [
    {
      label: 'District 1',
      electricityFailure: 1,
      pipelineLeak: 1,
      pumpFailure: 1,
      valveIssue: 1,
      sourceDrying: 1,
    },
  ],
  topPerformers: [],
  worstPerformers: [],
  regularityData: [],
  continuityData: [],
}

describe('CentralDashboard', () => {
  beforeEach(() => {
    window.localStorage.clear()
    mockNavigate.mockReset()
    mockUseParams.mockReset()
    mockUseSearchParams.mockReset()
    mockUseLocation.mockReset()
    mockDashboardFilters.mockClear()
    mockDashboardLayoutRenderer.mockClear()
    mockIndiaMapChart.mockClear()
    mockOverallPerformanceTable.mockClear()
    mockKPICard.mockClear()
    mockUseOnboardedRegionsQuery.mockReset()
    mockUseOnboardedRegionsQuery.mockReturnValue(ROLLOUT_OFF_ONBOARDED_REGIONS)
    ;(useDashboardData as jest.Mock).mockReset()
    ;(useLocationSearchQuery as jest.Mock).mockReset()
    ;(useLocationChildrenQuery as jest.Mock).mockReset()
    ;(useDistrictSchemeBlockLookupQuery as jest.Mock).mockReset()
    ;(useLocationHierarchyQuery as jest.Mock).mockReset()
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReset()
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReset()
    ;(useContinuousSchemesQuery as jest.Mock).mockReset()
    ;(useCriticalSchemesQuery as jest.Mock).mockReset()
    ;(useNationalDashboardQuery as jest.Mock).mockReset()
    ;(useNationalDashboardBoundariesQuery as jest.Mock).mockReset()
    ;(useNationalSchemeRegularityPeriodicQuery as jest.Mock).mockReset()
    ;(useOutageReasonsPeriodicQuery as jest.Mock).mockReset()
    ;(useOutageReasonsQuery as jest.Mock).mockReset()
    ;(useReadingComplianceQuery as jest.Mock).mockReset()
    ;(useReadingSubmissionRateQuery as jest.Mock).mockReset()
    ;(useSchemeRegularityPeriodicQuery as jest.Mock).mockReset()
    ;(useSchemePerformanceQuery as jest.Mock).mockReset()
    ;(useSchemePerformanceDownloadMutation as jest.Mock).mockReset()
    ;(useSubmissionStatusQuery as jest.Mock).mockReset()
    ;(useTenantPublicConfigQuery as jest.Mock).mockReset()
    ;(useWaterQuantityPeriodicQuery as jest.Mock).mockReset()
    ;(useWaterQuantityRegionWiseQuery as jest.Mock).mockReset()
    ;(useTenantBoundariesQuery as jest.Mock).mockReset()
    ;(useTenantBoundaryGeoJsonQuery as jest.Mock).mockReset()
    schemeQuantityPeriodicData = undefined
    mockUseParams.mockReturnValue({})
    mockUseSearchParams.mockReturnValue([new URLSearchParams(), jest.fn()])
    mockUseLocation.mockReturnValue({ pathname: '/', search: '', hash: '', state: null })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useDistrictSchemeBlockLookupQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useLocationHierarchyQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useContinuousSchemesQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useCriticalSchemesQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useNationalDashboardQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useNationalDashboardBoundariesQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
    })
    ;(useNationalSchemeRegularityPeriodicQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isFetching: false,
    })
    ;(useOutageReasonsPeriodicQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useOutageReasonsQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useReadingComplianceQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useReadingSubmissionRateQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useSchemeRegularityPeriodicQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isFetching: false,
    })
    ;(useSchemePerformanceQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useSchemePerformanceDownloadMutation as jest.Mock).mockReturnValue({
      mutate: jest.fn(),
      isPending: false,
    })
    ;(useSubmissionStatusQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useWaterQuantityPeriodicQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isFetching: false,
    })
    ;(useWaterQuantityRegionWiseQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useTenantBoundariesQuery as jest.Mock).mockReturnValue({ data: undefined })
    ;(useTenantBoundaryGeoJsonQuery as jest.Mock).mockReturnValue({ data: undefined })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('renders Overall Performance table panel for central view', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })

    renderWithProviders(<CentralDashboard />)

    expect(screen.getByText('Performance Summary')).toBeTruthy()
    expect(screen.getByTestId('overall-performance-table')).toBeTruthy()
    expect(screen.queryByText('Core Metrics')).toBeNull()
  })

  it('requests national dashboard analytics on the unfiltered central landing view', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })

    renderWithProviders(<CentralDashboard />)

    expect(useNationalDashboardQuery).toHaveBeenCalledWith({
      params: {
        startDate: expect.any(String),
        endDate: expect.any(String),
      },
      enabled: true,
    })
    expect(useNationalSchemeRegularityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        startDate: expect.any(String),
        endDate: expect.any(String),
        scale: expect.any(String),
      },
      enabled: true,
    })
  })

  it('defaults national analytics to yesterday before the 7 PM data rollover', () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-05-19T09:00:00'))
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })

    renderWithProviders(<CentralDashboard />)

    expect(useNationalDashboardQuery).toHaveBeenCalledWith({
      params: {
        startDate: '2026-05-18',
        endDate: '2026-05-18',
      },
      enabled: true,
    })

    jest.useRealTimers()
  })

  it('defaults national analytics to today after the 7 PM data rollover', () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-05-19T19:00:00'))
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })

    renderWithProviders(<CentralDashboard />)

    expect(useNationalDashboardQuery).toHaveBeenCalledWith({
      params: {
        startDate: '2026-05-19',
        endDate: '2026-05-19',
      },
      enabled: true,
    })

    jest.useRealTimers()
  })

  it('hides count KPI cards on the unfiltered central landing view', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    renderWithProviders(<CentralDashboard />)

    const kpiProps = mockKPICard.mock.calls.slice(-3).map(
      (call) =>
        call[0] as {
          title: string
          value: string
          icon?: unknown
          trend?: { direction: 'up' | 'down' | 'neutral'; text: string }
        }
    )

    expect(kpiProps).toHaveLength(3)
    expect(kpiProps[0]?.title).toBe('Quantity in MLD')
    expect(kpiProps[1]?.title).toBe('Quantity in LPCD')
    expect(kpiProps[2]?.title).toBe('Regularity')
    expect(kpiProps[0]?.icon).toBeTruthy()
    expect(kpiProps[1]?.icon).toBeTruthy()
    expect(kpiProps[2]?.icon).toBeTruthy()
    expect(useCriticalSchemesQuery).toHaveBeenCalledWith({
      params: null,
      enabled: false,
    })
    expect(useContinuousSchemesQuery).toHaveBeenCalledWith({
      params: null,
      enabled: false,
    })
  })

  it('keeps duration format fixed to DD/MM/YYYY even when tenant config is present', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({
      data: {
        averageMembersPerHousehold: 13,
        dateFormatScreen: {
          dateFormat: 'MM-DD-YYYY',
          timeFormat: 'HH:mm',
          timezone: 'Asia/Calcutta',
        },
        dateFormatTable: {
          dateFormat: 'MM/DD/YYYY',
          timeFormat: 'HH:mm',
          timezone: 'Asia/Calcutta',
        },
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(useTenantPublicConfigQuery).toHaveBeenCalledWith({
      tenantId: 17,
      enabled: true,
    })
    expect(
      getLatestDashboardFilterProps<{ durationDateFormat?: string }>().durationDateFormat
    ).toBe('DD/MM/YYYY')
    expect(getLatestWidgetData().readingCompliance.tableDateFormat).toBe('MM/DD/YYYY')
  })

  it('computes previous national dashboard analytics from the active selected duration', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '2026-03-10',
          endDate: '2026-03-20',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )

    renderWithProviders(<CentralDashboard />)

    const previousRange = getPreviousPeriodRange('2026-03-10', '2026-03-20')

    expect((useNationalDashboardQuery as jest.Mock).mock.calls).toContainEqual([
      {
        params: {
          startDate: '2026-03-10',
          endDate: '2026-03-20',
        },
        enabled: true,
      },
    ])
    expect((useNationalDashboardQuery as jest.Mock).mock.calls).toContainEqual([
      {
        params: previousRange,
        enabled: true,
      },
    ])
  })

  it('clears the selected duration in filters when clear all filters is triggered', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '2026-03-10',
          endDate: '2026-03-20',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )

    renderWithProviders(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      selectedDuration: { startDate: string; endDate: string } | null
      onClear: () => void
    }>()
    expect(dashboardFilterProps.selectedDuration).toEqual({
      startDate: '2026-03-10',
      endDate: '2026-03-20',
    })

    act(() => {
      dashboardFilterProps.onClear()
    })

    const updatedDashboardFilterProps = getLatestDashboardFilterProps<{
      selectedDuration: { startDate: string; endDate: string } | null
    }>()
    expect(updatedDashboardFilterProps.selectedDuration).toBeNull()
    const storedFilters = JSON.parse(
      window.localStorage.getItem('central-dashboard-filters') ?? '{}'
    ) as { selectedDuration?: { startDate: string; endDate: string } | null }
    expect(storedFilters.selectedDuration ?? null).toBeNull()
  })

  it('normalizes picker-style duration values before requesting central analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, lgdCode: 110, title: 'Telangana' }],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      setSelectedDuration: (value: { startDate: string; endDate: string }) => void
    }>()

    act(() => {
      dashboardFilterProps.setSelectedDuration({
        startDate: '25/03/2026',
        endDate: '26/03/2026',
      })
    })

    expect(useAverageWaterSupplyPerRegionQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        parentLgdId: 10,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useAverageSchemeRegularityQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        parentLgdId: 10,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useReadingSubmissionRateQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        parentLgdId: 10,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useOutageReasonsQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        parentLgdId: 10,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: false,
    })
  })

  it('normalizes picker-style duration values before requesting state-level analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 1, lgdCode: 101, title: 'Assam' }],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      setSelectedDuration: (value: { startDate: string; endDate: string }) => void
    }>()

    act(() => {
      dashboardFilterProps.setSelectedDuration({
        startDate: '25/03/2026',
        endDate: '26/03/2026',
      })
    })

    expect(useAverageWaterSupplyPerRegionQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 18,
        parentLgdId: 1,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useReadingSubmissionRateQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 18,
        parentLgdId: 1,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useOutageReasonsQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 18,
        parentLgdId: 1,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: false,
    })
  })

  it('normalizes picker-style duration values before requesting district-level analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '25/03/2026',
          endDate: '26/03/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockReturnValue([new URLSearchParams('district=lakhimpur'), jest.fn()])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock)
      .mockReturnValueOnce({
        data: {
          data: [{ id: 1, lgdCode: 101, title: 'Assam' }],
        },
      })
      .mockReturnValueOnce({
        data: {
          data: [{ id: 2, lgdCode: 202, title: 'Lakhimpur' }],
        },
      })
      .mockReturnValue({ data: undefined })

    renderWithProviders(<CentralDashboard />)

    expect(useReadingSubmissionRateQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 18,
        parentLgdId: 202,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useOutageReasonsQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 18,
        parentLgdId: 202,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: false,
    })
  })

  it('normalizes picker-style duration values before requesting block-level analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '25/03/2026',
          endDate: '26/03/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams('district=lakhimpur&block=boginadi'),
      jest.fn(),
    ])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock)
      .mockReturnValueOnce({
        data: {
          data: [{ id: 1, lgdCode: 101, title: 'Assam' }],
        },
      })
      .mockReturnValueOnce({
        data: {
          data: [{ id: 2, lgdCode: 202, title: 'Lakhimpur' }],
        },
      })
      .mockReturnValueOnce({
        data: {
          data: [{ id: 3, lgdCode: 303, title: 'Boginadi' }],
        },
      })
      .mockReturnValue({ data: undefined })

    renderWithProviders(<CentralDashboard />)

    expect(useReadingSubmissionRateQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 18,
        parentLgdId: 303,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useOutageReasonsQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 18,
        parentLgdId: 303,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: false,
    })
    expect(useSchemePerformanceQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 18,
        parentLgdId: 303,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        pageNumber: 1,
        limit: 15,
        sortBy: 'reportingRate',
        sortDir: 'desc',
      },
      enabled: true,
    })
  })

  it('normalizes picker-style duration values before requesting gram panchayat-level analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '25/03/2026',
          endDate: '26/03/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams('district=lakhimpur&block=boginadi&gramPanchayat=bhimpara'),
      jest.fn(),
    ])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock)
      .mockReturnValueOnce({
        data: {
          data: [{ id: 1, lgdCode: 101, title: 'Assam' }],
        },
      })
      .mockReturnValueOnce({
        data: {
          data: [{ id: 2, lgdCode: 202, title: 'Lakhimpur' }],
        },
      })
      .mockReturnValueOnce({
        data: {
          data: [{ id: 3, lgdCode: 303, title: 'Boginadi' }],
        },
      })
      .mockReturnValueOnce({
        data: {
          data: [{ id: 4, lgdCode: 404, title: 'Bhimpara' }],
        },
      })
      .mockReturnValue({ data: undefined })

    renderWithProviders(<CentralDashboard />)

    expect(useReadingSubmissionRateQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 18,
        parentLgdId: 404,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useOutageReasonsQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 18,
        parentLgdId: 404,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: false,
    })
    expect(useSchemePerformanceQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 18,
        parentLgdId: 404,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        pageNumber: 1,
        limit: 15,
        sortBy: 'reportingRate',
        sortDir: 'desc',
      },
      enabled: true,
    })
  })

  it('normalizes picker-style duration values before requesting village-level analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '25/03/2026',
          endDate: '26/03/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams(
        'district=11:211:sangareddy&block=22:322:patancheru&gramPanchayat=33:433:ismailkhanpet&village=44:544:rudraram'
      ),
      jest.fn(),
    ])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(useWaterQuantityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 544,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        scale: 'day',
      },
      enabled: true,
    })
    expect(useSchemeRegularityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 544,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        scale: 'day',
      },
      enabled: true,
    })
    expect(useSchemePerformanceQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        parentLgdId: 544,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        pageNumber: 1,
        limit: 15,
        sortBy: 'reportingRate',
        sortDir: 'desc',
      },
      enabled: true,
    })
  })

  it('resets a stored selected duration saved on a previous day and falls back to the default analytics range', () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2025-02-21T09:00:00'))
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '2026-01-23',
          endDate: '2026-02-21',
        },
        durationSavedOn: '2020-01-01',
      })
    )

    renderWithProviders(<CentralDashboard />)

    expect(useNationalDashboardQuery).toHaveBeenCalledWith({
      params: {
        startDate: '2025-02-20',
        endDate: '2025-02-20',
      },
      enabled: true,
    })

    jest.useRealTimers()
  })

  it('resets a stale stored selected duration and falls back to the current-date default', () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-05-06T09:00:00'))
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '2026-04-07',
          endDate: '2026-05-06',
        },
        durationSavedOn: '2020-01-01',
      })
    )

    renderWithProviders(<CentralDashboard />)

    expect(useNationalDashboardQuery).toHaveBeenCalledWith({
      params: {
        startDate: '2026-05-05',
        endDate: '2026-05-05',
      },
      enabled: true,
    })

    jest.useRealTimers()
  })

  it('does not enable national dashboard analytics once a location filter is selected', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })

    renderWithProviders(<CentralDashboard />)

    expect(useNationalDashboardQuery).toHaveBeenCalledWith({
      params: null,
      enabled: false,
    })
    expect(useNationalSchemeRegularityPeriodicQuery).toHaveBeenCalledWith({
      params: null,
      enabled: false,
    })
  })

  it('ignores stale filters from the inactive tab when deciding the national landing view', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 0,
        selectedDepartmentState: '501:department-state',
      })
    )

    renderWithProviders(<CentralDashboard />)

    expect(useNationalDashboardQuery).toHaveBeenCalledWith({
      params: {
        startDate: expect.any(String),
        endDate: expect.any(String),
      },
      enabled: true,
    })
  })

  it('does not enable submission status analytics on the public central landing view', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })

    renderWithProviders(<CentralDashboard />)

    expect(useSubmissionStatusQuery).toHaveBeenCalledWith({
      params: null,
      enabled: false,
    })
  })

  it('does not enable LGD regularity analytics before the selected state resolves to a root location id', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({ data: undefined })

    renderWithProviders(<CentralDashboard />)

    expect(useAverageSchemeRegularityQuery).toHaveBeenCalledWith({
      params: null,
      enabled: false,
    })
  })

  it('does not fall back to state analytics when a district URL is unresolved after LGD back navigation', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockReturnValue([new URLSearchParams('district=lakhimpur'), jest.fn()])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock)
      .mockReturnValueOnce({
        data: {
          data: [{ id: 1, lgdCode: 101, title: 'Assam' }],
        },
      })
      .mockReturnValue({ data: undefined })

    renderWithProviders(<CentralDashboard />)

    expect(useReadingSubmissionRateQuery).toHaveBeenCalledWith({
      params: null,
      enabled: false,
    })
    expect(useOutageReasonsQuery).toHaveBeenCalledWith({
      params: null,
      enabled: false,
    })

    expect(getLatestLayoutProps().layout.levelKey).toBe('LGD_2')
  })

  it('falls back to the state LGD code when root locations already contain districts', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args?: unknown) => {
      const parentId = (args as { parentId?: number } | undefined)?.parentId

      if (typeof parentId === 'number') {
        return { data: undefined }
      }

      return {
        data: {
          data: [
            { id: 181, title: 'Bajali' },
            { id: 182, title: 'Baksa' },
          ],
        },
      }
    })

    renderWithProviders(<CentralDashboard />)

    expect(useAverageSchemeRegularityQuery).toHaveBeenCalledWith({
      params: expect.objectContaining({
        parentLgdId: 18,
        scope: 'child',
      }),
      enabled: true,
    })
    expect(useAverageWaterSupplyPerRegionQuery).toHaveBeenCalledWith({
      params: expect.objectContaining({
        tenantId: 18,
        parentLgdId: 18,
        scope: 'child',
      }),
      enabled: true,
    })
  })

  it('maps national dashboard analytics into central charts and overall performance table', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [
          {
            value: 'karnataka',
            label: 'Karnataka',
            tenantId: 1,
            tenantCode: 'KA',
            status: 'ACTIVE',
          },
        ],
      },
    })
    ;(useNationalDashboardQuery as jest.Mock).mockReturnValue({
      data: {
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        stateWiseQuantityPerformance: [
          {
            tenantId: 1,
            stateCode: 'KA',
            stateTitle: 'Karnataka',
            schemeCount: 2,
            supplyDaysInEfficientRange: 30,
            totalHouseholdCount: 1000,
            totalFhtcCount: 500,
            totalWaterSuppliedLiters: 90_000_000,
            avgWaterSupplyPerScheme: 0,
            totalSuppliedFhtcDays: 15_000,
          },
          {
            tenantId: 99,
            stateCode: 'ZZ',
            stateTitle: 'Inactive State',
            schemeCount: 2,
            supplyDaysInEfficientRange: 30,
            totalHouseholdCount: 1000,
            totalFhtcCount: 500,
            totalWaterSuppliedLiters: 90_000_000,
            avgWaterSupplyPerScheme: 0,
            totalSuppliedFhtcDays: 15_000,
          },
        ],
        stateWiseRegularity: [
          {
            tenantId: 1,
            stateCode: 'KA',
            stateTitle: 'Karnataka',
            schemeCount: 3,
            totalSupplyDays: 45,
            regularSchemeCount: 2,
            averageRegularity: 0,
          },
          {
            tenantId: 99,
            stateCode: 'ZZ',
            stateTitle: 'Inactive State',
            schemeCount: 3,
            totalSupplyDays: 45,
            regularSchemeCount: 2,
            averageRegularity: 0,
          },
        ],
        stateWiseReadingSubmissionRate: [
          {
            tenantId: 1,
            stateCode: 'KA',
            stateTitle: 'Karnataka',
            schemeCount: 4,
            totalSubmissionDays: 60,
            readingSubmissionRate: 0,
          },
          {
            tenantId: 99,
            stateCode: 'ZZ',
            stateTitle: 'Inactive State',
            schemeCount: 4,
            totalSubmissionDays: 60,
            readingSubmissionRate: 0,
          },
        ],
        overallOutageReasonDistribution: {
          electrical_failure: 7,
          pipeline_break: 5,
          pump_failure: 3,
          valve_issue: 2,
          source_drying: 1,
        },
      },
    })
    ;(useNationalDashboardBoundariesQuery as jest.Mock).mockReturnValue({
      data: {
        nationalBoundary: null,
        stateWiseBoundaries: [
          {
            tenantId: 1,
            lgdId: 29,
            tenantStatus: 1,
            stateCode: 'KA',
            stateTitle: 'Karnataka',
            boundary: { type: 'Polygon', coordinates: [] },
          },
          {
            tenantId: 99,
            lgdId: 999,
            tenantStatus: 0,
            stateCode: 'ZZ',
            stateTitle: 'Inactive State',
            boundary: { type: 'Polygon', coordinates: [] },
          },
        ],
      },
      isFetching: false,
    })
    ;(useNationalSchemeRegularityPeriodicQuery as jest.Mock).mockReturnValue({
      data: {
        schemeCount: 4,
        scale: 'week',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        periodCount: 2,
        metrics: [
          {
            periodStartDate: '2026-03-01',
            periodEndDate: '2026-03-07',
            totalSupplyDays: 10,
            totalWaterQuantity: 1500,
            totalAchievedFhtcCount: 10,
            totalSuppliedFhtcDays: 70,
            averageRegularity: 48,
          },
          {
            periodStartDate: '2026-03-08',
            periodEndDate: '2026-03-14',
            totalSupplyDays: 11,
            totalWaterQuantity: 1750,
            totalAchievedFhtcCount: 10,
            totalSuppliedFhtcDays: 70,
            averageRegularity: 52,
          },
        ],
      },
      isFetching: false,
    })

    renderWithProviders(<CentralDashboard />)

    const widgetData = getLatestWidgetData()
    const overallPerformanceProps = (mockOverallPerformanceTable.mock.calls as unknown[][]).slice(
      -1
    )[0]?.[0] as {
      data: Array<{ name: string; coverage: number; quantity: number; regularity: number }>
    }

    expect(widgetData.quantity.geography.data[0]).toEqual(
      expect.objectContaining({
        name: 'Karnataka',
        coverage: 55,
        quantity: 1200,
      })
    )
    expect(widgetData.regularity.geography.data[0]).toEqual(
      expect.objectContaining({
        name: 'Karnataka',
        regularity: 66.7,
      })
    )
    expect(widgetData.quantity.timeTrend.data).toEqual([
      { period: '01/03/2026\n07/03/2026', value: 4.3 },
      { period: '08/03/2026\n14/03/2026', value: 5 },
    ])
    expect(widgetData.quantity.timeTrendUnit).toBe('lpcd')
    expect(widgetData.regularity.timeTrend.data).toEqual([
      { period: '01/03/2026\n07/03/2026', value: 48 },
      { period: '08/03/2026\n14/03/2026', value: 52 },
    ])
    expect(widgetData.readingSubmissionRate.data[0]).toEqual(
      expect.objectContaining({
        name: 'Karnataka',
        regularity: 50,
      })
    )
    expect(widgetData.supplyOutage.reasons.data).toEqual([])
    expect(overallPerformanceProps.data[0]).toEqual(
      expect.objectContaining({
        name: 'Karnataka',
        coverage: 3,
        quantity: 1200,
        regularity: 66.7,
      })
    )
    expect(widgetData.quantity.geography.data.some((row) => row.name === 'Inactive State')).toBe(
      false
    )
    expect(widgetData.regularity.geography.data.some((row) => row.name === 'Inactive State')).toBe(
      false
    )
    expect(widgetData.readingSubmissionRate.data.some((row) => row.name === 'Inactive State')).toBe(
      false
    )
    expect(overallPerformanceProps.data.some((row) => row.name === 'Inactive State')).toBe(false)
    const mapProps = getLatestIndiaMapChartProps<{
      data: Array<{ name: string; coverage: number; boundaryGeoJson?: unknown }>
    }>()
    expect(mapProps.data).toEqual([
      expect.objectContaining({
        name: 'Karnataka',
        coverage: 0,
        quantity: 50,
        boundaryGeoJson: { type: 'Polygon', coordinates: [] },
      }),
    ])
  })

  it('does not filter national dashboard rows when location search states omit tenant ids', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 2,
        states: [
          { value: 'karnataka', label: 'Karnataka', tenantId: 1, tenantCode: 'KA' },
          { value: 'maharashtra', label: 'Maharashtra', tenantCode: 'MH' },
        ],
      },
    })
    ;(useNationalDashboardQuery as jest.Mock).mockReturnValue({
      data: {
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        stateWiseQuantityPerformance: [
          {
            tenantId: 1,
            stateCode: 'KA',
            stateTitle: 'Karnataka',
            schemeCount: 2,
            totalHouseholdCount: 1000,
            totalFhtcCount: 500,
            totalWaterSuppliedLiters: 90_000_000,
            avgWaterSupplyPerScheme: 0,
          },
          {
            tenantId: 2,
            stateCode: 'MH',
            stateTitle: 'Maharashtra',
            schemeCount: 2,
            totalHouseholdCount: 1000,
            totalFhtcCount: 500,
            totalWaterSuppliedLiters: 60_000_000,
            avgWaterSupplyPerScheme: 0,
          },
        ],
        stateWiseRegularity: [
          {
            tenantId: 1,
            stateCode: 'KA',
            stateTitle: 'Karnataka',
            schemeCount: 3,
            totalSupplyDays: 45,
            regularSchemeCount: 1,
            averageRegularity: 0.5,
          },
          {
            tenantId: 2,
            stateCode: 'MH',
            stateTitle: 'Maharashtra',
            schemeCount: 3,
            totalSupplyDays: 54,
            regularSchemeCount: 2,
            averageRegularity: 0.6,
          },
        ],
        stateWiseReadingSubmissionRate: [
          {
            tenantId: 1,
            stateCode: 'KA',
            stateTitle: 'Karnataka',
            schemeCount: 4,
            totalSubmissionDays: 60,
            readingSubmissionRate: 0.5,
          },
          {
            tenantId: 2,
            stateCode: 'MH',
            stateTitle: 'Maharashtra',
            schemeCount: 4,
            totalSubmissionDays: 72,
            readingSubmissionRate: 0.6,
          },
        ],
        overallOutageReasonDistribution: {},
      },
    })
    ;(useNationalSchemeRegularityPeriodicQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isFetching: false,
    })

    renderWithProviders(<CentralDashboard />)

    const widgetData = getLatestWidgetData()
    const overallPerformanceProps = (mockOverallPerformanceTable.mock.calls as unknown[][]).slice(
      -1
    )[0]?.[0] as {
      data: Array<{ name: string }>
    }

    expect(widgetData.quantity.geography.data.map((row) => row.name)).toEqual([
      'Karnataka',
      'Maharashtra',
    ])
    expect(widgetData.regularity.geography.data.map((row) => row.name)).toEqual([
      'Maharashtra',
      'Karnataka',
    ])
    expect(widgetData.readingSubmissionRate.data.map((row) => row.name)).toEqual([
      'Maharashtra',
      'Karnataka',
    ])
    expect(overallPerformanceProps.data.map((row) => row.name)).toEqual([
      'Karnataka',
      'Maharashtra',
    ])
  })

  it('passes quantity trend data from water quantity periodic metrics to the widgets', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args?: unknown) => {
      const parentId = (args as { parentId?: number } | undefined)?.parentId

      if (parentId === 10) {
        return {
          data: {
            data: [{ id: 101, title: 'Sangareddy' }],
          },
        }
      }

      return {
        data: {
          data: [{ id: 10, title: 'Telangana' }],
        },
      }
    })

    const selectedDuration = getPreviousPeriodRange('2026-03-22', '2026-03-31')
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration,
        durationSavedOn: getCurrentIsoDate(),
      })
    )
    ;(useWaterQuantityPeriodicQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 36,
        startDate: selectedDuration.startDate,
        endDate: selectedDuration.endDate,
        scale: 'day',
        metrics: [
          {
            periodStartDate: '2026-03-12',
            periodEndDate: '2026-03-12',
            totalWaterQuantity: 87,
            averageWaterQuantity: 87,
          },
          {
            periodStartDate: '2026-03-13',
            periodEndDate: '2026-03-13',
            totalWaterQuantity: 91,
            averageWaterQuantity: 91,
          },
        ],
      },
      isFetching: false,
      isAwaitingParams: false,
    })
    ;(useSchemeRegularityPeriodicQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 36,
        departmentId: 0,
        schemeCount: 100,
        startDate: selectedDuration.startDate,
        endDate: selectedDuration.endDate,
        scale: 'day',
        periodCount: 2,
        metrics: [
          {
            periodStartDate: '2026-03-12',
            periodEndDate: '2026-03-12',
            totalSupplyDays: 10,
            averageRegularity: 0.5,
          },
          {
            periodStartDate: '2026-03-13',
            periodEndDate: '2026-03-13',
            totalSupplyDays: 11,
            averageRegularity: 0.6,
          },
        ],
      },
      isFetching: false,
    })

    renderWithProviders(<CentralDashboard />)

    expect(useWaterQuantityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 10,
        startDate: selectedDuration.startDate,
        endDate: selectedDuration.endDate,
        scale: 'day',
      },
      enabled: true,
    })

    const { quantity } = getLatestWidgetData()

    expect(quantity.timeTrend.data).toEqual([
      { period: '12/03/2026', value: 87 },
      { period: '13/03/2026', value: 91 },
    ])
    expect(quantity.timeTrendUnit).toBe('litres')
    expect(quantity.timeTrend.isLoading).toBe(false)
  })

  it('keeps village periodic KPI queries on the selected day for a one-day duration', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams(
        'district=11:211:sangareddy&block=22:322:patancheru&gramPanchayat=33:433:ismailkhanpet&village=44:544:rudraram'
      ),
      jest.fn(),
    ])
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '03/02/2026',
          endDate: '03/02/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(useWaterQuantityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 544,
        startDate: '2026-02-03',
        endDate: '2026-02-03',
        scale: expect.any(String),
      },
      enabled: true,
    })
    expect(useSchemeRegularityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 544,
        startDate: '2026-02-03',
        endDate: '2026-02-03',
        scale: expect.any(String),
      },
      enabled: true,
    })
  })

  it('widens the village performance trend queries to a 30-day window on a one-day duration', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams(
        'district=11:211:sangareddy&block=22:322:patancheru&gramPanchayat=33:433:ismailkhanpet&village=44:544:rudraram'
      ),
      jest.fn(),
    ])
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '03/02/2026',
          endDate: '03/02/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(useWaterQuantityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 544,
        startDate: '2026-01-05',
        endDate: '2026-02-03',
        scale: expect.any(String),
      },
      enabled: true,
    })
    expect(useSchemeRegularityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 544,
        startDate: '2026-01-05',
        endDate: '2026-02-03',
        scale: expect.any(String),
      },
      enabled: true,
    })
  })

  it('widens the state-level performance trend queries to a 30-day window on a one-day duration', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, title: 'Telangana' }],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '03/02/2026',
          endDate: '03/02/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )

    renderWithProviders(<CentralDashboard />)

    expect(useWaterQuantityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 10,
        startDate: '2026-01-05',
        endDate: '2026-02-03',
        scale: expect.any(String),
      },
      enabled: true,
    })
    expect(useSchemeRegularityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 10,
        startDate: '2026-01-05',
        endDate: '2026-02-03',
        scale: expect.any(String),
      },
      enabled: true,
    })
    // Non-leaf levels take their KPIs from the region-wise endpoints, so no duration-scoped
    // periodic copy is requested.
    expect(useWaterQuantityPeriodicQuery).not.toHaveBeenCalledWith(
      expect.objectContaining({
        params: expect.objectContaining({ startDate: '2026-02-03', endDate: '2026-02-03' }),
      })
    )
  })

  it('leaves the performance trend queries on the selected range for a multi-day duration', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, title: 'Telangana' }],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '01/02/2026',
          endDate: '03/02/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )

    renderWithProviders(<CentralDashboard />)

    expect(useWaterQuantityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 10,
        startDate: '2026-02-01',
        endDate: '2026-02-03',
        scale: expect.any(String),
      },
      enabled: true,
    })
    expect(useSchemeRegularityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 10,
        startDate: '2026-02-01',
        endDate: '2026-02-03',
        scale: expect.any(String),
      },
      enabled: true,
    })
  })

  it('widens the national performance trend queries to a 30-day window on a one-day duration', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '03/02/2026',
          endDate: '03/02/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )

    renderWithProviders(<CentralDashboard />)

    // The national dashboard (KPIs, geography views) stays on the selected day.
    expect(useNationalDashboardQuery).toHaveBeenCalledWith({
      params: {
        startDate: '2026-02-03',
        endDate: '2026-02-03',
      },
      enabled: true,
    })
    expect(useNationalSchemeRegularityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        startDate: '2026-01-05',
        endDate: '2026-02-03',
        scale: expect.any(String),
      },
      enabled: true,
    })
  })

  it('marks the quantity time trend as loading while the water quantity periodic query loads', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args?: unknown) => {
      const parentId = (args as { parentId?: number } | undefined)?.parentId

      if (parentId === 10) {
        return {
          data: {
            data: [{ id: 101, title: 'Alpha' }],
          },
        }
      }

      return {
        data: {
          data: [{ id: 10, title: 'Telangana' }],
        },
      }
    })
    ;(useWaterQuantityPeriodicQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
      isFetching: true,
      isAwaitingParams: false,
    })
    ;(useSchemeRegularityPeriodicQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
      isFetching: true,
    })

    renderWithProviders(<CentralDashboard />)

    expect(getLatestWidgetData().quantity.timeTrend.isLoading).toBe(true)
  })

  it('does not fall back to dashboard demandSupply for filtered quantity and regularity charts', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, lgdCode: 110, title: 'Telangana' }],
      },
    })
    ;(useWaterQuantityPeriodicQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isFetching: false,
      isAwaitingParams: false,
    })
    ;(useSchemeRegularityPeriodicQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isFetching: false,
    })

    renderWithProviders(<CentralDashboard />)

    const widgetData = getLatestWidgetData()

    expect(widgetData.quantity.timeTrend.data).toEqual([])
    expect(widgetData.quantity.timeTrend.data).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ value: 0 })])
    )
    expect(widgetData.regularity.timeTrend.data).toEqual([])
  })

  it('derives village KPI cards from periodic village analytics', () => {
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedDuration: {
          startDate: '2026-03-25',
          endDate: '2026-03-26',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams(
        'district=25:25:lakhimpur&block=199:199:boginadi&gramPanchayat=2093:2093:bhimpara&village=19501:19501:no-2-ghagarmukh'
      ),
      jest.fn(),
    ])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 1, lgdCode: 1, title: 'Assam' }],
      },
    })
    ;(useWaterQuantityPeriodicQuery as jest.Mock).mockImplementation((options: unknown) => {
      const params = (options as { params?: { startDate?: string } } | undefined)?.params
      return {
        data:
          params?.startDate === '2026-03-23'
            ? {
                lgdId: 19501,
                departmentId: 0,
                scale: 'day',
                startDate: '2026-03-23',
                endDate: '2026-03-24',
                periodCount: 2,
                metrics: [
                  {
                    periodStartDate: '2026-03-23',
                    periodEndDate: '2026-03-23',
                    totalWaterQuantity: 30000,
                    averageWaterQuantity: 30000,
                    householdCount: 0,
                    achievedFhtcCount: 500,
                    plannedFhtcCount: 448,
                  },
                  {
                    periodStartDate: '2026-03-24',
                    periodEndDate: '2026-03-24',
                    totalWaterQuantity: 30000,
                    averageWaterQuantity: 30000,
                    householdCount: 0,
                    achievedFhtcCount: 500,
                    plannedFhtcCount: 448,
                  },
                ],
              }
            : {
                lgdId: 19501,
                departmentId: 0,
                scale: 'day',
                startDate: '2026-03-25',
                endDate: '2026-03-26',
                periodCount: 2,
                metrics: [
                  {
                    periodStartDate: '2026-03-25',
                    periodEndDate: '2026-03-25',
                    totalWaterQuantity: 41243,
                    averageWaterQuantity: 41243,
                    householdCount: 0,
                    achievedFhtcCount: 501,
                    plannedFhtcCount: 448,
                    totalSuppliedFhtcDays: 501,
                  },
                  {
                    periodStartDate: '2026-03-26',
                    periodEndDate: '2026-03-26',
                    totalWaterQuantity: 50100,
                    averageWaterQuantity: 50100,
                    householdCount: 0,
                    achievedFhtcCount: 500,
                    plannedFhtcCount: 448,
                    totalSuppliedFhtcDays: 500,
                  },
                ],
              },
        isFetching: false,
        isAwaitingParams: false,
      }
    })
    ;(useSchemeRegularityPeriodicQuery as jest.Mock).mockImplementation((options: unknown) => {
      const params = (options as { params?: { startDate?: string } } | undefined)?.params
      const data =
        params?.startDate === '2026-03-23'
          ? {
              lgdId: 19501,
              departmentId: 0,
              schemeCount: 1,
              scale: 'day',
              startDate: '2026-03-23',
              endDate: '2026-03-24',
              periodCount: 2,
              metrics: [
                {
                  periodStartDate: '2026-03-23',
                  periodEndDate: '2026-03-23',
                  totalSupplyDays: 0,
                  averageRegularity: 0,
                },
                {
                  periodStartDate: '2026-03-24',
                  periodEndDate: '2026-03-24',
                  totalSupplyDays: 0,
                  averageRegularity: 0,
                },
              ],
            }
          : {
              lgdId: 19501,
              departmentId: 0,
              schemeCount: 1,
              scale: 'day',
              startDate: '2026-03-25',
              endDate: '2026-03-26',
              periodCount: 2,
              metrics: [
                {
                  periodStartDate: '2026-03-25',
                  periodEndDate: '2026-03-25',
                  totalSupplyDays: 1,
                  totalWaterQuantity: 41243,
                  averageRegularity: 100,
                },
                {
                  periodStartDate: '2026-03-26',
                  periodEndDate: '2026-03-26',
                  totalSupplyDays: 0,
                  totalWaterQuantity: 50100,
                  averageRegularity: 0,
                },
              ],
            }
      if (params?.startDate === '2026-03-25') {
        schemeQuantityPeriodicData = data
      }
      return {
        data,
        isFetching: false,
      }
    })
    renderWithProviders(<CentralDashboard />)

    const kpiProps = mockKPICard.mock.calls.slice(-5).map(
      (call) =>
        call[0] as {
          title: string
          value: string
          icon?: unknown
          trend?: { direction: 'up' | 'down' | 'neutral'; text: string }
        }
    )

    expect(kpiProps[0]?.title).toBe('Schemes Supplying Water')
    expect(kpiProps[0]?.icon).toBeUndefined()
    // The scheme-count queries have no data here.
    expect(kpiProps[0]?.value).toBe('—')
    expect(kpiProps[0]?.trend).toBeUndefined()
    expect(kpiProps[1]?.title).toBe('Quantity in MLD')
    expect(kpiProps[1]?.icon).toBeUndefined()
    expect(kpiProps[1]?.value).toBe('0.05')
    expect(kpiProps[1]?.trend).toEqual(
      expect.objectContaining({ text: expect.stringContaining('vs previous 2 days') })
    )
    expect(kpiProps[2]?.title).toBe('Quantity in LPCD')
    expect(kpiProps[2]?.icon).toBeUndefined()
    expect(kpiProps[2]?.value).toBe('18.3')
    expect(kpiProps[3]?.title).toBe('Regularity')
    expect(kpiProps[3]?.icon).toBeUndefined()
    expect(kpiProps[3]?.value).toBe('50.0%')
    expect(kpiProps[4]?.title).toBe('Critical Schemes')
    expect(kpiProps[4]?.icon).toBeUndefined()
    expect(kpiProps[4]?.value).toBe('—')
    expect(kpiProps[4]?.trend).toBeUndefined()
  })

  it('uses national dashboard analytics for central landing KPI cards', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    ;(useNationalDashboardQuery as jest.Mock)
      .mockReturnValueOnce({
        data: {
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          daysInRange: 30,
          stateWiseQuantityPerformance: [
            {
              tenantId: 1,
              stateCode: 'KA',
              stateTitle: 'Karnataka',
              schemeCount: 2,
              totalHouseholdCount: 1000,
              totalAchievedFhtcCount: 500,
              totalPlannedFhtcCount: 550,
              totalWaterSuppliedLiters: 90_000_000,
              avgWaterSupplyPerScheme: 0,
              totalSuppliedFhtcDays: 15_000,
            },
            {
              tenantId: 2,
              stateCode: 'TN',
              stateTitle: 'Tamil Nadu',
              schemeCount: 2,
              totalHouseholdCount: 1000,
              totalFhtcCount: 500,
              totalWaterSuppliedLiters: 60_000_000,
              avgWaterSupplyPerScheme: 0,
              totalSuppliedFhtcDays: 15_000,
            },
          ],
          stateWiseRegularity: [
            {
              tenantId: 1,
              stateCode: 'KA',
              stateTitle: 'Karnataka',
              schemeCount: 2,
              totalSupplyDays: 42,
              averageRegularity: 0,
            },
            {
              tenantId: 2,
              stateCode: 'TN',
              stateTitle: 'Tamil Nadu',
              schemeCount: 2,
              totalSupplyDays: 42,
              averageRegularity: 0,
            },
          ],
          stateWiseReadingSubmissionRate: [],
          overallOutageReasonDistribution: {},
        },
      })
      .mockReturnValueOnce({
        data: {
          startDate: '2026-01-30',
          endDate: '2026-02-28',
          daysInRange: 30,
          stateWiseQuantityPerformance: [
            {
              tenantId: 1,
              stateCode: 'KA',
              stateTitle: 'Karnataka',
              schemeCount: 2,
              totalHouseholdCount: 1000,
              totalFhtcCount: 500,
              totalWaterSuppliedLiters: 120_000_000,
              avgWaterSupplyPerScheme: 0,
              totalSuppliedFhtcDays: 15_000,
            },
            {
              tenantId: 2,
              stateCode: 'TN',
              stateTitle: 'Tamil Nadu',
              schemeCount: 2,
              totalHouseholdCount: 1000,
              totalFhtcCount: 500,
              totalWaterSuppliedLiters: 60_000_000,
              avgWaterSupplyPerScheme: 0,
              totalSuppliedFhtcDays: 15_000,
            },
          ],
          stateWiseRegularity: [
            {
              tenantId: 1,
              stateCode: 'KA',
              stateTitle: 'Karnataka',
              schemeCount: 2,
              totalSupplyDays: 48,
              averageRegularity: 0,
            },
            {
              tenantId: 2,
              stateCode: 'TN',
              stateTitle: 'Tamil Nadu',
              schemeCount: 2,
              totalSupplyDays: 48,
              averageRegularity: 0,
            },
          ],
          stateWiseReadingSubmissionRate: [],
          overallOutageReasonDistribution: {},
        },
      })

    renderWithProviders(<CentralDashboard />)

    const kpiProps = mockKPICard.mock.calls.slice(0, 3).map(
      (call) =>
        call[0] as {
          title: string
          value: string
          trend?: { direction: 'up' | 'down' | 'neutral'; text: string }
        }
    )

    expect(kpiProps).toHaveLength(3)
    expect(kpiProps[0]?.title).toBe('Quantity in MLD')
    expect(kpiProps[0]?.value).toBe('5')
    expect(kpiProps[0]?.trend).toEqual({ direction: 'down', text: '-16.7% vs previous 1 day' })

    expect(kpiProps[1]?.title).toBe('Quantity in LPCD')
    expect(kpiProps[1]?.value).toBe('1,000')
    expect(kpiProps[1]?.trend).toEqual({ direction: 'down', text: '-200 LPCD vs previous 1 day' })

    expect(kpiProps[2]?.title).toBe('Regularity')
    expect(kpiProps[2]?.value).toBe('0.0%')
    expect(kpiProps[2]?.trend).toEqual({ direction: 'neutral', text: '0% vs previous 1 day' })
  })

  it('hydrates location filters from path and query params', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams(
        'district=sangareddy&block=patancheru&gramPanchayat=ismailkhanpet&village=rudraram'
      ),
      jest.fn(),
    ])

    renderWithProviders(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      selectedState: string
      selectedDistrict: string
      selectedBlock: string
      selectedGramPanchayat: string
      selectedVillage: string
    }>()

    expect(dashboardFilterProps.selectedState).toBe('telangana')
    expect(dashboardFilterProps.selectedDistrict).toBe('sangareddy')
    expect(dashboardFilterProps.selectedBlock).toBe('patancheru')
    expect(dashboardFilterProps.selectedGramPanchayat).toBe('ismailkhanpet')
    expect(dashboardFilterProps.selectedVillage).toBe('rudraram')
  })

  it('hydrates location filters from localStorage when URL is empty', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedState: 'assam',
        selectedDistrict: '3:baksa',
        selectedBlock: '4:barama',
      })
    )

    renderWithProviders(<CentralDashboard />)

    const stateCode = stateSlugToCode('assam') ?? 'assam'
    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: `/${encodeURIComponent(stateCode)}`,
      search: '?district=3%3Abaksa&block=4%3Abarama&tab=administrative',
    })
  })

  it('does not rehydrate stale localStorage filters after clear all filters', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedState: 'assam',
        selectedDistrict: '3:baksa',
      })
    )
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockReturnValue([new URLSearchParams('district=3%3Abaksa'), jest.fn()])

    renderWithProviders(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{ onClear: () => void }>()
    act(() => {
      dashboardFilterProps.onClear()
    })

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/',
      search: '',
    })
    const postClearCalls = (mockNavigate as jest.Mock).mock.calls.slice(1)
    expect(postClearCalls).not.toContainEqual([
      {
        pathname: `/${encodeURIComponent(stateSlugToCode('assam') ?? 'assam')}`,
        search: '?district=3%3Abaksa&tab=administrative',
      },
    ])
  })

  it('does not rehydrate stale localStorage filters after clearing state breadcrumb', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        selectedState: 'assam',
        selectedDistrict: '3:baksa',
      })
    )
    let currentSearchParams = new URLSearchParams('district=3%3Abaksa')
    let currentLocation = {
      pathname: '/assam',
      search: '?district=3%3Abaksa',
      hash: '',
      state: null,
    }

    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockImplementation(() => [currentSearchParams, jest.fn()])
    mockUseLocation.mockImplementation(() => currentLocation)

    const { rerender } = renderWithProviders(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      onStateChange: (value: string) => void
    }>()
    act(() => {
      dashboardFilterProps.onStateChange('')
    })

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/',
      search: '',
    })

    // Simulate router state after navigation so CentralDashboard reads an empty URL on rerender.
    currentSearchParams = new URLSearchParams()
    currentLocation = {
      pathname: '/',
      search: '',
      hash: '',
      state: null,
    }
    mockUseParams.mockReturnValue({})
    rerender(<CentralDashboard />)

    const updatedDashboardFilterProps = getLatestDashboardFilterProps<{
      selectedState: string
      selectedDistrict: string
    }>()
    expect(updatedDashboardFilterProps.selectedState).toBe('')
    expect(updatedDashboardFilterProps.selectedDistrict).toBe('')

    const postClearCalls = (mockNavigate as jest.Mock).mock.calls.slice(1)
    expect(postClearCalls).not.toContainEqual([
      {
        pathname: `/${encodeURIComponent(stateSlugToCode('assam') ?? 'assam')}`,
        search: '?district=3%3Abaksa&tab=administrative',
      },
    ])
  })

  it('forces the administrative tab when LGD query params are present even if storage last used departmental', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDepartmentState: 'assam',
        selectedDepartmentZone: '601:department-zone',
      })
    )
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams('district=44:404:chirang&block=55:505:sidli-chirang&tab=administrative'),
      jest.fn(),
    ])

    renderWithProviders(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      filterTabIndex: number
      selectedDistrict: string
      selectedBlock: string
    }>()

    expect(dashboardFilterProps.filterTabIndex).toBe(0)
    expect(dashboardFilterProps.selectedDistrict).toBe('44:404:chirang')
    expect(dashboardFilterProps.selectedBlock).toBe('55:505:sidli-chirang')
  })

  it('hydrates departmental filters and active tab from query params', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams(
        'departmentZone=601:department-zone&departmentCircle=701:department-circle&departmentDivision=801:department-division&departmentSubdivision=901:department-subdivision'
      ),
      jest.fn(),
    ])

    renderWithProviders(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      filterTabIndex: number
      selectedDepartmentState: string
      selectedDepartmentZone: string
      selectedDepartmentCircle: string
      selectedDepartmentDivision: string
      selectedDepartmentSubdivision: string
    }>()

    expect(dashboardFilterProps.filterTabIndex).toBe(1)
    expect(dashboardFilterProps.selectedDepartmentState).toBe('assam')
    expect(dashboardFilterProps.selectedDepartmentZone).toBe('601:department-zone')
    expect(dashboardFilterProps.selectedDepartmentCircle).toBe('701:department-circle')
    expect(dashboardFilterProps.selectedDepartmentDivision).toBe('801:department-division')
    expect(dashboardFilterProps.selectedDepartmentSubdivision).toBe('901:department-subdivision')
  })

  it('clears deeper departmental selections when browser navigation returns to the departmental root', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDepartmentState: 'assam',
        selectedDepartmentZone: '601:department-zone',
        selectedDepartmentCircle: '701:department-circle',
        selectedDepartmentDivision: '801:department-division',
        selectedDepartmentSubdivision: '901:department-subdivision',
      })
    )

    let currentSearchParams = new URLSearchParams(
      'departmentZone=601:department-zone&departmentCircle=701:department-circle&departmentDivision=801:department-division&departmentSubdivision=901:department-subdivision'
    )
    let currentLocation = {
      pathname: '/assam',
      search:
        '?departmentZone=601:department-zone&departmentCircle=701:department-circle&departmentDivision=801:department-division&departmentSubdivision=901:department-subdivision',
      hash: '',
      state: null,
    }

    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockImplementation(() => [currentSearchParams, jest.fn()])
    mockUseLocation.mockImplementation(() => currentLocation)

    const { rerender } = renderWithProviders(<CentralDashboard />)

    currentSearchParams = new URLSearchParams()
    currentLocation = {
      pathname: '/assam',
      search: '',
      hash: '',
      state: null,
    }

    rerender(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      filterTabIndex: number
      selectedDepartmentState: string
      selectedDepartmentZone: string
      selectedDepartmentCircle: string
      selectedDepartmentDivision: string
      selectedDepartmentSubdivision: string
    }>()

    expect(dashboardFilterProps.filterTabIndex).toBe(1)
    expect(dashboardFilterProps.selectedDepartmentState).toBe('assam')
    expect(dashboardFilterProps.selectedDepartmentZone).toBe('')
    expect(dashboardFilterProps.selectedDepartmentCircle).toBe('')
    expect(dashboardFilterProps.selectedDepartmentDivision).toBe('')
    expect(dashboardFilterProps.selectedDepartmentSubdivision).toBe('')
  })

  it('uses district data in Overall Performance table when a state is selected', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, title: 'Telangana' }],
      },
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 16,
        stateCode: 'TG',
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 2,
        childRegionCount: 1,
        schemes: [],
        childRegions: [
          {
            lgdId: 101,
            departmentId: 0,
            title: 'Sangareddy',
            totalWaterSuppliedLiters: 90_000_000,
            totalAchievedFhtcCount: 1000,
            schemeCount: 2,
            avgWaterSupplyPerScheme: 0,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 10,
        parentDepartmentId: 0,
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        scope: 'child',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 3,
        totalSupplyDays: 45,
        averageRegularity: 0,
        childRegionCount: 1,
        childRegions: [
          {
            lgdId: 101,
            departmentId: 0,
            title: 'Sangareddy',
            schemeCount: 3,
            totalSupplyDays: 45,
            averageRegularity: 0,
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const tableProps = mockOverallPerformanceTable.mock.calls.at(-1)?.[0] as {
      entityLabel: string
    }

    expect(tableProps.entityLabel).toBe('District')
  })

  it('lists only onboarded districts in Overall Performance while the phased rollout is on', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args?: unknown) => {
      const parentId = (args as { parentId?: number } | undefined)?.parentId

      if (parentId === undefined) return { data: { data: [{ id: 10, title: 'Telangana' }] } }
      if (parentId === 10) {
        return {
          data: {
            data: [
              { id: 101, title: 'Alpha' },
              { id: 102, title: 'Beta' },
            ],
          },
        }
      }
      return { data: undefined }
    })
    mockUseOnboardedRegionsQuery.mockImplementation((args?: unknown) => {
      const params = (args as { params: { parentLgdId?: number } | null }).params

      return params
        ? {
            data: {
              tenantId: 16,
              parentLgdId: params.parentLgdId ?? null,
              parentDepartmentId: null,
              phasedRollout: true,
              onboardedChildIds: params.parentLgdId === 10 ? [101] : [],
            },
            isLoading: false,
          }
        : { data: undefined, isLoading: false }
    })
    // Boundaries keep every district for the map, so they don't decide the table rows.
    ;(useTenantBoundariesQuery as jest.Mock).mockReturnValue({
      data: {
        childRegions: [
          { childLgdId: 101, childLgdTitle: 'Alpha' },
          { childLgdId: 102, childLgdTitle: 'Beta' },
        ],
      },
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 16,
        daysInRange: 30,
        schemeCount: 0,
        childRegionCount: 2,
        schemes: [],
        childRegions: [
          {
            lgdId: 101,
            departmentId: null,
            title: 'Alpha',
            totalWaterSuppliedLiters: 90_000_000,
            schemeCount: 2,
          },
          {
            lgdId: 102,
            departmentId: null,
            title: 'Beta',
            totalWaterSuppliedLiters: 0,
            schemeCount: 0,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 10,
        scope: 'child',
        averageRegularity: 0,
        childRegionCount: 2,
        childRegions: [
          { lgdId: 101, departmentId: null, title: 'Alpha', schemeCount: 2, averageRegularity: 1 },
          { lgdId: 102, departmentId: null, title: 'Beta', schemeCount: 0, averageRegularity: 0 },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const tableProps = mockOverallPerformanceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ name: string }>
    }

    expect(tableProps.data.map((row) => row.name)).toEqual(['Alpha'])
  })

  it('filters out stale parent rows from Overall Performance during LGD drilldown', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args?: unknown) => {
      const parentId = (args as { parentId?: number } | undefined)?.parentId

      if (parentId === 18) {
        return {
          data: {
            data: [
              { id: 181, title: 'Bajali' },
              { id: 182, title: 'Baksa' },
            ],
          },
        }
      }

      if (typeof parentId === 'number') {
        return { data: undefined }
      }

      return {
        data: {
          data: [{ id: 18, title: 'Assam' }],
        },
      }
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 18,
        stateCode: 'AS',
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 4,
        childRegionCount: 4,
        schemes: [],
        childRegions: [
          {
            lgdId: 9001,
            departmentId: 0,
            title: 'Bihar',
            totalWaterSuppliedLiters: 10_000_000,
            totalAchievedFhtcCount: 100,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
          {
            lgdId: 9002,
            departmentId: 0,
            title: 'Delhi',
            totalWaterSuppliedLiters: 10_000_000,
            totalAchievedFhtcCount: 100,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
          {
            lgdId: 181,
            departmentId: 0,
            title: 'Bajali',
            totalWaterSuppliedLiters: 90_000_000,
            totalAchievedFhtcCount: 1000,
            schemeCount: 2,
            avgWaterSupplyPerScheme: 0,
          },
          {
            lgdId: 182,
            departmentId: 0,
            title: 'Baksa',
            totalWaterSuppliedLiters: 80_000_000,
            totalAchievedFhtcCount: 900,
            schemeCount: 2,
            avgWaterSupplyPerScheme: 0,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 18,
        parentDepartmentId: 0,
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        scope: 'child',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 4,
        totalSupplyDays: 60,
        averageRegularity: 0,
        childRegionCount: 4,
        childRegions: [
          {
            lgdId: 181,
            departmentId: 0,
            title: 'Bajali',
            schemeCount: 2,
            totalSupplyDays: 30,
            averageRegularity: 0,
          },
          {
            lgdId: 182,
            departmentId: 0,
            title: 'Baksa',
            schemeCount: 2,
            totalSupplyDays: 30,
            averageRegularity: 0,
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const tableProps = (mockOverallPerformanceTable.mock.calls as unknown[][])
      .map((call) => call[0] as { data: Array<{ name: string }> })
      .find((props) => props.data.length > 0) as {
      data: Array<{ name: string }>
    }

    expect(tableProps.data.map((row) => row.name)).toEqual(['Bajali', 'Baksa'])
  })

  it('keeps Overall Performance empty while LGD child options are still unresolved', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args?: unknown) => {
      const parentId = (args as { parentId?: number } | undefined)?.parentId

      if (typeof parentId === 'number') {
        return { data: undefined }
      }

      return {
        data: {
          data: [{ id: 18, title: 'Assam' }],
        },
      }
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 18,
        stateCode: 'AS',
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 2,
        childRegionCount: 2,
        schemes: [],
        childRegions: [
          {
            lgdId: 9001,
            departmentId: 0,
            title: 'Bihar',
            totalWaterSuppliedLiters: 10_000_000,
            totalAchievedFhtcCount: 100,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
          {
            lgdId: 9002,
            departmentId: 0,
            title: 'Delhi',
            totalWaterSuppliedLiters: 10_000_000,
            totalAchievedFhtcCount: 100,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 18,
        parentDepartmentId: 0,
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        scope: 'child',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 2,
        totalSupplyDays: 30,
        averageRegularity: 0,
        childRegionCount: 2,
        childRegions: [
          {
            lgdId: 9001,
            departmentId: 0,
            title: 'Bihar',
            schemeCount: 1,
            totalSupplyDays: 15,
            averageRegularity: 0,
          },
          {
            lgdId: 9002,
            departmentId: 0,
            title: 'Delhi',
            schemeCount: 1,
            totalSupplyDays: 15,
            averageRegularity: 0,
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const tableProps = mockOverallPerformanceTable.mock.calls.at(-1)?.[0] as {
      entityLabel: string
      data: Array<{ name: string }>
    }

    expect(tableProps.entityLabel).toBe('District')
    expect(tableProps.data).toEqual([])
  })

  it('filters Overall Performance rows using tenant boundary child names when location children are unresolved', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args?: unknown) => {
      const parentId = (args as { parentId?: number } | undefined)?.parentId

      if (typeof parentId === 'number') {
        return { data: undefined }
      }

      return {
        data: {
          data: [{ id: 18, title: 'Assam' }],
        },
      }
    })
    ;(useTenantBoundariesQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 18,
        stateCode: 'AS',
        childBoundaryCount: 2,
        boundaryGeoJson: null,
        parsedBoundaryGeoJson: null,
        averageSchemeRegularity: 0,
        readingSubmissionRate: 0,
        averagePerformanceScore: 0,
        childRegions: [
          {
            childLgdId: 181,
            childLgdTitle: 'Bajali',
            averageSchemeRegularity: 0.12,
            averagePerformanceScore: 0.12,
            boundaryGeoJson: null,
          },
          {
            childLgdId: 182,
            childLgdTitle: 'Baksa',
            averageSchemeRegularity: 0.12,
            averagePerformanceScore: 0.12,
            boundaryGeoJson: null,
          },
        ],
      },
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 18,
        stateCode: 'AS',
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 4,
        childRegionCount: 4,
        schemes: [],
        childRegions: [
          {
            lgdId: 9001,
            departmentId: 0,
            title: 'Bihar',
            totalWaterSuppliedLiters: 10_000_000,
            totalAchievedFhtcCount: 100,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
          {
            lgdId: 9002,
            departmentId: 0,
            title: 'Delhi',
            totalWaterSuppliedLiters: 10_000_000,
            totalAchievedFhtcCount: 100,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
          {
            lgdId: 181,
            departmentId: 0,
            title: 'Bajali',
            totalWaterSuppliedLiters: 90_000_000,
            totalAchievedFhtcCount: 1000,
            schemeCount: 2,
            avgWaterSupplyPerScheme: 0,
          },
          {
            lgdId: 182,
            departmentId: 0,
            title: 'Baksa',
            totalWaterSuppliedLiters: 80_000_000,
            totalAchievedFhtcCount: 900,
            schemeCount: 2,
            avgWaterSupplyPerScheme: 0,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 18,
        parentDepartmentId: 0,
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        scope: 'child',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 4,
        totalSupplyDays: 60,
        averageRegularity: 0,
        childRegionCount: 4,
        childRegions: [
          {
            lgdId: 181,
            departmentId: 0,
            title: 'Bajali',
            schemeCount: 2,
            totalSupplyDays: 30,
            averageRegularity: 0,
          },
          {
            lgdId: 182,
            departmentId: 0,
            title: 'Baksa',
            schemeCount: 2,
            totalSupplyDays: 30,
            averageRegularity: 0,
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const tableProps = mockOverallPerformanceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ name: string }>
    }

    expect(tableProps.data.map((row) => row.name)).toEqual(['Bajali', 'Baksa'])
  })

  it('keeps Overall Performance rows when child ids match even if analytics titles differ', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args?: unknown) => {
      const parentId = (args as { parentId?: number } | undefined)?.parentId

      if (parentId === 18) {
        return {
          data: {
            data: [
              { id: 181, title: 'Bajali' },
              { id: 182, title: 'Baksa' },
            ],
          },
        }
      }

      if (typeof parentId === 'number') {
        return { data: undefined }
      }

      return {
        data: {
          data: [{ id: 18, title: 'Assam' }],
        },
      }
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 18,
        stateCode: 'AS',
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 2,
        childRegionCount: 2,
        schemes: [],
        childRegions: [
          {
            lgdId: 181,
            departmentId: 0,
            title: 'Bajali District',
            totalWaterSuppliedLiters: 90_000_000,
            totalAchievedFhtcCount: 1000,
            schemeCount: 2,
            avgWaterSupplyPerScheme: 0,
          },
          {
            lgdId: 182,
            departmentId: 0,
            title: 'District Baksa',
            totalWaterSuppliedLiters: 80_000_000,
            totalAchievedFhtcCount: 900,
            schemeCount: 2,
            avgWaterSupplyPerScheme: 0,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 18,
        parentDepartmentId: 0,
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        scope: 'child',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 2,
        totalSupplyDays: 30,
        averageRegularity: 0,
        childRegionCount: 2,
        childRegions: [
          {
            lgdId: 181,
            departmentId: 0,
            title: 'Bajali District',
            schemeCount: 2,
            totalSupplyDays: 30,
            averageRegularity: 0,
          },
          {
            lgdId: 182,
            departmentId: 0,
            title: 'District Baksa',
            schemeCount: 2,
            totalSupplyDays: 30,
            averageRegularity: 0,
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const tableProps = mockOverallPerformanceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ name: string }>
    }

    expect(tableProps.data.map((row) => row.name)).toEqual(['Bajali District', 'District Baksa'])
  })

  it('overrides reading submission status from analytics when a filtered view is open', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 1, title: 'Telangana' }],
      },
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useSubmissionStatusQuery as jest.Mock).mockReturnValue({
      data: {
        startDate: '2026-03-14',
        endDate: '2026-03-14',
        schemeCount: 12,
        compliantSubmissionCount: 7,
        anomalousSubmissionCount: 5,
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(useSubmissionStatusQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: expect.any(Number),
        startDate: expect.any(String),
        endDate: expect.any(String),
      },
      enabled: true,
    })

    expect(getLatestWidgetData().readingSubmissionStatus.data).toEqual([
      { label: 'Compliant Submissions', value: 7 },
      { label: 'Anomalous Submissions', value: 5 },
    ])
  })

  it('enables departmental submission status analytics from the selected department trail', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDepartmentState: '501:department-state',
      })
    )
    ;(useSubmissionStatusQuery as jest.Mock).mockReturnValue({
      data: {
        startDate: '2026-03-14',
        endDate: '2026-03-14',
        schemeCount: 9,
        compliantSubmissionCount: 6,
        anomalousSubmissionCount: 3,
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(useSubmissionStatusQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        departmentId: 501,
        startDate: expect.any(String),
        endDate: expect.any(String),
      },
      enabled: true,
    })

    expect(getLatestWidgetData().readingSubmissionStatus.data).toEqual([
      { label: 'Compliant Submissions', value: 6 },
      { label: 'Anomalous Submissions', value: 3 },
    ])
  })

  it('uses parentDepartmentId for departmental zone analytics in KPI and overall performance queries', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDepartmentState: '501:department-state',
        selectedDepartmentZone: '601:department-zone',
      })
    )

    renderWithProviders(<CentralDashboard />)

    expect(useAverageWaterSupplyPerRegionQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 601,
        scope: 'child',
        startDate: expect.any(String),
        endDate: expect.any(String),
      },
      enabled: true,
    })
    expect(useAverageSchemeRegularityQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 601,
        scope: 'child',
        startDate: expect.any(String),
        endDate: expect.any(String),
      },
      enabled: true,
    })
  })

  it('normalizes picker-style duration values before requesting departmental zone analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDepartmentState: '501:department-state',
        selectedDepartmentZone: '601:department-zone',
        selectedDuration: {
          startDate: '25/03/2026',
          endDate: '26/03/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )

    renderWithProviders(<CentralDashboard />)

    expect(useAverageWaterSupplyPerRegionQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 601,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useAverageSchemeRegularityQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 601,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useReadingSubmissionRateQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 601,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useOutageReasonsQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 601,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: false,
    })
  })

  it('normalizes picker-style duration values before requesting departmental circle analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDepartmentState: '501:department-state',
        selectedDepartmentZone: '601:department-zone',
        selectedDepartmentCircle: '701:department-circle',
        selectedDuration: {
          startDate: '25/03/2026',
          endDate: '26/03/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )

    renderWithProviders(<CentralDashboard />)

    expect(useAverageWaterSupplyPerRegionQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 701,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useAverageSchemeRegularityQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 701,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useReadingSubmissionRateQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 701,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useOutageReasonsQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 701,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: false,
    })
  })

  it('normalizes picker-style duration values before requesting departmental division analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDepartmentState: '501:department-state',
        selectedDepartmentZone: '601:department-zone',
        selectedDepartmentCircle: '701:department-circle',
        selectedDepartmentDivision: '801:department-division',
        selectedDuration: {
          startDate: '25/03/2026',
          endDate: '26/03/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )

    renderWithProviders(<CentralDashboard />)

    expect(useAverageWaterSupplyPerRegionQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 801,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useAverageSchemeRegularityQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 801,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useReadingSubmissionRateQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 801,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useOutageReasonsQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 801,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: false,
    })
  })

  it('uses departmental hierarchy labels for the overall performance first column', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    ;(useLocationHierarchyQuery as jest.Mock).mockReturnValue({
      data: {
        data: {
          levels: [
            { level: 1, levelName: [{ title: 'State' }] },
            { level: 2, levelName: [{ title: 'Zone' }] },
            { level: 3, levelName: [{ title: 'Circle' }] },
            { level: 4, levelName: [{ title: 'Division' }] },
            { level: 5, levelName: [{ title: 'Sub Division' }] },
          ],
        },
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDepartmentState: '501:department-state',
        selectedDepartmentZone: '601:department-zone',
      })
    )

    renderWithProviders(<CentralDashboard />)

    const overallPerformanceTableProps = mockOverallPerformanceTable.mock.calls.at(-1)?.[0] as {
      entityLabel: string
    }

    expect(overallPerformanceTableProps.entityLabel).toBe('Circle')
  })

  it('uses route state as the departmental root when no department zone is selected yet', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    ;(useLocationHierarchyQuery as jest.Mock).mockReturnValue({
      data: {
        data: {
          levels: [
            { level: 1, levelName: [{ title: 'State' }] },
            { level: 2, levelName: [{ title: 'Zone' }] },
            { level: 3, levelName: [{ title: 'Circle' }] },
            { level: 4, levelName: [{ title: 'Division' }] },
            { level: 5, levelName: [{ title: 'Sub Division' }] },
          ],
        },
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args: unknown) => {
      const { parentId } = (args ?? {}) as { parentId?: number }

      if (parentId === undefined) {
        return {
          data: {
            data: [{ id: 501, title: 'Assam' }],
          },
        }
      }

      if (parentId === 501) {
        return {
          data: {
            data: [
              { id: 601, title: 'North Assam Zone' },
              { id: 602, title: 'Lower Assam Zone' },
            ],
          },
        }
      }

      return { data: undefined }
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 17,
        stateCode: 'AS',
        parentLgdLevel: 0,
        parentDepartmentLevel: 1,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 2,
        childRegionCount: 2,
        schemes: [],
        childRegions: [
          {
            departmentId: 601,
            title: 'North Assam Zone',
            totalAchievedFhtcCount: 100,
            totalWaterSuppliedLiters: 30_000_000,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
          {
            departmentId: 602,
            title: 'Lower Assam Zone',
            totalAchievedFhtcCount: 100,
            totalWaterSuppliedLiters: 45_000_000,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 0,
        parentDepartmentId: 501,
        parentLgdLevel: 0,
        parentDepartmentLevel: 1,
        scope: 'child',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 2,
        totalSupplyDays: 0,
        averageRegularity: 0,
        childRegionCount: 2,
        childRegions: [
          {
            departmentId: 601,
            title: 'North Assam Zone',
            schemeCount: 1,
            totalSupplyDays: 15,
            averageRegularity: 0,
          },
          {
            departmentId: 602,
            title: 'Lower Assam Zone',
            schemeCount: 1,
            totalSupplyDays: 18,
            averageRegularity: 0,
          },
        ],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
      })
    )

    renderWithProviders(<CentralDashboard />)

    const overallPerformanceTableProps = mockOverallPerformanceTable.mock.calls.at(-1)?.[0] as {
      entityLabel: string
      data: Array<{ name: string }>
    }

    expect(overallPerformanceTableProps.entityLabel).toBe('Zone')
    expect(overallPerformanceTableProps.data.map((row) => row.name)).toEqual([
      'North Assam Zone',
      'Lower Assam Zone',
    ])
    expect(getLatestWidgetData().childEntityLabel).toBe('Zones')
  })

  it('normalizes picker-style duration values before requesting departmental root analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args: unknown) => {
      const { parentId } = (args ?? {}) as { parentId?: number }

      if (parentId === undefined) {
        return {
          data: {
            data: [{ id: 501, title: 'Assam' }],
          },
        }
      }

      if (parentId === 501) {
        return {
          data: {
            data: [{ id: 601, title: 'North Assam Zone' }],
          },
        }
      }

      return { data: undefined }
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDuration: {
          startDate: '25/03/2026',
          endDate: '26/03/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )

    renderWithProviders(<CentralDashboard />)

    expect(useAverageWaterSupplyPerRegionQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 501,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useAverageSchemeRegularityQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 501,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useReadingSubmissionRateQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 501,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: true,
    })
    expect(useOutageReasonsQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 501,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
      },
      enabled: false,
    })
  })

  it('filters stray departmental rows from overall performance using the loaded child options', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    ;(useLocationHierarchyQuery as jest.Mock).mockReturnValue({
      data: {
        data: {
          levels: [
            { level: 1, levelName: [{ title: 'State' }] },
            { level: 2, levelName: [{ title: 'Zone' }] },
            { level: 3, levelName: [{ title: 'Circle' }] },
            { level: 4, levelName: [{ title: 'Division' }] },
            { level: 5, levelName: [{ title: 'Sub Division' }] },
          ],
        },
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args: unknown) => {
      const { parentId } = (args ?? {}) as { parentId?: number }

      if (parentId === undefined) {
        return {
          data: {
            data: [{ id: 501, title: 'Department State' }],
          },
        }
      }

      if (parentId === 501) {
        return {
          data: {
            data: [{ id: 601, title: 'North Zone' }],
          },
        }
      }

      if (parentId === 601) {
        return {
          data: {
            data: [{ id: 701, title: 'Silchar Circle' }],
          },
        }
      }

      if (parentId === 701) {
        return {
          data: {
            data: [{ id: 801, title: 'Silchar Division' }],
          },
        }
      }

      if (parentId === 801) {
        return {
          data: {
            data: [
              { id: 901, title: 'Sub Division A' },
              { id: 902, title: 'Sub Division B' },
            ],
          },
        }
      }

      return { data: undefined }
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 17,
        stateCode: 'AS',
        parentLgdLevel: 0,
        parentDepartmentLevel: 4,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 4,
        childRegionCount: 4,
        schemes: [],
        childRegions: [
          {
            departmentId: 11,
            title: 'Arunachal Pradesh',
            totalAchievedFhtcCount: 100,
            totalWaterSuppliedLiters: 10_000_000,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
          {
            departmentId: 12,
            title: 'Bihar',
            totalAchievedFhtcCount: 100,
            totalWaterSuppliedLiters: 10_000_000,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
          {
            departmentId: 901,
            title: 'Sub Division A',
            totalAchievedFhtcCount: 100,
            totalWaterSuppliedLiters: 30_000_000,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
          {
            departmentId: 902,
            title: 'Sub Division B',
            totalAchievedFhtcCount: 100,
            totalWaterSuppliedLiters: 45_000_000,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 0,
        parentDepartmentId: 801,
        parentLgdLevel: 0,
        parentDepartmentLevel: 4,
        scope: 'child',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 4,
        totalSupplyDays: 0,
        averageRegularity: 0,
        childRegionCount: 4,
        childRegions: [
          {
            departmentId: 901,
            title: 'Sub Division A',
            schemeCount: 1,
            totalSupplyDays: 15,
            averageRegularity: 0,
          },
          {
            departmentId: 902,
            title: 'Sub Division B',
            schemeCount: 1,
            totalSupplyDays: 18,
            averageRegularity: 0,
          },
        ],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDepartmentState: '501:department-state',
        selectedDepartmentZone: '601:department-zone',
        selectedDepartmentCircle: '701:department-circle',
        selectedDepartmentDivision: '801:department-division',
      })
    )

    renderWithProviders(<CentralDashboard />)

    const overallPerformanceTableProps = mockOverallPerformanceTable.mock.calls.at(-1)?.[0] as {
      entityLabel: string
      data: Array<{ name: string }>
    }

    expect(overallPerformanceTableProps.entityLabel).toBe('Sub Division')
    expect(overallPerformanceTableProps.data.map((row) => row.name)).toEqual([
      'Sub Division A',
      'Sub Division B',
    ])
  })

  it('treats departmental subdivision as a leaf selection for the detail dashboard flow', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    ;(useSchemePerformanceQuery as jest.Mock).mockReturnValue({
      data: {
        parentLgdId: 0,
        parentDepartmentId: 901,
        parentLgdCName: '',
        parentDepartmentCName: '',
        parentLgdTitle: '',
        parentDepartmentTitle: 'Silchar I',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
        operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
        topSchemeCount: 1,
        topSchemes: [
          {
            schemeId: 1234,
            schemeName: 'Subdivision Scheme',
            immediateParentDepartmentTitle: 'Silchar I',
            immediateParentLgdTitle: 'Silchar I',
            reportingRate: 100,
            totalWaterSupplied: 42,
          },
        ],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDepartmentState: '501:department-state',
        selectedDepartmentZone: '601:department-zone',
        selectedDepartmentCircle: '701:department-circle',
        selectedDepartmentDivision: '801:department-division',
        selectedDepartmentSubdivision: '901:department-subdivision',
      })
    )

    renderWithProviders(<CentralDashboard />)

    const { layout, data, selectionKey } = getLatestLayoutProps()

    expect(layout.levelKey).toBe('DEPARTMENT_5')
    expect(selectionKey).toBe('901:department-subdivision:1234')
    expect(data.readingCompliance.schemeId).toBe(1234)
  })

  describe('the sixth level', () => {
    const LGD_VILLAGE_SEARCH =
      'district=11:211:sangareddy&block=22:322:patancheru&gramPanchayat=33:433:ismailkhanpet&village=44:544:rudraram'

    beforeEach(() => {
      ;(useDashboardData as jest.Mock).mockReturnValue({
        data: mockDashboardData,
        isLoading: false,
        error: null,
      })
      ;(useLocationHierarchyQuery as jest.Mock).mockReturnValue({
        data: {
          data: {
            levels: [1, 2, 3, 4, 5, 6].map((level) => ({
              level,
              levelName: [{ title: `Level ${level}` }],
            })),
          },
        },
      })
    })

    const showTelangana = (search: string) => {
      mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
      mockUseSearchParams.mockReturnValue([new URLSearchParams(search), jest.fn()])
      ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
        data: {
          totalStatesCount: 1,
          states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
        },
      })
    }

    it('draws a selected habitation as LGD_6 and reads its schemes', () => {
      showTelangana(`${LGD_VILLAGE_SEARCH}&habitation=55:655:kothapet`)

      renderWithProviders(<CentralDashboard />)

      expect(getLatestLayoutProps().layout.levelKey).toBe('LGD_6')
      expect(useSchemePerformanceQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          params: expect.objectContaining({ tenantId: 16, parentLgdId: 655 }),
          enabled: true,
        })
      )
      expect(
        getLatestDashboardFilterProps<{ selectedHabitation: string }>().selectedHabitation
      ).toBe('55:655:kothapet')
    })

    it('selects a habitation through the filters', () => {
      showTelangana(LGD_VILLAGE_SEARCH)

      renderWithProviders(<CentralDashboard />)

      const { onHabitationChange } = getLatestDashboardFilterProps<{
        onHabitationChange: (value: string) => void
      }>()
      act(() => {
        onHabitationChange('55:655:kothapet')
      })

      expect(mockNavigate).toHaveBeenCalledWith(
        expect.objectContaining({
          search: expect.stringContaining(
            'village=44%3A544%3Arudraram&habitation=55%3A655%3Akothapet'
          ),
        })
      )
    })

    it('draws a selected departmental village as DEPARTMENT_6 and reads its schemes', () => {
      mockUseParams.mockReturnValue({ stateSlug: 'assam' })
      mockUseSearchParams.mockReturnValue([
        new URLSearchParams(
          'departmentZone=601:department-zone&departmentCircle=701:department-circle&departmentDivision=801:department-division&departmentSubdivision=901:department-subdivision&departmentVillage=951:department-village'
        ),
        jest.fn(),
      ])
      ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
        data: {
          totalStatesCount: 1,
          states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
        },
      })

      renderWithProviders(<CentralDashboard />)

      expect(getLatestLayoutProps().layout.levelKey).toBe('DEPARTMENT_6')
      expect(useSchemePerformanceQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          params: expect.objectContaining({ tenantId: 17, parentDepartmentId: 951 }),
          enabled: true,
        })
      )
    })
  })

  it('normalizes picker-style duration values before requesting departmental subdivision analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDepartmentState: '501:department-state',
        selectedDepartmentZone: '601:department-zone',
        selectedDepartmentCircle: '701:department-circle',
        selectedDepartmentDivision: '801:department-division',
        selectedDepartmentSubdivision: '901:department-subdivision',
        selectedDuration: {
          startDate: '25/03/2026',
          endDate: '26/03/2026',
        },
        durationSavedOn: getCurrentIsoDate(),
      })
    )

    renderWithProviders(<CentralDashboard />)

    expect(useWaterQuantityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        departmentId: 901,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        scale: 'day',
      },
      enabled: true,
    })
    expect(useSchemeRegularityPeriodicQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        departmentId: 901,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        scale: 'day',
      },
      enabled: true,
    })
    expect(useSchemePerformanceQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentDepartmentId: 901,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        pageNumber: 1,
        limit: 15,
        sortBy: 'reportingRate',
        sortDir: 'desc',
      },
      enabled: true,
    })
  })

  it('passes a failed scheme list and its Retry to the leaf readings', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS' }],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
        selectedDepartmentState: '501:department-state',
        selectedDepartmentZone: '601:department-zone',
        selectedDepartmentCircle: '701:department-circle',
        selectedDepartmentDivision: '801:department-division',
        selectedDepartmentSubdivision: '901:department-subdivision',
      })
    )
    const refetch = jest.fn()
    ;(useSchemePerformanceQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isError: true,
      error: new Error('down'),
      refetch,
    })

    renderWithProviders(<CentralDashboard />)

    const { readingCompliance } = getLatestWidgetData()
    expect(readingCompliance).toEqual(
      expect.objectContaining({
        schemeIds: [],
        isSchemeListLoading: false,
        isSchemeListError: true,
      })
    )

    readingCompliance.onSchemeListRetry()
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('overrides scheme status chart data from scheme performance analytics when rows are available', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 1, title: 'Telangana' }],
      },
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useSchemePerformanceQuery as jest.Mock).mockReturnValue({
      data: {
        parentLgdId: 1,
        parentDepartmentId: 0,
        parentLgdCName: 'state',
        parentDepartmentCName: '',
        parentLgdTitle: 'Telangana',
        parentDepartmentTitle: '',
        startDate: '2026-03-14',
        endDate: '2026-03-14',
        daysInRange: 1,
        workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
        operatingStatusCounts: [{ code: 1, label: 'Operative', count: 1 }],
        topSchemeCount: 2,
        topSchemes: [
          {
            schemeId: 101,
            schemeName: 'Scheme 101',
            workStatus: { code: 1, label: 'Ongoing' },
            operatingStatus: { code: 1, label: 'Operative' },
            submissionDays: 30,
            reportingRate: 82,
            totalWaterSupplied: 4500,
            immediateParentLgdId: 11,
            immediateParentLgdCName: 'district',
            immediateParentLgdTitle: 'Sangareddy',
            immediateParentDepartmentId: 0,
            immediateParentDepartmentCName: '',
            immediateParentDepartmentTitle: '',
          },
          {
            schemeId: 102,
            schemeName: 'Scheme 102',
            workStatus: { code: 0, label: 'Ongoing' },
            operatingStatus: { code: 0, label: 'Non-Operative' },
            submissionDays: 0,
            reportingRate: 0,
            totalWaterSupplied: 0,
            immediateParentLgdId: 12,
            immediateParentLgdCName: 'district',
            immediateParentLgdTitle: 'Ranga Reddy',
            immediateParentDepartmentId: 0,
            immediateParentDepartmentCName: '',
            immediateParentDepartmentTitle: '',
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const statusCounts = getLatestWidgetData().schemePerformance.statusCounts.data

    expect(statusCounts.workStatus).toEqual([{ code: 1, label: 'Ongoing', count: 1 }])
    expect(statusCounts.operatingStatus).toEqual([{ code: 1, label: 'Operative', count: 1 }])
    expect(statusCounts.total).toBe(1)
  })

  it('overrides scheme performance table rows from scheme performance analytics when rows are available', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 1, title: 'Telangana' }],
      },
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useSchemePerformanceQuery as jest.Mock).mockReturnValue({
      data: {
        parentLgdId: 1,
        parentDepartmentId: 0,
        parentLgdCName: 'state',
        parentDepartmentCName: '',
        parentLgdTitle: 'Telangana',
        parentDepartmentTitle: '',
        startDate: '2026-03-14',
        endDate: '2026-03-14',
        daysInRange: 1,
        workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
        operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
        topSchemeCount: 1,
        topSchemes: [
          {
            schemeId: 101,
            schemeName: 'Scheme 101',
            workStatus: { code: 1, label: 'Ongoing' },
            operatingStatus: { code: 1, label: 'Operative' },
            submissionDays: 30,
            reportingRate: 82,
            totalWaterSupplied: 4500,
            immediateParentLgdId: 11,
            immediateParentLgdCName: 'district',
            immediateParentLgdTitle: 'Sangareddy',
            immediateParentDepartmentId: 0,
            immediateParentDepartmentCName: '',
            immediateParentDepartmentTitle: '',
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(getLatestWidgetData().schemePerformance.table.data).toEqual([
      {
        id: 'scheme-performance-101-0',
        name: 'Scheme 101',
        village: 'Sangareddy',
        block: null,
        reportingRate: 82,
        photoCompliance: 0,
        waterSupplied: 4500,
      },
    ])
  })

  it('does not fall back to legacy pump operator chart data when scheme analytics should be used', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: {
        ...mockDashboardData,
        pumpOperators: [{ label: 'Legacy active', value: 12 }],
      },
      isLoading: false,
      error: null,
    })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 1, title: 'Telangana' }],
      },
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useSchemePerformanceQuery as jest.Mock).mockReturnValue({ data: undefined })

    renderWithProviders(<CentralDashboard />)

    // The legacy `pumpOperators` count belongs to a different endpoint and must not leak in:
    // the scheme-status counts and the total reflect the missing analytics.
    const statusCounts = getLatestWidgetData().schemePerformance.statusCounts.data

    expect(statusCounts.workStatus).toEqual([])
    expect(statusCounts.operatingStatus).toEqual([])
    expect(statusCounts.total).toBe(0)
  })

  it('does not fall back to legacy scheme performance rows when scheme analytics should be used', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: {
        ...mockDashboardData,
        leadingPumpOperators: [
          {
            id: 'legacy-leading',
            name: 'Legacy Scheme',
            village: 'Legacy Village',
            block: 'Legacy Block',
            reportingRate: 0.5,
            photoCompliance: 0,
            waterSupplied: 1000,
          },
        ],
        bottomPumpOperators: [
          {
            id: 'legacy-bottom',
            name: 'Legacy Bottom Scheme',
            village: 'Legacy Village',
            block: 'Legacy Block',
            reportingRate: 0.1,
            photoCompliance: 0,
            waterSupplied: 100,
          },
        ],
      },
      isLoading: false,
      error: null,
    })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 1, title: 'Telangana' }],
      },
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useSchemePerformanceQuery as jest.Mock).mockReturnValue({ data: undefined })

    renderWithProviders(<CentralDashboard />)

    expect(getLatestWidgetData().schemePerformance.table.data).toEqual([])
  })

  it('passes formula-derived overall performance rows to the table when analytics child data exists', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, title: 'Telangana' }],
      },
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 16,
        stateCode: 'TG',
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 2,
        childRegionCount: 1,
        schemes: [],
        childRegions: [
          {
            lgdId: 101,
            departmentId: 0,
            title: 'Alpha',
            totalWaterSuppliedLiters: 90_000_000,
            totalAchievedFhtcCount: 1000,
            schemeCount: 2,
            avgWaterSupplyPerScheme: 0,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 10,
        parentDepartmentId: 0,
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        scope: 'child',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 3,
        totalSupplyDays: 45,
        averageRegularity: 0,
        childRegionCount: 1,
        childRegions: [
          {
            lgdId: 101,
            departmentId: 0,
            title: 'Alpha',
            schemeCount: 3,
            totalSupplyDays: 45,
            averageRegularity: 0,
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const tableProps = mockOverallPerformanceTable.mock.calls.at(-1)?.[0] as {
      entityLabel: string
    }

    expect(tableProps.entityLabel).toBe('District')
  })

  it('reaches the gram panchayat level when query params include stable id-prefixed values', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams(
        'district=101:211:sangareddy&block=202:322:patancheru&gramPanchayat=303:433:isnapur'
      ),
      jest.fn(),
    ])

    renderWithProviders(<CentralDashboard />)

    expect(getLatestLayoutProps().layout.levelKey).toBe('LGD_4')
  })

  it('passes formula-derived quantity and regularity performance data to the widgets', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, title: 'Telangana' }],
      },
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 16,
        stateCode: 'TG',
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 2,
        childRegionCount: 1,
        schemes: [],
        childRegions: [
          {
            lgdId: 101,
            departmentId: 0,
            title: 'Alpha',
            totalHouseholdCount: 1000,
            totalWaterSuppliedLiters: 90_000_000,
            schemeCount: 2,
            avgWaterSupplyPerScheme: 0,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 10,
        parentDepartmentId: 0,
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        scope: 'child',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 2,
        totalSupplyDays: 45,
        averageRegularity: 0,
        childRegionCount: 1,
        childRegions: [
          {
            lgdId: 101,
            departmentId: 0,
            title: 'Alpha',
            schemeCount: 3,
            totalSupplyDays: 45,
            regularSchemeCount: 2,
            averageRegularity: 0,
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const widgetData = getLatestWidgetData()

    expect(widgetData.quantity.geography.data[0]).toEqual(
      expect.objectContaining({
        name: 'Alpha',
        quantity: 0,
      })
    )
    expect(widgetData.regularity.geography.data[0]).toEqual(
      expect.objectContaining({
        name: 'Alpha',
        regularity: 66.7,
      })
    )
  })

  it('passes API-mapped outage reasons data to the widgets when outage analytics exist', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, title: 'Telangana' }],
      },
    })
    ;(useOutageReasonsQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 10,
        departmentId: 0,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        outageReasonSchemeCount: {
          electrical_failure: 7,
          pipeline_break: 5,
          pump_failure: 3,
          valve_issue: 2,
          source_drying: 1,
        },
        childRegionCount: 0,
        childRegions: [],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const { supplyOutage } = getLatestWidgetData()

    expect(supplyOutage.reasons.data).toEqual([
      expect.objectContaining({
        electricityFailure: 7,
        pipelineLeak: 5,
        pumpFailure: 3,
        valveIssue: 2,
        sourceDrying: 1,
      }),
    ])
    expect(supplyOutage.distribution.byRegion).toEqual([])
  })

  it('maps outage child regions into distribution chart data', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, title: 'Telangana' }],
      },
    })
    ;(useOutageReasonsQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 10,
        departmentId: 0,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        outageReasonSchemeCount: {
          electrical_failure: 7,
        },
        childRegionCount: 2,
        childRegions: [
          {
            lgdId: 101,
            departmentId: 0,
            title: 'SANGAREDDY',
            outageReasonSchemeCount: {
              electrical_failure: 4,
              pipeline_break: 2,
            },
          },
          {
            lgdId: 102,
            departmentId: 0,
            title: 'MEDAK',
            outageReasonSchemeCount: {
              pump_failure: 3,
              source_drying: 1,
            },
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(getLatestWidgetData().supplyOutage.distribution.byRegion).toEqual([
      expect.objectContaining({
        label: 'Sangareddy',
        electricityFailure: 4,
        pipelineLeak: 2,
        pumpFailure: 0,
        valveIssue: 0,
        sourceDrying: 0,
      }),
      expect.objectContaining({
        label: 'Medak',
        electricityFailure: 0,
        pipelineLeak: 0,
        pumpFailure: 3,
        valveIssue: 0,
        sourceDrying: 1,
      }),
    ])
  })

  it('maps outage periodic analytics into the outage time trend', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, title: 'Telangana' }],
      },
    })
    ;(useOutageReasonsPeriodicQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 10,
        departmentId: 0,
        scale: 'week',
        startDate: '2026-03-01',
        endDate: '2026-03-31',
        periodCount: 2,
        metrics: [
          {
            periodStartDate: '2026-03-01',
            periodEndDate: '2026-03-07',
            outageReasonSchemeCount: {
              no_electricity: 3,
              draught: 1,
            },
          },
          {
            periodStartDate: '2026-03-08',
            periodEndDate: '2026-03-14',
            outageReasonSchemeCount: {
              no_electricity: 2,
            },
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(getLatestWidgetData().supplyOutage.distribution.overTime).toEqual([
      { period: '01/03/2026\n07/03/2026', value: 4 },
      { period: '08/03/2026\n14/03/2026', value: 2 },
    ])
  })

  it('enables outage reasons analytics for a selected village using the village LGD id when its layout shows them', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: {
        ...mockDashboardData,
        level: 'village',
      },
      isLoading: false,
      error: null,
    })
    ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({
      data: { dashboardLayout: normalizeDashboardLayout(withOutageChartsLayout, 18) },
      isLoading: false,
      isFetching: false,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams(
        'district=44:404:chirang&block=55:505:sidli-chirang&gramPanchayat=66:606:santipur&village=77:707:kherkheria-grant'
      ),
      jest.fn(),
    ])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args: unknown) => {
      const { parentId } = (args ?? {}) as { parentId?: number }

      if (parentId === undefined) {
        return {
          data: {
            data: [{ id: 18, title: 'Assam', lgdCode: 18 }],
          },
        }
      }

      if (parentId === 18) {
        return {
          data: {
            data: [{ id: 44, title: 'Chirang', lgdCode: 404 }],
          },
        }
      }

      if (parentId === 44) {
        return {
          data: {
            data: [{ id: 55, title: 'Sidli-Chirang', lgdCode: 505 }],
          },
        }
      }

      if (parentId === 55) {
        return {
          data: {
            data: [{ id: 66, title: 'Santipur', lgdCode: 606 }],
          },
        }
      }

      if (parentId === 66) {
        return {
          data: {
            data: [{ id: 77, title: 'Kherkheria Grant', lgdCode: 707 }],
          },
        }
      }

      return { data: undefined }
    })

    renderWithProviders(<CentralDashboard />)

    expect(useOutageReasonsQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 18,
        startDate: expect.any(String),
        endDate: expect.any(String),
        parentLgdId: 707,
      },
      enabled: true,
    })
  })

  it('passes computed KPI values and comparison trends to KPI cards', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, title: 'Telangana' }],
      },
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockImplementation(
      (() => {
        let callCount = 0

        return () => {
          const sequenceIndex = callCount % 3
          callCount += 1

          if (sequenceIndex === 0) {
            return {
              data: {
                tenantId: 16,
                stateCode: 'TG',
                parentLgdLevel: 1,
                parentDepartmentLevel: 0,
                startDate: '2026-03-01',
                endDate: '2026-03-30',
                daysInRange: 30,
                schemeCount: 1,
                childRegionCount: 1,
                schemes: [],
                childRegions: [
                  {
                    lgdId: 101,
                    departmentId: 0,
                    title: 'Alpha',
                    totalWaterSuppliedLiters: 90_000_000,
                    totalAchievedFhtcCount: 1000,
                    schemeCount: 1,
                    avgWaterSupplyPerScheme: 0,
                  },
                ],
              },
            }
          }

          if (sequenceIndex === 1) {
            return {
              data: {
                tenantId: 16,
                stateCode: 'TG',
                parentLgdLevel: 1,
                parentDepartmentLevel: 0,
                startDate: '2026-03-01',
                endDate: '2026-03-30',
                daysInRange: 30,
                schemeCount: 2,
                childRegionCount: 0,
                currentRegion: {
                  lgdId: 10,
                  departmentId: null,
                  title: null,
                  totalHouseholdCount: 2000,
                  totalAchievedFhtcCount: 2000,
                  totalWaterSuppliedLiters: 150_000_000,
                  schemeCount: 2,
                  avgWaterSupplyPerScheme: 0,
                  totalSuppliedFhtcDays: 60_000,
                },
                schemes: [],
                childRegions: [],
              },
            }
          }

          return {
            data: {
              tenantId: 16,
              stateCode: 'TG',
              parentLgdLevel: 1,
              parentDepartmentLevel: 0,
              startDate: '2026-01-30',
              endDate: '2026-02-28',
              daysInRange: 30,
              schemeCount: 2,
              childRegionCount: 0,
              currentRegion: {
                lgdId: 10,
                departmentId: null,
                title: null,
                totalHouseholdCount: 2000,
                totalAchievedFhtcCount: 2000,
                totalWaterSuppliedLiters: 180_000_000,
                schemeCount: 2,
                avgWaterSupplyPerScheme: 0,
                totalSuppliedFhtcDays: 60_000,
              },
              schemes: [],
              childRegions: [],
            },
          }
        }
      })()
    )
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockImplementation(
      (() => {
        let callCount = 0

        return () => {
          const sequenceIndex = callCount % 3
          callCount += 1

          if (sequenceIndex === 0) {
            return {
              data: {
                lgdId: 10,
                parentDepartmentId: 0,
                parentLgdLevel: 1,
                parentDepartmentLevel: 0,
                scope: 'child',
                startDate: '2026-03-01',
                endDate: '2026-03-30',
                daysInRange: 30,
                schemeCount: 2,
                totalSupplyDays: 45,
                averageRegularity: 0,
                childRegionCount: 1,
                childRegions: [
                  {
                    lgdId: 101,
                    departmentId: 0,
                    title: 'Alpha',
                    schemeCount: 3,
                    totalSupplyDays: 45,
                    averageRegularity: 0,
                  },
                ],
              },
            }
          }

          if (sequenceIndex === 1) {
            return {
              data: {
                lgdId: 10,
                parentDepartmentId: 0,
                parentLgdLevel: 1,
                parentDepartmentLevel: 0,
                scope: 'current',
                startDate: '2026-03-01',
                endDate: '2026-03-30',
                daysInRange: 30,
                schemeCount: 2,
                totalSupplyDays: 42,
                averageRegularity: 0,
                childRegionCount: 0,
                childRegions: [],
              },
            }
          }

          return {
            data: {
              lgdId: 10,
              parentDepartmentId: 0,
              parentLgdLevel: 1,
              parentDepartmentLevel: 0,
              scope: 'current',
              startDate: '2026-01-30',
              endDate: '2026-02-28',
              daysInRange: 30,
              schemeCount: 2,
              totalSupplyDays: 48,
              averageRegularity: 0,
              childRegionCount: 0,
              childRegions: [],
            },
          }
        }
      })()
    )
    ;(useContinuousSchemesQuery as jest.Mock).mockImplementation(
      (() => {
        let callCount = 0

        return () => {
          const isCurrentPeriod = callCount % 2 === 0
          callCount += 1

          return {
            data: {
              continuousSchemeCount: isCurrentPeriod ? 5714 : 5000,
              list: false,
              page: null,
              limit: null,
              startDate: isCurrentPeriod ? '2026-03-01' : '2026-01-30',
              endDate: isCurrentPeriod ? '2026-03-30' : '2026-02-28',
              daysInRange: 30,
              schemes: null,
            },
          }
        }
      })()
    )
    ;(useCriticalSchemesQuery as jest.Mock).mockReturnValue({
      data: {
        criticalSchemeCount: 215,
        list: false,
        page: null,
        limit: null,
        schemes: null,
      },
    })

    const initialWaterSupplyQueryCallCount = (useAverageWaterSupplyPerRegionQuery as jest.Mock).mock
      .calls.length

    renderWithProviders(<CentralDashboard />)

    const kpiProps = mockKPICard.mock.calls.slice(-5).map(
      (call) =>
        call[0] as {
          title: string
          value: string
          trend?: { direction: 'up' | 'down' | 'neutral'; text: string }
        }
    )

    expect(kpiProps).toHaveLength(5)
    expect(kpiProps[0]?.title).toBe('Schemes Supplying Water')
    expect(kpiProps[0]?.value).toBe('5,714')
    expect(kpiProps[0]?.trend).toEqual({ direction: 'up', text: '+14.3% vs previous 1 day' })
    expect(kpiProps[1]?.title).toBe('Quantity in MLD')
    expect(kpiProps[1]?.value).toBe('5')
    expect(kpiProps[1]?.trend).toEqual({ direction: 'down', text: '-16.7% vs previous 1 day' })

    expect(kpiProps[2]?.title).toBe('Quantity in LPCD')
    expect(kpiProps[2]?.value).toBe('500')
    expect(kpiProps[2]?.trend).toEqual({ direction: 'down', text: '-100 LPCD vs previous 1 day' })

    expect(kpiProps[3]?.title).toBe('Regularity')
    expect(kpiProps[3]?.value).toBe('0.0%')
    expect(kpiProps[3]?.trend).toEqual({ direction: 'neutral', text: '0% vs previous 1 day' })
    expect(kpiProps[4]?.title).toBe('Critical Schemes')
    expect(kpiProps[4]?.value).toBe('215')
    expect(kpiProps[4]?.trend).toBeUndefined()
    expect(useCriticalSchemesQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 10,
        startDate: expect.any(String),
        endDate: expect.any(String),
        list: false,
      },
      enabled: true,
    })
    expect(useContinuousSchemesQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        lgdId: 10,
        startDate: expect.any(String),
        endDate: expect.any(String),
        list: false,
      },
      enabled: true,
    })

    const waterSupplyQueryCalls = (useAverageWaterSupplyPerRegionQuery as jest.Mock).mock.calls
      .slice(initialWaterSupplyQueryCallCount)
      .map(
        ([args]) =>
          args as {
            enabled?: boolean
            params?: {
              tenantId?: number
              parentLgdId?: number
              scope?: 'child' | 'current'
              startDate?: string
              endDate?: string
            } | null
          }
      )

    expect(
      waterSupplyQueryCalls.filter(
        (call) =>
          call?.enabled === true &&
          call?.params?.tenantId === 16 &&
          call?.params?.parentLgdId === 10 &&
          call?.params?.scope === 'child'
      ).length
    ).toBeGreaterThanOrEqual(1)
    expect(
      waterSupplyQueryCalls.filter(
        (call) =>
          call?.enabled === true &&
          call?.params?.tenantId === 16 &&
          call?.params?.parentLgdId === 10 &&
          call?.params?.scope === 'current'
      ).length
    ).toBe(0)
  })

  it('shows negative count KPI trends when current count drops to zero', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, title: 'Telangana' }],
      },
    })
    ;(useContinuousSchemesQuery as jest.Mock).mockImplementation(
      (() => {
        let callCount = 0

        return () => {
          const isCurrentPeriod = callCount % 2 === 0
          callCount += 1

          return {
            data: {
              continuousSchemeCount: isCurrentPeriod ? 0 : 12,
              list: false,
              page: null,
              limit: null,
              schemes: null,
            },
          }
        }
      })()
    )
    ;(useCriticalSchemesQuery as jest.Mock).mockReturnValue({
      data: {
        criticalSchemeCount: 0,
        list: false,
        page: null,
        limit: null,
        schemes: null,
      },
    })

    renderWithProviders(<CentralDashboard />)

    const kpiProps = mockKPICard.mock.calls.slice(-5).map(
      (call) =>
        call[0] as {
          title: string
          value: string
          trend?: { direction: 'up' | 'down' | 'neutral'; text: string }
        }
    )

    expect(kpiProps[0]?.title).toBe('Schemes Supplying Water')
    expect(kpiProps[0]?.value).toBe('0')
    expect(kpiProps[0]?.trend).toEqual({
      direction: 'down',
      text: '-100% vs previous 1 day',
    })
    expect(kpiProps[4]?.title).toBe('Critical Schemes')
    expect(kpiProps[4]?.value).toBe('0')
    expect(kpiProps[4]?.trend).toBeUndefined()
  })

  it('tells a failed KPI request from a region the phased rollout hides', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: { data: [{ id: 10, title: 'Telangana' }] },
    })
    const failWith = (status: number) => ({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: true,
      error: { isAxiosError: true, response: { status } },
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue(failWith(500))
    ;(useContinuousSchemesQuery as jest.Mock).mockReturnValue(failWith(500))
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue(failWith(404))
    ;(useCriticalSchemesQuery as jest.Mock).mockReturnValue(failWith(404))

    renderWithProviders(<CentralDashboard />)

    const kpiProps = mockKPICard.mock.calls
      .slice(-5)
      .map((call) => call[0] as { title: string; value: string; trend?: unknown })

    expect(kpiProps.map(({ title, value }) => [title, value])).toEqual([
      ['Schemes Supplying Water', 'N/A'],
      ['Quantity in MLD', 'N/A'],
      ['Quantity in LPCD', 'N/A'],
      ['Regularity', '—'],
      ['Critical Schemes', '—'],
    ])
    expect(kpiProps.every(({ trend }) => trend === undefined)).toBe(true)
  })

  it('passes neutral KPI trends when comparison values do not change', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [{ id: 10, title: 'Telangana' }],
      },
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock)
      .mockReturnValueOnce({
        data: {
          tenantId: 16,
          stateCode: 'TG',
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          daysInRange: 30,
          schemeCount: 1,
          childRegionCount: 1,
          schemes: [],
          childRegions: [
            {
              lgdId: 101,
              departmentId: 0,
              title: 'Alpha',
              totalHouseholdCount: 1000,
              totalWaterSuppliedLiters: 90_000_000,
              schemeCount: 1,
              avgWaterSupplyPerScheme: 0,
            },
          ],
        },
      })
      .mockReturnValueOnce({
        data: {
          tenantId: 16,
          stateCode: 'TG',
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          daysInRange: 30,
          schemeCount: 2,
          childRegionCount: 0,
          schemes: [
            {
              schemeId: 1,
              schemeName: 'Scheme 1',
              householdCount: 1000,
              totalWaterSuppliedLiters: 90_000_000,
              supplyDays: 30,
              avgLitersPerHousehold: 0,
            },
            {
              schemeId: 2,
              schemeName: 'Scheme 2',
              householdCount: 1000,
              totalWaterSuppliedLiters: 60_000_000,
              supplyDays: 30,
              avgLitersPerHousehold: 0,
            },
          ],
          childRegions: [],
        },
      })
      .mockReturnValueOnce({
        data: {
          tenantId: 16,
          stateCode: 'TG',
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          startDate: '2026-01-30',
          endDate: '2026-02-28',
          daysInRange: 30,
          schemeCount: 2,
          childRegionCount: 0,
          schemes: [
            {
              schemeId: 1,
              schemeName: 'Scheme 1',
              householdCount: 1000,
              totalWaterSuppliedLiters: 90_000_000,
              supplyDays: 30,
              avgLitersPerHousehold: 0,
            },
            {
              schemeId: 2,
              schemeName: 'Scheme 2',
              householdCount: 1000,
              totalWaterSuppliedLiters: 60_000_000,
              supplyDays: 30,
              avgLitersPerHousehold: 0,
            },
          ],
          childRegions: [],
        },
      })
    ;(useAverageSchemeRegularityQuery as jest.Mock)
      .mockReturnValueOnce({
        data: {
          lgdId: 10,
          parentDepartmentId: 0,
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          scope: 'child',
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          daysInRange: 30,
          schemeCount: 2,
          totalSupplyDays: 45,
          averageRegularity: 0,
          childRegionCount: 1,
          childRegions: [
            {
              lgdId: 101,
              departmentId: 0,
              title: 'Alpha',
              schemeCount: 3,
              totalSupplyDays: 45,
              averageRegularity: 0,
            },
          ],
        },
      })
      .mockReturnValueOnce({
        data: {
          lgdId: 10,
          parentDepartmentId: 0,
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          scope: 'current',
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          daysInRange: 30,
          schemeCount: 2,
          totalSupplyDays: 42,
          averageRegularity: 0,
          childRegionCount: 0,
          childRegions: [],
        },
      })
      .mockReturnValueOnce({
        data: {
          lgdId: 10,
          parentDepartmentId: 0,
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          scope: 'current',
          startDate: '2026-01-30',
          endDate: '2026-02-28',
          daysInRange: 30,
          schemeCount: 2,
          totalSupplyDays: 42,
          averageRegularity: 0,
          childRegionCount: 0,
          childRegions: [],
        },
      })

    renderWithProviders(<CentralDashboard />)

    const kpiProps = mockKPICard.mock.calls.slice(0, 5).map(
      (call) =>
        call[0] as {
          title: string
          value: string
          trend?: { direction: 'up' | 'down' | 'neutral'; text: string }
        }
    )

    expect(kpiProps).toHaveLength(5)
    expect(kpiProps[1]?.trend).toEqual({ direction: 'neutral', text: '0% vs previous 1 day' })
    expect(kpiProps[2]?.trend).toEqual({ direction: 'neutral', text: '0 LPCD vs previous 1 day' })
    expect(kpiProps[3]?.trend).toEqual({ direction: 'neutral', text: '0% vs previous 1 day' })
  })

  it('hides map and overall performance panel when a village is selected', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams(
        'district=sangareddy&block=patancheru&gramPanchayat=ismailkhanpet&village=rudraram'
      ),
      jest.fn(),
    ])

    renderWithProviders(<CentralDashboard />)

    expect(screen.queryByTestId('india-map-chart')).toBeNull()
    expect(screen.queryByTestId('overall-performance-table')).toBeNull()
  })

  it('keeps KPI trends neutral when current values are zero even if the previous period had data', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    ;(useNationalDashboardQuery as jest.Mock)
      .mockReturnValueOnce({
        data: {
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          daysInRange: 30,
          stateWiseQuantityPerformance: [],
          stateWiseRegularity: [],
          stateWiseReadingSubmissionRate: [],
          overallOutageReasonDistribution: {},
        },
      })
      .mockReturnValueOnce({
        data: {
          startDate: '2026-01-30',
          endDate: '2026-02-28',
          daysInRange: 30,
          stateWiseQuantityPerformance: [
            {
              stateCode: 'TG',
              stateTitle: 'Telangana',
              totalWaterSuppliedLiters: 150_000_000,
              totalAchievedFhtcCount: 2000,
            },
          ],
          stateWiseRegularity: [
            {
              stateCode: 'TG',
              stateTitle: 'Telangana',
              schemeCount: 2,
              totalSupplyDays: 42,
            },
          ],
          stateWiseReadingSubmissionRate: [],
          overallOutageReasonDistribution: {},
        },
      })

    renderWithProviders(<CentralDashboard />)

    const kpiProps = mockKPICard.mock.calls.slice(0, 3).map(
      (call) =>
        call[0] as {
          trend?: { direction: 'up' | 'down' | 'neutral'; text: string }
        }
    )

    expect(kpiProps[0]?.trend).toEqual({ direction: 'neutral', text: '0% vs previous 1 day' })
    expect(kpiProps[1]?.trend).toEqual({ direction: 'neutral', text: '0 LPCD vs previous 1 day' })
    expect(kpiProps[2]?.trend).toEqual({ direction: 'neutral', text: '0% vs previous 1 day' })
  })

  it('uses the selected village LGD id for scheme performance analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams(
        'district=101:sangareddy&block=202:patancheru&gramPanchayat=303:ismailkhanpet&village=404:rudraram'
      ),
      jest.fn(),
    ])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(useSchemePerformanceQuery).toHaveBeenCalledWith({
      params: expect.objectContaining({
        parentLgdId: 404,
      }),
      enabled: true,
    })
  })

  it('resolves legacy locationId-slug values to the loaded analytics id for scheme performance analytics', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    mockUseSearchParams.mockReturnValue([new URLSearchParams('district=44:sangareddy'), jest.fn()])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'telangana', label: 'Telangana', tenantId: 16, tenantCode: 'TG' }],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args: unknown) => {
      const { parentId } = (args ?? {}) as { parentId?: number }

      if (parentId === undefined) {
        return {
          data: {
            data: [{ id: 1, title: 'Telangana' }],
          },
        }
      }

      if (parentId === 1) {
        return {
          data: {
            data: [{ id: 44, title: 'Sangareddy', lgdCode: 404 }],
          },
        }
      }

      return { data: undefined }
    })

    renderWithProviders(<CentralDashboard />)

    expect(useSchemePerformanceQuery).toHaveBeenCalledWith({
      params: expect.objectContaining({
        parentLgdId: 404,
      }),
      enabled: true,
    })
  })

  it('updates URL with state in pathname and district in query params', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })

    renderWithProviders(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      onDistrictChange: (value: string) => void
    }>()
    dashboardFilterProps.onDistrictChange('sangareddy')

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/tg',
      search: '?district=sangareddy&tab=administrative',
    })
  })

  it('removes tab query param when clearing state back to central view', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams('district=sangareddy&tab=administrative'),
      jest.fn(),
    ])

    renderWithProviders(<CentralDashboard />)
    mockNavigate.mockClear()

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      onStateChange: (value: string) => void
    }>()
    dashboardFilterProps.onStateChange('')

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/',
      search: '',
    })
  })

  it('resolves LGD analytics ids from loaded options when administrative URL params use slugs', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    mockUseSearchParams.mockReturnValue([new URLSearchParams('district=sangareddy'), jest.fn()])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        states: [
          {
            value: 'telangana',
            label: 'Telangana',
            tenantId: 16,
            tenantCode: 'TG',
          },
        ],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock)
      .mockReturnValueOnce({
        data: {
          data: [
            {
              id: 101,
              title: 'Telangana',
              lgdCode: 10,
            },
          ],
        },
      })
      .mockReturnValueOnce({
        data: {
          data: [
            {
              id: 202,
              title: 'Sangareddy',
              lgdCode: 404,
            },
          ],
        },
      })
      .mockReturnValue({ data: undefined })

    renderWithProviders(<CentralDashboard />)

    expect(useTenantBoundariesQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 16,
        parentLgdId: 404,
        startDate: expect.any(String),
        endDate: expect.any(String),
      },
      enabled: true,
    })
  })

  it('updates URL with departmental query params when departmental selections change', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockReturnValue([new URLSearchParams(), jest.fn()])

    renderWithProviders(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      onTabChange: (value: number) => void
      onDepartmentZoneChange: (value: string) => void
    }>()
    dashboardFilterProps.onTabChange(1)
    dashboardFilterProps.onDepartmentZoneChange('601:department-zone')

    expect(mockNavigate).toHaveBeenCalledTimes(2)
    expect(mockNavigate).toHaveBeenNthCalledWith(2, {
      pathname: '/as',
      search: '?departmentZone=601%3Adepartment-zone',
    })
  })

  it('clears the route state when departmental root chip is cleared', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
      })
    )

    renderWithProviders(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      onDepartmentStateChange: (value: string) => void
    }>()
    act(() => {
      dashboardFilterProps.onDepartmentStateChange('')
    })

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/',
      search: '',
    })
  })

  it('guards URL-keyed lookups against prototype-chain keys', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: '__proto__' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams('district=constructor&block=__proto__&gramPanchayat=constructor'),
      jest.fn(),
    ])

    renderWithProviders(<CentralDashboard />)

    expect(screen.getAllByTestId('dashboard-row').length).toBeGreaterThan(0)
    expect(getLatestWidgetData().supplyOutage.reasons.data).toEqual([])
  })

  it('uses state slug route format when map state is clicked', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })

    renderWithProviders(<CentralDashboard />)

    const mapProps = getLatestIndiaMapChartProps<{
      onStateClick: (stateId: string, stateName: string) => void
    }>()
    act(() => {
      mapProps.onStateClick('TG', 'Telangana')
    })

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/tg',
      search: '?tab=administrative',
    })
  })

  it('keeps unmatched district map regions interactive', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })

    renderWithProviders(<CentralDashboard />)

    let mapProps = getLatestIndiaMapChartProps<{
      mapViewMode: 'state' | 'district'
      onMapViewModeChange: (mode: 'state' | 'district') => void
      onStateClick: (stateId: string, stateName: string) => void
    }>()

    act(() => {
      mapProps.onMapViewModeChange('district')
    })

    mapProps = getLatestIndiaMapChartProps<{
      mapViewMode: 'state' | 'district'
      onMapViewModeChange: (mode: 'state' | 'district') => void
      onStateClick: (stateId: string, stateName: string) => void
    }>()

    expect(mapProps.mapViewMode).toBe('district')

    act(() => {
      mapProps.onStateClick('999', 'Missing District')
    })

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/missing-district',
      search: '?tab=administrative',
    })
  })

  it('drills down administrative regions when a filtered map region is clicked', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockReturnValue([new URLSearchParams(), jest.fn()])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        states: [
          {
            value: 'assam',
            label: 'Assam',
            tenantId: 17,
            tenantCode: 'AS',
          },
        ],
      },
    })
    // Keyed by parent, not call order: the click runs the latest render's handlers, which need
    // the onboarded check for the districts' parent to have resolved.
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args?: unknown) => {
      const parentId = (args as { parentId?: number } | undefined)?.parentId

      if (parentId === undefined) {
        return { data: { data: [{ id: 101, title: 'Assam', lgdCode: 18 }] } }
      }
      if (parentId === 101) {
        return { data: { data: [{ id: 201, title: 'Kamrup', lgdCode: 404 }] } }
      }
      return { data: undefined }
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        childAverageWaterSupplied: [
          {
            parentLgdId: 101,
            childLgdId: 201,
            childLgdTitle: 'Kamrup',
            averageWaterSuppliedInMl: 4,
            averageWaterSuppliedInLpcd: 55,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        childAverageSchemeRegularity: [
          {
            parentLgdId: 101,
            childLgdId: 201,
            childLgdTitle: 'Kamrup',
            averageRegularityPercentage: 63,
          },
        ],
      },
    })
    ;(useTenantBoundariesQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 17,
        stateCode: 'AS',
        childBoundaryCount: 1,
        childRegions: [
          {
            childLgdId: 201,
            childLgdTitle: 'Kamrup',
            averageSchemeRegularity: 0.63,
            boundaryGeoJson: {
              type: 'Polygon',
              coordinates: [
                [
                  [0, 0],
                  [1, 0],
                  [1, 1],
                  [0, 1],
                  [0, 0],
                ],
              ],
            },
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const mapProps = getLatestIndiaMapChartProps<{
      onStateClick: (stateId: string, stateName: string) => void
    }>()

    act(() => {
      mapProps.onStateClick('201', 'Kamrup')
    })

    // The district option carries the analytics id (the LGD code).
    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/as',
      search: '?district=201%3A404%3Akamrup&tab=administrative',
    })
  })

  it('resets the active trail override when the URL hierarchy changes', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })

    const setSearchParams = jest.fn()
    let currentSearchParams = new URLSearchParams('district=sangareddy&block=patancheru')
    let currentLocation = {
      pathname: '/telangana',
      search: '?district=sangareddy&block=patancheru',
      hash: '',
      state: null,
    }
    mockUseParams.mockReturnValue({ stateSlug: 'telangana' })
    mockUseSearchParams.mockImplementation(() => [currentSearchParams, setSearchParams])
    mockUseLocation.mockImplementation(() => currentLocation)

    const { rerender } = renderWithProviders(<CentralDashboard />)

    const dashboardFilterProps = getLatestDashboardFilterProps<{
      onActiveTrailChange: (value: number | null) => void
    }>()

    act(() => {
      dashboardFilterProps.onActiveTrailChange(0)
    })

    currentSearchParams = new URLSearchParams('district=sangareddy')
    currentLocation = {
      pathname: '/telangana',
      search: '?district=sangareddy',
      hash: '',
      state: null,
    }

    rerender(<CentralDashboard />)

    expect(getLatestLayoutProps().layout.levelKey).toBe('LGD_2')
  })

  it('renders the dashboard shell with empty fallback data when dashboard data is unavailable', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: null,
    })

    renderWithProviders(<CentralDashboard />)

    expect(screen.getByTestId('dashboard-filters')).toBeTruthy()
    expect(screen.getAllByTestId('dashboard-row').length).toBeGreaterThan(0)
  })

  it('does not block the dashboard shell while the legacy dashboard request is loading', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    })

    renderWithProviders(<CentralDashboard />)

    expect(screen.getByTestId('dashboard-filters')).toBeTruthy()
    expect(screen.getAllByTestId('dashboard-row').length).toBeGreaterThan(0)
  })

  it('uses tenant boundary analytics for departmental map rendering', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'madhya-pradesh' })
    mockUseSearchParams.mockReturnValue([new URLSearchParams('departmentZone=201'), jest.fn()])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        states: [
          {
            value: 'madhya-pradesh',
            label: 'Madhya Pradesh',
            tenantId: 10,
            tenantCode: 'mp',
          },
        ],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock)
      .mockReturnValueOnce({
        data: {
          data: [
            {
              id: 101,
              title: 'Madhya Pradesh',
              lgdCode: 10,
            },
          ],
        },
      })
      .mockReturnValueOnce({
        data: {
          data: [
            {
              id: 201,
              title: 'Bhopal Zone',
              lgdCode: 601,
            },
          ],
        },
      })
      .mockReturnValue({ data: undefined })
    ;(useTenantBoundariesQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 10,
        stateCode: 'MP',
        childBoundaryCount: 1,
        childRegions: [
          {
            childDepartmentId: 110,
            childDepartmentTitle: 'Child Region Title',
            averageSchemeRegularity: 0.78,
            readingSubmissionRate: 0.86,
            averagePerformanceScore: 0.64,
          },
        ],
      },
    })
    ;(useTenantBoundaryGeoJsonQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 10,
        stateCode: 'MP',
        childBoundaryCount: 1,
        childRegionCount: 1,
        parsedParentBoundaryGeoJson: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [2, 0],
              [2, 2],
              [0, 2],
              [0, 0],
            ],
          ],
        },
        childRegions: [
          {
            departmentId: 110,
            title: 'Child Region Title',
            parsedBoundaryGeoJson: {
              type: 'Polygon',
              coordinates: [
                [
                  [0, 0],
                  [1, 0],
                  [1, 1],
                  [0, 1],
                  [0, 0],
                ],
              ],
            },
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(useTenantBoundariesQuery).toHaveBeenLastCalledWith({
      params: {
        tenantId: 10,
        parentDepartmentId: 201,
        startDate: expect.any(String),
        endDate: expect.any(String),
      },
      enabled: true,
    })

    const mapProps = getLatestIndiaMapChartProps<{
      data: Array<{ name: string; boundaryGeoJson?: unknown; regularity: number; quantity: number }>
      mapName: string
      onStateClick?: unknown
    }>()

    expect(mapProps.mapName).toBe('tenant-boundary-department-201')
    expect(mapProps.onStateClick).toEqual(expect.any(Function))
    expect(mapProps.data).toEqual([
      expect.objectContaining({
        name: 'Child Region Title',
        regularity: 78,
        boundaryGeoJson: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
              [0, 0],
            ],
          ],
        },
      }),
    ])
  })

  it('passes map loading state while national boundary geojson is still loading', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    ;(useNationalDashboardBoundariesQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
    })

    renderWithProviders(<CentralDashboard />)

    const mapProps = getLatestIndiaMapChartProps<{
      isLoading: boolean
    }>()

    expect(mapProps.isLoading).toBe(true)
  })

  it('passes map loading state while tenant boundary geojson is still loading', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'madhya-pradesh' })
    mockUseSearchParams.mockReturnValue([new URLSearchParams('departmentZone=201'), jest.fn()])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        states: [
          {
            value: 'madhya-pradesh',
            label: 'Madhya Pradesh',
            tenantId: 10,
            tenantCode: 'mp',
          },
        ],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock)
      .mockReturnValueOnce({
        data: {
          data: [
            {
              id: 101,
              title: 'Madhya Pradesh',
              lgdCode: 10,
            },
          ],
        },
      })
      .mockReturnValueOnce({
        data: {
          data: [
            {
              id: 201,
              title: 'Bhopal Zone',
              lgdCode: 601,
            },
          ],
        },
      })
      .mockReturnValue({ data: undefined })
    ;(useTenantBoundariesQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
    })
    ;(useTenantBoundaryGeoJsonQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
    })

    renderWithProviders(<CentralDashboard />)

    const mapProps = getLatestIndiaMapChartProps<{
      isLoading: boolean
    }>()

    expect(mapProps.isLoading).toBe(true)
  })

  it('does not fall back to the India map for filtered LGD selections', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        states: [
          {
            value: 'assam',
            label: 'Assam',
            tenantId: 17,
            tenantCode: 'AS',
          },
        ],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [
          {
            id: 101,
            title: 'Assam',
            lgdCode: 18,
          },
        ],
      },
    })
    ;(useTenantBoundariesQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 17,
        stateCode: 'AS',
        childBoundaryCount: 1,
        childRegions: [
          {
            childLgdId: 201,
            childLgdTitle: 'Kamrup',
            averageSchemeRegularity: 0.78,
          },
        ],
      },
    })
    ;(useTenantBoundaryGeoJsonQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 17,
        stateCode: 'AS',
        childBoundaryCount: 1,
        childRegionCount: 1,
        parsedParentBoundaryGeoJson: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [2, 0],
              [2, 2],
              [0, 2],
              [0, 0],
            ],
          ],
        },
        childRegions: [
          {
            lgdId: 201,
            title: 'Kamrup',
            parsedBoundaryGeoJson: {
              type: 'Polygon',
              coordinates: [
                [
                  [0, 0],
                  [1, 0],
                  [1, 1],
                  [0, 1],
                  [0, 0],
                ],
              ],
            },
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(useTenantBoundariesQuery).toHaveBeenLastCalledWith({
      params: {
        tenantId: 17,
        parentLgdId: 101,
        startDate: expect.any(String),
        endDate: expect.any(String),
      },
      enabled: true,
    })

    const mapProps = getLatestIndiaMapChartProps<{
      data: Array<{ name: string; boundaryGeoJson?: unknown; regularity: number }>
      mapName: string
      onStateClick?: unknown
    }>()

    expect(mapProps.mapName).toBe('tenant-boundary-lgd-101')
    expect(mapProps.onStateClick).toEqual(expect.any(Function))
    expect(mapProps.data).toEqual([
      expect.objectContaining({
        name: 'Kamrup',
        regularity: 78,
        boundaryGeoJson: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
              [0, 0],
            ],
          ],
        },
      }),
    ])
  })

  it('drills down department regions when a department map region is clicked', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'madhya-pradesh' })
    mockUseSearchParams.mockReturnValue([new URLSearchParams('departmentZone=201'), jest.fn()])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        states: [
          {
            value: 'madhya-pradesh',
            label: 'Madhya Pradesh',
            tenantId: 10,
            tenantCode: 'MP',
          },
        ],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock)
      .mockReturnValueOnce({
        data: {
          data: [
            {
              id: 101,
              title: 'Madhya Pradesh',
              lgdCode: 10,
            },
          ],
        },
      })
      .mockReturnValueOnce({
        data: {
          data: [
            {
              id: 201,
              title: 'Bhopal Zone',
              lgdCode: 601,
            },
          ],
        },
      })
      .mockReturnValueOnce({
        data: {
          data: [
            {
              id: 310,
              title: 'Huzur Division',
              lgdCode: 910,
            },
          ],
        },
      })
      .mockReturnValue({ data: undefined })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        childAverageWaterSupplied: [
          {
            parentDepartmentId: 201,
            childDepartmentId: 310,
            childDepartmentTitle: 'Huzur Division',
            averageWaterSuppliedInMl: 4,
            averageWaterSuppliedInLpcd: 55,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        childAverageSchemeRegularity: [
          {
            parentDepartmentId: 201,
            childDepartmentId: 310,
            childDepartmentTitle: 'Huzur Division',
            averageRegularityPercentage: 63,
          },
        ],
      },
    })
    ;(useTenantBoundariesQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 10,
        stateCode: 'MP',
        childBoundaryCount: 1,
        childRegions: [
          {
            childDepartmentId: 310,
            childDepartmentTitle: 'Huzur Division',
            averageSchemeRegularity: 0.63,
            boundaryGeoJson: {
              type: 'Polygon',
              coordinates: [
                [
                  [0, 0],
                  [1, 0],
                  [1, 1],
                  [0, 1],
                  [0, 0],
                ],
              ],
            },
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const mapProps = getLatestIndiaMapChartProps<{
      onStateClick: (stateId: string, stateName: string) => void
    }>()

    act(() => {
      mapProps.onStateClick('310', 'Huzur Division')
    })

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/mp',
      search: '?departmentZone=201&departmentCircle=310%3A310%3Ahuzur-division',
    })
  })

  it('drills from department division rows into subdivision without resetting to circle', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams(
        'departmentZone=201:201:barak-valley-zone&departmentCircle=310:310:cachar-circle&departmentDivision=400:400:silchar-ii-division'
      ),
      jest.fn(),
    ])
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        states: [
          {
            value: 'assam',
            label: 'Assam',
            tenantId: 17,
            tenantCode: 'AS',
          },
        ],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args?: unknown) => {
      const parentId = (args as { parentId?: number } | undefined)?.parentId

      if (parentId === undefined) {
        return {
          data: {
            data: [{ id: 501, title: 'Assam' }],
          },
        }
      }

      if (parentId === 501) {
        return {
          data: {
            data: [{ id: 201, title: 'Barak Valley Zone' }],
          },
        }
      }

      if (parentId === 201) {
        return {
          data: {
            data: [{ id: 310, title: 'Cachar Circle' }],
          },
        }
      }

      if (parentId === 310) {
        return {
          data: {
            data: [{ id: 400, title: 'Silchar Ii Division' }],
          },
        }
      }

      if (parentId === 400) {
        return {
          data: {
            data: [{ id: 489, title: 'Lakhipur' }],
          },
        }
      }

      return { data: undefined }
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        childAverageWaterSupplied: [
          {
            parentDepartmentId: 400,
            childDepartmentId: 489,
            childDepartmentTitle: 'Lakhipur',
            averageWaterSuppliedInMl: 0.9,
            averageWaterSuppliedInLpcd: 1.2,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        childAverageSchemeRegularity: [
          {
            parentDepartmentId: 400,
            childDepartmentId: 489,
            childDepartmentTitle: 'Lakhipur',
            averageRegularityPercentage: 83.3,
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    const tableProps = mockOverallPerformanceTable.mock.calls.at(-1)?.[0] as {
      onRowClick: (row: { id: string; name: string }) => void
    }

    mockNavigate.mockClear()

    act(() => {
      tableProps.onRowClick({ id: '489', name: 'Lakhipur' })
    })

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/as',
      search:
        '?departmentZone=201%3A201%3Abarak-valley-zone&departmentCircle=310%3A310%3Acachar-circle&departmentDivision=400%3A400%3Asilchar-ii-division&departmentSubdivision=489%3A489%3Alakhipur',
    })
  })

  it('uses the resolved root location id when the root location response omits lgdCode', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: mockDashboardData,
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        states: [
          {
            value: 'assam',
            label: 'Assam',
            tenantId: 17,
            tenantCode: 'AS',
          },
        ],
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
      data: {
        data: [
          {
            id: 1,
            title: 'Assam',
          },
        ],
      },
    })

    renderWithProviders(<CentralDashboard />)

    expect(useAverageWaterSupplyPerRegionQuery).toHaveBeenCalledWith({
      params: {
        tenantId: 17,
        parentLgdId: 1,
        scope: 'child',
        startDate: expect.any(String),
        endDate: expect.any(String),
      },
      enabled: true,
    })
  })

  it('uses loaded departmental labels when tenant boundary regions are unnamed', () => {
    ;(useDashboardData as jest.Mock).mockReturnValue({
      data: {
        ...mockDashboardData,
        mapData: [
          {
            id: 'region-1',
            name: 'Region 1',
            coverage: 65,
            regularity: 72,
            continuity: 0,
            quantity: 54,
            compositeScore: 64,
            status: 'needs-attention',
          },
          {
            id: 'region-2',
            name: 'Region 2',
            coverage: 60,
            regularity: 70,
            continuity: 0,
            quantity: 50,
            compositeScore: 60,
            status: 'needs-attention',
          },
        ],
      },
      isLoading: false,
      error: null,
    })
    mockUseParams.mockReturnValue({ stateSlug: 'assam' })
    ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
      data: {
        states: [
          {
            value: 'assam',
            label: 'Assam',
            tenantId: 17,
            tenantCode: 'AS',
          },
        ],
      },
    })
    ;(useLocationHierarchyQuery as jest.Mock).mockReturnValue({
      data: {
        data: {
          levels: [
            { level: 1, levelName: [{ title: 'State' }] },
            { level: 2, levelName: [{ title: 'Zone' }] },
            { level: 3, levelName: [{ title: 'Circle' }] },
            { level: 4, levelName: [{ title: 'Division' }] },
            { level: 5, levelName: [{ title: 'Sub Division' }] },
          ],
        },
      },
    })
    ;(useLocationChildrenQuery as jest.Mock).mockImplementation((args: unknown) => {
      const { parentId } = (args ?? {}) as { parentId?: number }

      if (parentId === undefined) {
        return {
          data: {
            data: [{ id: 501, title: 'Assam' }],
          },
        }
      }

      if (parentId === 501) {
        return {
          data: {
            data: [
              { id: 601, title: 'North Assam Zone' },
              { id: 602, title: 'Lower Assam Zone' },
            ],
          },
        }
      }

      return { data: undefined }
    })
    ;(useTenantBoundariesQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 17,
        stateCode: 'AS',
        childBoundaryCount: 2,
        childRegions: [
          {
            childDepartmentId: 601,
            averageSchemeRegularity: 0.78,
            readingSubmissionRate: 0.86,
            averagePerformanceScore: 0.64,
            boundaryGeoJson: {
              type: 'Polygon',
              coordinates: [
                [
                  [0, 0],
                  [1, 0],
                  [1, 1],
                  [0, 1],
                  [0, 0],
                ],
              ],
            },
          },
          {
            childDepartmentId: 602,
            averageSchemeRegularity: 0.8,
            readingSubmissionRate: 0.88,
            averagePerformanceScore: 0.66,
            boundaryGeoJson: {
              type: 'Polygon',
              coordinates: [
                [
                  [2, 2],
                  [3, 2],
                  [3, 3],
                  [2, 3],
                  [2, 2],
                ],
              ],
            },
          },
        ],
      },
    })
    ;(useAverageWaterSupplyPerRegionQuery as jest.Mock).mockReturnValue({
      data: {
        tenantId: 17,
        stateCode: 'AS',
        parentLgdLevel: 0,
        parentDepartmentLevel: 1,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 2,
        childRegionCount: 2,
        schemes: [],
        childRegions: [
          {
            departmentId: 601,
            title: 'North Assam Zone',
            totalAchievedFhtcCount: 100,
            totalWaterSuppliedLiters: 0,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
          {
            departmentId: 602,
            title: 'Lower Assam Zone',
            totalAchievedFhtcCount: 100,
            totalWaterSuppliedLiters: 318_000,
            schemeCount: 1,
            avgWaterSupplyPerScheme: 0,
          },
        ],
      },
    })
    ;(useAverageSchemeRegularityQuery as jest.Mock).mockReturnValue({
      data: {
        lgdId: 0,
        parentDepartmentId: 501,
        parentLgdLevel: 0,
        parentDepartmentLevel: 1,
        scope: 'child',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 2,
        totalSupplyDays: 0,
        averageRegularity: 0,
        childRegionCount: 2,
        childRegions: [
          {
            departmentId: 601,
            title: 'North Assam Zone',
            schemeCount: 1,
            totalSupplyDays: 4.5,
            regularSchemeCount: 1,
            averageRegularity: 0,
          },
          {
            departmentId: 602,
            title: 'Lower Assam Zone',
            schemeCount: 1,
            totalSupplyDays: 4.5,
            regularSchemeCount: 1,
            averageRegularity: 0,
          },
        ],
      },
    })
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({
        filterTabIndex: 1,
      })
    )

    renderWithProviders(<CentralDashboard />)

    const mapProps = getLatestIndiaMapChartProps<{
      data: Array<{ name: string }>
    }>()

    expect(mapProps.data.map((item) => item.name)).toEqual(['North Assam Zone', 'Lower Assam Zone'])
    expect(mapProps.data).toEqual([
      expect.objectContaining({
        name: 'North Assam Zone',
        quantity: -1,
        regularity: 100,
      }),
      expect.objectContaining({
        name: 'Lower Assam Zone',
        quantity: -1,
        regularity: 100,
      }),
    ])
  })

  describe('layout', () => {
    const showAssamState = () => {
      ;(useDashboardData as jest.Mock).mockReturnValue({
        data: mockDashboardData,
        isLoading: false,
        error: null,
      })
      mockUseParams.mockReturnValue({ stateSlug: 'assam' })
      ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
        data: {
          totalStatesCount: 1,
          states: [{ value: 'assam', label: 'Assam', tenantId: 18, tenantCode: 'AS' }],
        },
      })
    }

    const showAssamStateWithParent = () => {
      showAssamState()
      ;(useLocationChildrenQuery as jest.Mock).mockReturnValue({
        data: { data: [{ id: 1, lgdCode: 101, title: 'Assam' }] },
      })
    }

    /** The selected tenant's analytics queries, each gated on the data its layout's widgets read. */
    const TENANT_QUERY_HOOKS = {
      useAverageSchemeRegularityQuery,
      useAverageWaterSupplyPerRegionQuery,
      useContinuousSchemesQuery,
      useCriticalSchemesQuery,
      useOutageReasonsPeriodicQuery,
      useOutageReasonsQuery,
      useReadingSubmissionRateQuery,
      useSchemePerformanceQuery,
      useSchemeRegularityPeriodicQuery,
      useSubmissionStatusQuery,
      useTenantBoundariesQuery,
      useTenantBoundaryGeoJsonQuery,
      useWaterQuantityPeriodicQuery,
      useWaterQuantityRegionWiseQuery,
    }

    /** The tenant query hooks that were asked to start. */
    const readStartedTenantQueries = () =>
      Object.entries(TENANT_QUERY_HOOKS)
        .filter(([, hook]) =>
          (hook as jest.Mock).mock.calls.some(
            ([options]) => (options as { enabled?: boolean }).enabled
          )
        )
        .map(([name]) => name)

    /** The stubbed widgets in each row, left to right. */
    const readRowWidgets = () =>
      screen
        .getAllByTestId('dashboard-row')
        .map((row) =>
          Array.from(row.querySelectorAll('[data-testid^="widget-"]'), (widget) =>
            widget.getAttribute('data-testid')
          )
        )

    it('shows a spinner, and no widget, while the tenant config loads', () => {
      showAssamState()
      ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({
        data: undefined,
        isPending: true,
        isLoading: true,
        isFetching: true,
      })

      renderWithProviders(<CentralDashboard />)

      expect(screen.getByTestId('dashboard-filters')).toBeTruthy()
      expect(screen.getByText('Loading...')).toBeTruthy()
      expect(screen.queryAllByTestId('dashboard-row')).toHaveLength(0)
      expect(mockKPICard).not.toHaveBeenCalled()
    })

    it('starts no tenant analytics query while the tenant config loads', () => {
      showAssamStateWithParent()
      ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({
        data: undefined,
        isPending: true,
        isLoading: true,
        isFetching: true,
      })

      renderWithProviders(<CentralDashboard />)

      expect(readStartedTenantQueries()).toEqual([])
    })

    it("starts only the analytics queries of the tenant layout's widgets", () => {
      showAssamStateWithParent()
      ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({
        data: {
          dashboardLayout: normalizeDashboardLayout(
            {
              version: 1,
              levels: {
                LGD_1: {
                  rows: [
                    {
                      columns: 2,
                      widgets: [
                        { type: 'SUPPLY_OUTAGE_DISTRIBUTION' },
                        { type: 'READING_SUBMISSION_STATUS' },
                      ],
                    },
                  ],
                },
              },
            },
            18
          ),
        },
        isLoading: false,
        isFetching: false,
      })

      renderWithProviders(<CentralDashboard />)

      expect(readStartedTenantQueries()).toEqual([
        'useOutageReasonsPeriodicQuery',
        'useOutageReasonsQuery',
        'useSubmissionStatusQuery',
      ])
    })

    it('draws only the KPI tiles the tenant layout chooses, in its order', () => {
      showAssamState()
      ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({
        data: {
          dashboardLayout: normalizeDashboardLayout(
            {
              version: 1,
              levels: {
                LGD_1: {
                  rows: [
                    {
                      columns: 1,
                      widgets: [
                        { type: 'KPI_SUMMARY', options: { kpis: ['REGULARITY', 'QUANTITY_LPCD'] } },
                      ],
                    },
                  ],
                },
              },
            },
            18
          ),
        },
        isLoading: false,
        isFetching: false,
      })

      renderWithProviders(<CentralDashboard />)

      expect(screen.getAllByTestId('kpi-card')).toHaveLength(2)
      expect(
        mockKPICard.mock.calls.slice(-2).map((call) => (call[0] as { title: string }).title)
      ).toEqual(['Regularity', 'Quantity in LPCD'])
    })

    it('shows a spinner while the tenant list is pending at a tenant URL, even if paused offline', () => {
      showAssamState()
      // A first request paused offline is pending without fetching, so `isLoading` is false.
      ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
        data: undefined,
        isPending: true,
        isLoading: false,
      })

      renderWithProviders(<CentralDashboard />)

      expect(screen.getByText('Loading...')).toBeTruthy()
      expect(screen.queryAllByTestId('dashboard-row')).toHaveLength(0)
    })

    it('draws the built-in layout when the tenant list fails to load at a tenant URL', () => {
      showAssamState()
      ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
        data: undefined,
        isPending: false,
        isLoading: false,
        isError: true,
      })

      renderWithProviders(<CentralDashboard />)

      expect(getLatestLayoutProps().layout).toEqual({
        levelKey: 'LGD_1',
        rows: DEFAULT_LAYOUTS.LGD_1,
        source: 'builtIn',
      })
      expect(screen.getAllByTestId('dashboard-row')).toHaveLength(DEFAULT_LAYOUTS.LGD_1.length)
    })

    it('draws the built-in layout when the tenant config fails to load', () => {
      showAssamState()
      ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({
        data: undefined,
        isLoading: false,
        isFetching: false,
        isError: true,
      })

      renderWithProviders(<CentralDashboard />)

      expect(getLatestLayoutProps().layout).toEqual({
        levelKey: 'LGD_1',
        rows: DEFAULT_LAYOUTS.LGD_1,
        source: 'builtIn',
      })
      expect(screen.getAllByTestId('dashboard-row')).toHaveLength(DEFAULT_LAYOUTS.LGD_1.length)
      expect(screen.getAllByTestId('kpi-card').length).toBeGreaterThan(0)
    })

    it("draws the tenant's rows in order and in their columns, skipping an unknown widget", () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
      showAssamState()
      ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({
        data: {
          dashboardLayout: normalizeDashboardLayout(
            {
              version: 1,
              levels: {
                LGD_1: {
                  rows: [
                    {
                      columns: 2,
                      widgets: [
                        { type: 'QUANTITY_PERFORMANCE' },
                        { type: 'REGULARITY_PERFORMANCE' },
                      ],
                    },
                    {
                      columns: 3,
                      widgets: [
                        { type: 'READING_SUBMISSION_RATE' },
                        { type: 'NOT_A_WIDGET' },
                        { type: 'SCHEME_STATUS' },
                      ],
                    },
                  ],
                },
              },
            },
            18
          ),
        },
        isLoading: false,
        isFetching: false,
      })

      renderWithProviders(<CentralDashboard />)

      expect(readRowWidgets()).toEqual([
        ['widget-QUANTITY_PERFORMANCE', 'widget-REGULARITY_PERFORMANCE'],
        ['widget-READING_SUBMISSION_RATE', 'widget-SCHEME_STATUS'],
      ])
      expect(getLatestLayoutProps().layout.rows.map(({ columns }) => columns)).toEqual([2, 3])
      expect(mockKPICard).not.toHaveBeenCalled()
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('NOT_A_WIDGET'))
      warnSpy.mockRestore()
    })
  })

  describe('single-tenant mode with singleTenantOverride', () => {
    it('should use singleTenantOverride to select tenant without URL slug', () => {
      // In single-tenant mode at /, the dashboard has no stateSlug from URL
      // but receives singleTenantOverride with the pre-selected tenant
      mockUseParams.mockReturnValue({}) // No stateSlug in URL (at /)
      ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
        data: {
          totalStatesCount: 2,
          states: [
            { value: 'maharashtra', label: 'Maharashtra', tenantId: 1, tenantCode: 'MH' },
            { value: 'karnataka', label: 'Karnataka', tenantId: 2, tenantCode: 'KA' },
          ],
        },
        isLoading: false,
        isError: false,
      })
      ;(useDashboardData as jest.Mock).mockReturnValue({
        data: null,
        isLoading: false,
        isError: false,
      })
      ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({
        data: null,
        isLoading: false,
        isError: false,
      })

      // All other queries return empty/default data to avoid deep test complexity
      ;[
        useLocationChildrenQuery,
        useDistrictSchemeBlockLookupQuery,
        useLocationHierarchyQuery,
        useAverageWaterSupplyPerRegionQuery,
        useAverageSchemeRegularityQuery,
        useNationalDashboardQuery,
        useNationalDashboardBoundariesQuery,
        useNationalSchemeRegularityPeriodicQuery,
        useOutageReasonsPeriodicQuery,
        useOutageReasonsQuery,
        useReadingComplianceQuery,
        useReadingSubmissionRateQuery,
        useSchemeRegularityPeriodicQuery,
        useSchemePerformanceQuery,
        useSubmissionStatusQuery,
        useWaterQuantityPeriodicQuery,
        useWaterQuantityRegionWiseQuery,
        useTenantBoundariesQuery,
      ].forEach((hook) => {
        ;(hook as jest.Mock).mockReturnValue({
          data: null,
          isLoading: false,
          isError: false,
        })
      })

      const singleTenantOverride = {
        value: 'maharashtra',
        label: 'Maharashtra',
        tenantId: 1,
        tenantCode: 'MH',
      }

      renderWithProviders(<CentralDashboard singleTenantOverride={singleTenantOverride} />)

      // Verify the dashboard rendered (component exists)
      expect(screen.getByTestId('dashboard-filters')).toBeTruthy()

      // Verify the override was used by checking that the tenant filters are initialized
      // (This would have been empty string if selectedState was derived from empty stateSlug)
      const filterProps = getLatestDashboardFilterProps<{ selectedState: string }>()
      expect(filterProps.selectedState).toBe('maharashtra')
      expect(useTenantPublicConfigQuery).toHaveBeenCalledWith({
        tenantId: singleTenantOverride.tenantId,
        enabled: true,
      })
    })

    it('restores saved child filters into the URL when single-tenant dashboard opens at root', () => {
      mockUseParams.mockReturnValue({})
      window.localStorage.setItem(
        'central-dashboard-filters',
        JSON.stringify({
          selectedState: 'maharashtra',
          selectedDistrict: '11:111:pune',
          selectedBlock: '22:222:mulshi',
        })
      )
      ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
        data: {
          totalStatesCount: 1,
          states: [{ value: 'maharashtra', label: 'Maharashtra', tenantId: 1, tenantCode: 'MH' }],
        },
        isLoading: false,
        isError: false,
      })
      ;(useDashboardData as jest.Mock).mockReturnValue({
        data: null,
        isLoading: false,
        isError: false,
      })
      ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({
        data: null,
        isLoading: false,
        isError: false,
      })

      const singleTenantOverride = {
        value: 'maharashtra',
        label: 'Maharashtra',
        tenantId: 1,
        tenantCode: 'MH',
      }

      renderWithProviders(<CentralDashboard singleTenantOverride={singleTenantOverride} />)

      expect(mockNavigate).not.toHaveBeenCalled()
      const storedFilters = JSON.parse(
        window.localStorage.getItem('central-dashboard-filters') ?? '{}'
      ) as { selectedBlock?: string }
      expect(storedFilters.selectedBlock).toEqual('')
    })

    it('keeps single-tenant departmental state locked when a root clear is requested', () => {
      mockUseParams.mockReturnValue({})
      ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
        data: {
          totalStatesCount: 1,
          states: [{ value: 'maharashtra', label: 'Maharashtra', tenantId: 1, tenantCode: 'MH' }],
        },
        isLoading: false,
        isError: false,
      })
      ;(useDashboardData as jest.Mock).mockReturnValue({
        data: null,
        isLoading: false,
        isError: false,
      })
      ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({
        data: null,
        isLoading: false,
        isError: false,
      })

      const singleTenantOverride = {
        value: 'maharashtra',
        label: 'Maharashtra',
        tenantId: 1,
        tenantCode: 'MH',
      }

      renderWithProviders(<CentralDashboard singleTenantOverride={singleTenantOverride} />)

      const filterProps = getLatestDashboardFilterProps<{
        selectedState: string
        onDepartmentStateChange: (value: string) => void
      }>()
      act(() => {
        filterProps.onDepartmentStateChange('')
      })

      expect(filterProps.selectedState).toBe('maharashtra')
      expect(mockNavigate).toHaveBeenCalledWith({
        pathname: '/',
        search: '',
      })
    })

    it('should keep selectedState empty when no URL state and no singleTenantOverride', () => {
      mockUseParams.mockReturnValue({})
      ;(useLocationSearchQuery as jest.Mock).mockReturnValue({
        data: {
          totalStatesCount: 1,
          states: [{ value: 'maharashtra', label: 'Maharashtra', tenantId: 1, tenantCode: 'MH' }],
        },
        isLoading: false,
        isError: false,
      })
      ;(useDashboardData as jest.Mock).mockReturnValue({
        data: null,
        isLoading: false,
        isError: false,
      })
      ;(useTenantPublicConfigQuery as jest.Mock).mockReturnValue({
        data: null,
        isLoading: false,
        isError: false,
      })

      renderWithProviders(<CentralDashboard />)

      const filterProps = getLatestDashboardFilterProps<{ selectedState: string }>()
      expect(filterProps.selectedState).toBe('')
    })
  })
})
