/**
 * Layout oracle for the public dashboard.
 *
 * Captures what each dashboard level draws today — rows, the widget titles in each row, the
 * view-by labels, the scheme table's columns and the chart axis/entity labels — so the move to
 * configurable layouts can prove it changes none of it. Charts, filters and data hooks are
 * mocked; the screens, cards and tables render for real.
 *
 * `showOutageCharts` is the only seam that knows how the outage charts are switched on; the
 * expected views must not change when it does.
 */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import type { ComponentProps } from 'react'
import { screen, within } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { TenantPublicConfig } from '../services/api/dashboard-api'
import { normalizeDashboardLayout } from '../services/api/normalizers/dashboard-layout-normalizer'
import type { DashboardData, SchemePerformanceResponse, StateUtOption } from '../types'
import withOutageChartsLayout from '../utils/dashboard-layout/__fixtures__/with-outage-charts-layout.json'
import type { PerformanceChartCard } from './screens/performance-chart-card'
import { CentralDashboard } from './central-dashboard'

type PerformanceChartCardProps = ComponentProps<typeof PerformanceChartCard>
type MockRoute = { stateSlug?: string; search: string }

const mockRoute: MockRoute = { search: '' }
let mockTenantPublicConfig: Pick<TenantPublicConfig, 'dashboardLayout'> | undefined
const mockPerformanceChartCard = jest.fn((_props: PerformanceChartCardProps) => undefined)
const mockIdleQuery = () => ({
  data: undefined,
  isLoading: false,
  isFetching: false,
  isError: false,
  error: null,
})

const ASSAM: StateUtOption = {
  value: 'assam',
  label: 'Assam',
  tenantId: 18,
  tenantCode: 'AS',
  status: 'ACTIVE',
}

const mockSchemePerformance: SchemePerformanceResponse = {
  parentLgdId: 1,
  parentDepartmentId: 0,
  parentLgdCName: 'state',
  parentDepartmentCName: '',
  parentLgdTitle: 'Assam',
  parentDepartmentTitle: '',
  startDate: '2026-03-14',
  endDate: '2026-03-14',
  daysInRange: 1,
  workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
  operatingStatusCounts: [{ code: 1, label: 'Operative', count: 1 }],
  totalCount: 1,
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
      immediateParentLgdTitle: 'Lakhimpur',
      immediateParentDepartmentId: 601,
      immediateParentDepartmentCName: 'zone',
      immediateParentDepartmentTitle: 'Zone A',
    },
  ],
}

const mockDashboardData: DashboardData = {
  level: 'central',
  kpis: { totalSchemes: 0, totalRuralHouseholds: 0, functionalTapConnections: 0 },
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
}

jest.mock('react-router-dom', () => ({
  ...jest.requireActual<typeof import('react-router-dom')>('react-router-dom'),
  useNavigate: () => jest.fn(),
  useParams: () => ({ stateSlug: mockRoute.stateSlug }),
  useSearchParams: () => [new URLSearchParams(mockRoute.search), jest.fn()],
  useLocation: () => ({
    pathname: mockRoute.stateSlug ? `/${mockRoute.stateSlug}` : '/',
    search: mockRoute.search ? `?${mockRoute.search}` : '',
    hash: '',
    state: null,
  }),
}))

jest.mock('../hooks/use-dashboard-data', () => ({
  useDashboardData: () => ({ data: mockDashboardData, isLoading: false, error: null }),
}))

jest.mock('../services/query/use-location-search-query', () => ({
  useLocationSearchQuery: () => ({ data: { totalStatesCount: 1, states: [ASSAM] } }),
}))

jest.mock('../services/query/use-location-children-query', () => ({
  // Only the root (state) lookup answers; deeper levels resolve from the URL's stable values.
  useLocationChildrenQuery: ({ parentId, enabled }: { parentId?: number; enabled?: boolean }) =>
    enabled && parentId === undefined
      ? { data: { data: [{ id: 1, lgdCode: 101, title: 'Assam' }] } }
      : { data: undefined },
}))

jest.mock('../services/query/use-onboarded-regions-query', () => ({
  useOnboardedRegionsQuery: () => ({
    data: {
      tenantId: 0,
      parentLgdId: null,
      parentDepartmentId: null,
      phasedRollout: false,
      onboardedChildIds: null,
    },
  }),
}))

jest.mock('../services/query/use-scheme-performance-query', () => ({
  useSchemePerformanceQuery: ({ enabled }: { enabled?: boolean }) => ({
    ...mockIdleQuery(),
    data: enabled ? mockSchemePerformance : undefined,
  }),
  useSchemePerformanceDownloadMutation: () => ({ mutate: jest.fn(), isPending: false }),
}))

jest.mock('../services/query/use-tenant-public-config-query', () => ({
  useTenantPublicConfigQuery: ({ enabled }: { enabled?: boolean }) => ({
    ...mockIdleQuery(),
    data: enabled ? mockTenantPublicConfig : undefined,
  }),
}))

jest.mock('../services/query/use-average-scheme-regularity-query', () => ({
  useAverageSchemeRegularityQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-average-water-supply-per-region-query', () => ({
  useAverageWaterSupplyPerRegionQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-continuous-schemes-query', () => ({
  useContinuousSchemesQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-critical-schemes-query', () => ({
  useCriticalSchemesQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-district-scheme-block-lookup-query', () => ({
  useDistrictSchemeBlockLookupQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-location-hierarchy-query', () => ({
  useLocationHierarchyQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-national-dashboard-boundaries-query', () => ({
  useNationalDashboardBoundariesQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-national-dashboard-query', () => ({
  useNationalDashboardQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-national-scheme-regularity-periodic-query', () => ({
  useNationalSchemeRegularityPeriodicQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-outage-reasons-periodic-query', () => ({
  useOutageReasonsPeriodicQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-outage-reasons-query', () => ({
  useOutageReasonsQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-pump-operator-details-query', () => ({
  usePumpOperatorDetailsQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-reading-compliance-query', () => ({
  useReadingComplianceQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-reading-submission-rate-query', () => ({
  useReadingSubmissionRateQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-scheme-regularity-periodic-query', () => ({
  useSchemeRegularityPeriodicQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-submission-status-query', () => ({
  useSubmissionStatusQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-tenant-boundaries-query', () => ({
  useTenantBoundariesQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-tenant-boundary-geojson-query', () => ({
  useTenantBoundaryGeoJsonQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-water-quantity-periodic-query', () => ({
  useWaterQuantityPeriodicQuery: () => mockIdleQuery(),
}))
jest.mock('../services/query/use-water-quantity-region-wise-query', () => ({
  useWaterQuantityRegionWiseQuery: () => mockIdleQuery(),
}))

// The leaf's Reading Compliance section loads pump operators per scheme itself.
jest.mock('../services/api/dashboard-api', () => {
  const actual = jest.requireActual<typeof import('../services/api/dashboard-api')>(
    '../services/api/dashboard-api'
  )
  return {
    ...actual,
    dashboardApi: {
      ...actual.dashboardApi,
      getPumpOperatorsByScheme: () => new Promise(() => undefined),
    },
  }
})

jest.mock('./filters/dashboard-filters', () => ({
  DashboardFilters: () => <div data-testid="dashboard-filters" />,
}))

jest.mock('./charts', () => {
  const stub = (testId: string) => () => <div data-testid={testId} />
  return {
    AllStatesPerformanceChart: stub('all-states-performance-chart'),
    BarChart: stub('bar-chart'),
    DemandSupplyChart: stub('demand-supply-chart'),
    EChartsWrapper: stub('echarts-wrapper'),
    IndiaMapChart: stub('india-map-chart'),
    MetricPerformanceChart: stub('metric-performance-chart'),
    MonthlyTrendChart: stub('monthly-trend-chart'),
    ReadingSubmissionRateChart: stub('reading-submission-rate-chart'),
    ReadingSubmissionStatusChart: stub('reading-submission-status-chart'),
    SchemeStatusDonutChart: stub('scheme-status-donut-chart'),
    SupplyOutageDistributionChart: stub('supply-outage-distribution-chart'),
    SupplyOutageReasonsChart: stub('supply-outage-reasons-chart'),
  }
})

jest.mock('./tables', () => ({
  ...jest.requireActual<typeof import('./tables')>('./tables'),
  OverallPerformanceTable: () => <div data-testid="overall-performance-table" />,
}))

// Pass-through spy: the card renders for real; its props give the labels a chart would draw.
jest.mock('./screens/performance-chart-card', () => {
  const actual = jest.requireActual<typeof import('./screens/performance-chart-card')>(
    './screens/performance-chart-card'
  )
  return {
    PerformanceChartCard: (props: PerformanceChartCardProps) => {
      mockPerformanceChartCard(props)
      return <actual.PerformanceChartCard {...props} />
    },
  }
})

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

type LevelSetup = { route: MockRoute; storedFilterTabIndex?: number }

const LGD_DISTRICT = 'district=11:211:lakhimpur'
const LGD_BLOCK = `${LGD_DISTRICT}&block=22:322:boginadi`
const LGD_GRAM_PANCHAYAT = `${LGD_BLOCK}&gramPanchayat=33:433:bhimpara`
const DEPARTMENT_ZONE = 'departmentZone=601:601:zone-a'
const DEPARTMENT_CIRCLE = `${DEPARTMENT_ZONE}&departmentCircle=701:701:circle-a`
const DEPARTMENT_DIVISION = `${DEPARTMENT_CIRCLE}&departmentDivision=801:801:division-a`
const DEPARTMENT_SUBDIVISION = `${DEPARTMENT_DIVISION}&departmentSubdivision=901:901:subdivision-a`

const LEVELS: Record<OracleLevel, LevelSetup> = {
  NATIONAL: { route: { search: '' } },
  LGD_1: { route: { stateSlug: 'assam', search: 'tab=administrative' } },
  LGD_2: { route: { stateSlug: 'assam', search: LGD_DISTRICT } },
  LGD_3: { route: { stateSlug: 'assam', search: LGD_BLOCK } },
  LGD_4: { route: { stateSlug: 'assam', search: LGD_GRAM_PANCHAYAT } },
  LGD_5: { route: { stateSlug: 'assam', search: `${LGD_GRAM_PANCHAYAT}&village=44:544:rampur` } },
  // The departmental state level has no URL parameter: the tab comes from the saved filters.
  DEPARTMENT_1: { route: { stateSlug: 'assam', search: '' }, storedFilterTabIndex: 1 },
  DEPARTMENT_2: { route: { stateSlug: 'assam', search: DEPARTMENT_ZONE } },
  DEPARTMENT_3: { route: { stateSlug: 'assam', search: DEPARTMENT_CIRCLE } },
  DEPARTMENT_4: { route: { stateSlug: 'assam', search: DEPARTMENT_DIVISION } },
  DEPARTMENT_5: { route: { stateSlug: 'assam', search: DEPARTMENT_SUBDIVISION } },
  DEPARTMENT_6: {
    route: {
      stateSlug: 'assam',
      search: `${DEPARTMENT_SUBDIVISION}&departmentVillage=951:951:village-a`,
    },
  },
}

const DEFAULT_APP_CONFIG = window.APP_CONFIG

const WITH_OUTAGE_CHARTS = normalizeDashboardLayout(withOutageChartsLayout, 18)
// The shared document stops at level 5, the deepest level a tenant has today; level 6 draws the
// same leaf screen as level 5.
const WITH_OUTAGE_CHARTS_TO_LEVEL_6 = WITH_OUTAGE_CHARTS && {
  ...WITH_OUTAGE_CHARTS,
  levels: { ...WITH_OUTAGE_CHARTS.levels, DEPARTMENT_6: WITH_OUTAGE_CHARTS.levels.DEPARTMENT_5 },
}

/**
 * The single place that knows how the outage charts are switched on: a deployment flag on the
 * national page, the tenant's layout (dev's `with-outage-charts-layout.json`) below it.
 */
function showOutageCharts(level: OracleLevel, isOn: boolean) {
  if (!DEFAULT_APP_CONFIG) throw new Error('src/test/setup.ts must set window.APP_CONFIG')
  window.APP_CONFIG = { ...DEFAULT_APP_CONFIG, SHOW_NATIONAL_SUPPLY_OUTAGE_CHARTS: isOn }
  mockTenantPublicConfig =
    isOn && level !== 'NATIONAL' ? { dashboardLayout: WITH_OUTAGE_CHARTS_TO_LEVEL_6 } : undefined
}

const MAP_MARKER = '[map]'
const WIDGET_TITLES = [
  'Schemes Supplying Water',
  'Quantity in MLD',
  'Quantity in LPCD',
  'Regularity',
  'Critical Schemes',
  'Performance Summary',
  'Regularity Performance',
  'Quantity Performance',
  'Supply Outage Reasons',
  'Supply Outage Distribution',
  'Reading Submission Status',
  'Reading Submission Rate',
  'Schemes by Status',
  'Schemes Performance',
  'Pump Operator Details',
  'Reading Compliance',
] as const

type LayoutView = {
  rows: string[][]
  viewByLabels: string[]
  schemeTableColumns: string[]
  /** Geography x-axis entity label of the Regularity and Quantity cards; null where time-only. */
  chartEntityLabels: Array<string | null>
  quantityTimeAxisLabel: string | null
}

const byDocumentOrder = (a: Element, b: Element) =>
  a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1

function readRowTitles(row: HTMLElement): string[] {
  const found: Array<{ title: string; element: Element }> = []
  for (const title of WIDGET_TITLES) {
    const [element] = within(row).queryAllByText(title)
    if (element) found.push({ title, element })
  }
  const map = within(row).queryByTestId('india-map-chart')
  if (map) found.push({ title: MAP_MARKER, element: map })
  return found.sort((a, b) => byDocumentOrder(a.element, b.element)).map(({ title }) => title)
}

function readSchemeTableColumns(rows: HTMLElement[]): string[] {
  const schemeRow = rows.find((row) => within(row).queryByText('Schemes Performance'))
  if (!schemeRow) return []
  return within(schemeRow)
    .queryAllByRole('columnheader')
    .map((header) => header.textContent?.trim() ?? '')
}

function latestCardProps(metric: 'regularity' | 'quantity') {
  const calls = mockPerformanceChartCard.mock.calls
  for (let index = calls.length - 1; index >= 0; index -= 1) {
    const [props] = calls[index]
    if (props.metric === metric) return props
  }
  return undefined
}

function readLayoutView(): LayoutView {
  const rows = screen.getAllByTestId('dashboard-row')
  const regularity = latestCardProps('regularity')
  const quantity = latestCardProps('quantity')
  const entityLabel = (props?: PerformanceChartCardProps) =>
    props && !props.hideViewBySelect ? props.entityLabel : null

  return {
    rows: rows.map(readRowTitles),
    viewByLabels: screen
      .queryAllByLabelText(/view by$/i)
      .map((element) => element.getAttribute('aria-label') ?? ''),
    schemeTableColumns: readSchemeTableColumns(rows),
    chartEntityLabels: [entityLabel(regularity), entityLabel(quantity)],
    quantityTimeAxisLabel: quantity ? (quantity.timeYAxisLabel ?? quantity.yAxisLabel) : null,
  }
}

function renderLevel(level: OracleLevel) {
  const { route, storedFilterTabIndex } = LEVELS[level]
  mockRoute.stateSlug = route.stateSlug
  mockRoute.search = route.search
  if (storedFilterTabIndex !== undefined) {
    window.localStorage.setItem(
      'central-dashboard-filters',
      JSON.stringify({ filterTabIndex: storedFilterTabIndex })
    )
  }
  renderWithProviders(<CentralDashboard />)
  return readLayoutView()
}

// ---------------------------------------------------------------------------------------------
// Expected views (captured on dev 2597c1e; see the plan's §2 table)
// ---------------------------------------------------------------------------------------------

const KPI_NATIONAL = ['Quantity in MLD', 'Quantity in LPCD', 'Regularity']
const KPI_TENANT = [
  'Schemes Supplying Water',
  'Quantity in MLD',
  'Quantity in LPCD',
  'Regularity',
  'Critical Schemes',
]
const MAP_PERFORMANCE = [MAP_MARKER, 'Performance Summary']
const REGULARITY = ['Regularity Performance']
const QUANTITY = ['Quantity Performance']
const OUTAGE = ['Supply Outage Reasons', 'Supply Outage Distribution']
const SUBMISSION = ['Reading Submission Status', 'Reading Submission Rate']
const SCHEMES = ['Schemes by Status', 'Schemes Performance']
const NATIONAL_OUTAGE = ['Supply Outage Reasons', 'Reading Submission Rate']
const LEAF_SUBMISSION = ['Reading Submission Status']
const LEAF_OUTAGE_SUBMISSION = ['Supply Outage Reasons', 'Reading Submission Status']
const READING_COMPLIANCE = ['Pump Operator Details', 'Reading Compliance']

type Flag = 'off' | 'on'
type ScreenRows = Record<Flag, string[][]>

const NATIONAL_ROWS: ScreenRows = {
  off: [KPI_NATIONAL, MAP_PERFORMANCE, REGULARITY, QUANTITY],
  on: [KPI_NATIONAL, MAP_PERFORMANCE, REGULARITY, QUANTITY, NATIONAL_OUTAGE],
}
const STATE_ROWS: ScreenRows = {
  off: [KPI_TENANT, MAP_PERFORMANCE, REGULARITY, QUANTITY, SUBMISSION],
  on: [KPI_TENANT, MAP_PERFORMANCE, REGULARITY, QUANTITY, OUTAGE, SUBMISSION],
}
const DISTRICT_ROWS: ScreenRows = {
  off: [KPI_TENANT, MAP_PERFORMANCE, REGULARITY, QUANTITY, SUBMISSION, SCHEMES],
  on: [KPI_TENANT, MAP_PERFORMANCE, REGULARITY, QUANTITY, OUTAGE, SUBMISSION, SCHEMES],
}
const BLOCK_ROWS: ScreenRows = {
  off: [KPI_TENANT, MAP_PERFORMANCE, REGULARITY, QUANTITY, SCHEMES, SUBMISSION],
  on: [KPI_TENANT, MAP_PERFORMANCE, REGULARITY, QUANTITY, OUTAGE, SCHEMES, SUBMISSION],
}
const LEAF_ROWS: ScreenRows = {
  off: [KPI_TENANT, REGULARITY, QUANTITY, LEAF_SUBMISSION, READING_COMPLIANCE],
  on: [KPI_TENANT, REGULARITY, QUANTITY, LEAF_OUTAGE_SUBMISSION, READING_COMPLIANCE],
}

// The departmental tab reuses the LGD screens, so its view-by labels name the LGD level.
const STATE_VIEW_BY = ['Regularity performance view by', 'Quantity performance view by']
const DISTRICT_VIEW_BY = [
  'District regularity performance view by',
  'District quantity performance view by',
]
const BLOCK_VIEW_BY = ['Block regularity performance view by', 'Block quantity performance view by']
const GRAM_PANCHAYAT_VIEW_BY = [
  'Gram panchayat regularity performance view by',
  'Gram panchayat quantity performance view by',
]
const schemeColumns = (areaColumn: string) => [
  'Scheme Name',
  areaColumn,
  'Reporting Rate (%)',
  'Water Supplied',
]

type ExpectedLevel = {
  rows: ScreenRows
  viewByLabels: string[]
  /** Appended to `viewByLabels` when the outage charts are on. */
  outageViewByLabel?: string
  schemeTableColumns: string[]
  chartEntityLabel: string | null
  quantityTimeAxisLabel: string
}

const leaf: ExpectedLevel = {
  rows: LEAF_ROWS,
  viewByLabels: [],
  schemeTableColumns: [],
  chartEntityLabel: null,
  quantityTimeAxisLabel: 'Quantity (Litres)',
}

const EXPECTED: Record<OracleLevel, ExpectedLevel> = {
  NATIONAL: {
    rows: NATIONAL_ROWS,
    viewByLabels: STATE_VIEW_BY,
    schemeTableColumns: [],
    chartEntityLabel: 'States/UTs',
    quantityTimeAxisLabel: 'Quantity (LPCD)',
  },
  LGD_1: {
    rows: STATE_ROWS,
    viewByLabels: STATE_VIEW_BY,
    outageViewByLabel: 'State supply outage distribution view by',
    schemeTableColumns: [],
    chartEntityLabel: 'Districts',
    quantityTimeAxisLabel: 'Quantity (Litres)',
  },
  LGD_2: {
    rows: DISTRICT_ROWS,
    viewByLabels: DISTRICT_VIEW_BY,
    outageViewByLabel: 'District supply outage distribution view by',
    schemeTableColumns: schemeColumns('Block'),
    chartEntityLabel: 'Blocks',
    quantityTimeAxisLabel: 'Quantity (Litres)',
  },
  LGD_3: {
    rows: BLOCK_ROWS,
    viewByLabels: BLOCK_VIEW_BY,
    outageViewByLabel: 'Block supply outage distribution view by',
    schemeTableColumns: schemeColumns('Gram Panchayats'),
    chartEntityLabel: 'Gram Panchayats',
    quantityTimeAxisLabel: 'Quantity (Litres)',
  },
  LGD_4: {
    rows: BLOCK_ROWS,
    viewByLabels: GRAM_PANCHAYAT_VIEW_BY,
    outageViewByLabel: 'Gram panchayat supply outage distribution view by',
    schemeTableColumns: schemeColumns('Villages'),
    chartEntityLabel: 'Villages',
    quantityTimeAxisLabel: 'Quantity (Litres)',
  },
  LGD_5: leaf,
  DEPARTMENT_1: {
    rows: STATE_ROWS,
    viewByLabels: STATE_VIEW_BY,
    outageViewByLabel: 'State supply outage distribution view by',
    schemeTableColumns: [],
    chartEntityLabel: 'Zones',
    quantityTimeAxisLabel: 'Quantity (Litres)',
  },
  DEPARTMENT_2: {
    rows: DISTRICT_ROWS,
    viewByLabels: DISTRICT_VIEW_BY,
    outageViewByLabel: 'District supply outage distribution view by',
    schemeTableColumns: schemeColumns('Block'),
    chartEntityLabel: 'Circles',
    quantityTimeAxisLabel: 'Quantity (Litres)',
  },
  DEPARTMENT_3: {
    rows: BLOCK_ROWS,
    viewByLabels: BLOCK_VIEW_BY,
    outageViewByLabel: 'Block supply outage distribution view by',
    schemeTableColumns: schemeColumns('Divisions'),
    chartEntityLabel: 'Divisions',
    quantityTimeAxisLabel: 'Quantity (Litres)',
  },
  DEPARTMENT_4: {
    rows: BLOCK_ROWS,
    viewByLabels: GRAM_PANCHAYAT_VIEW_BY,
    outageViewByLabel: 'Gram panchayat supply outage distribution view by',
    schemeTableColumns: schemeColumns('Sub Divisions'),
    chartEntityLabel: 'Sub Divisions',
    quantityTimeAxisLabel: 'Quantity (Litres)',
  },
  DEPARTMENT_5: leaf,
  DEPARTMENT_6: leaf,
}

function expectedView(level: OracleLevel, flag: Flag): LayoutView {
  const expected = EXPECTED[level]
  return {
    rows: expected.rows[flag],
    viewByLabels:
      flag === 'on' && expected.outageViewByLabel
        ? [...expected.viewByLabels, expected.outageViewByLabel]
        : expected.viewByLabels,
    schemeTableColumns: expected.schemeTableColumns,
    chartEntityLabels: [expected.chartEntityLabel, expected.chartEntityLabel],
    quantityTimeAxisLabel: expected.quantityTimeAxisLabel,
  }
}

const ALL_LEVELS = Object.keys(LEVELS) as OracleLevel[]

describe('central dashboard layout parity', () => {
  beforeEach(() => {
    window.localStorage.clear()
    mockPerformanceChartCard.mockClear()
  })

  afterEach(() => {
    window.APP_CONFIG = DEFAULT_APP_CONFIG
  })

  describe.each([
    ['off', false],
    ['on', true],
  ] as const)('with the outage charts %s', (flag, isOn) => {
    it.each(ALL_LEVELS)('%s draws its rows, labels and columns', (level) => {
      showOutageCharts(level, isOn)

      expect(renderLevel(level)).toEqual(expectedView(level, flag))
    })
  })
})
