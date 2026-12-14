import React from 'react'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { DashboardData, WaterSupplyOutageData } from '../../types'
import { VillageDashboardScreen } from './village-dashboard'

const mockMonthlyTrendChart = jest.fn((_props: unknown) => (
  <div data-testid="monthly-trend-chart" />
))
const mockSupplyOutageReasonsChart = jest.fn((_props: unknown) => (
  <div data-testid="supply-outage-reasons-chart" />
))
const mockReadingSubmissionStatusChart = jest.fn((_props: unknown) => (
  <div data-testid="reading-submission-status-chart" />
))
const mockReadingComplianceTable = jest.fn(
  (props: {
    onReachEnd?: () => void
    data?: Array<unknown>
    dateFormat?: string
    headerRight?: React.ReactNode
  }) => (
    <div>
      {props.headerRight ?? null}
      {props.data?.length ? (
        <div data-testid="reading-compliance-table" />
      ) : (
        <div>No data available</div>
      )}
      {props.onReachEnd ? (
        <button onClick={props.onReachEnd} type="button">
          Load more compliance
        </button>
      ) : null}
    </div>
  )
)
let mockUseQueriesData: Array<{ data: unknown }> = []
const mockUsePumpOperatorDetailsQuery = jest.fn<(options: unknown) => { data: unknown }>(
  (_options: unknown) => ({ data: undefined })
)
const mockUseReadingComplianceQuery = jest.fn<
  (options: unknown) => { data: unknown; isFetching?: boolean }
>((_options: unknown) => ({ data: undefined, isFetching: false }))

jest.mock('../charts', () => ({
  MonthlyTrendChart: (props: unknown) => mockMonthlyTrendChart(props),
  SupplyOutageReasonsChart: (props: unknown) => mockSupplyOutageReasonsChart(props),
  ReadingSubmissionStatusChart: (props: unknown) => mockReadingSubmissionStatusChart(props),
}))

jest.mock('../tables', () => ({
  ReadingComplianceTable: (props: unknown) =>
    mockReadingComplianceTable(
      props as {
        onReachEnd?: () => void
        data?: Array<unknown>
        dateFormat?: string
        headerRight?: React.ReactNode
      }
    ),
}))

jest.mock('@tanstack/react-query', () => ({
  ...(jest.requireActual('@tanstack/react-query') as object),
  useQueries: () => mockUseQueriesData,
}))

jest.mock('../../services/query/use-pump-operator-details-query', () => ({
  usePumpOperatorDetailsQuery: (options: unknown) => mockUsePumpOperatorDetailsQuery(options),
}))

jest.mock('../../services/query/use-reading-compliance-query', () => ({
  useReadingComplianceQuery: (options: unknown) => mockUseReadingComplianceQuery(options),
}))

const data: DashboardData = {
  level: 'village',
  kpis: {
    totalSchemes: 1,
    totalRuralHouseholds: 1,
    functionalTapConnections: 1,
  },
  mapData: [],
  demandSupply: [
    { period: 'FY20', demand: 60, supply: 67 },
    { period: 'FY21', demand: 82, supply: 74 },
    { period: 'FY22', demand: 99, supply: 109 },
  ],
  readingSubmissionStatus: [{ label: 'Complaint Submission', value: 62 }],
  readingCompliance: [],
  pumpOperators: [],
  waterSupplyOutages: [],
  topPerformers: [],
  worstPerformers: [],
  regularityData: [],
  continuityData: [],
}

const waterSupplyOutagesData: WaterSupplyOutageData[] = [
  {
    label: 'Village 1',
    electricityFailure: 1,
    pipelineLeak: 2,
    pumpFailure: 3,
    valveIssue: 4,
    sourceDrying: 5,
  },
]

const villagePumpOperatorDetails = {
  id: 4,
  schemeId: 3,
  name: 'Ajay Yadav',
  schemeName: 'Rural Water Supply 001',
  scheme: 'Rural Water Supply 001',
  stationLocation: 'Central Pumping Station',
  lastSubmission: '11-02-24, 1:00pm',
  reportingRate: '85%',
  missingSubmissionCount: '3',
  inactiveDays: '2',
}

const quantityTimeTrendData = [
  { period: '12 Mar', value: 87 },
  { period: '13 Mar', value: 91 },
]

const regularityTimeTrendData = [
  { period: '12 Mar', value: 65 },
  { period: '13 Mar', value: 72 },
]

function renderVillageDashboard({
  isQuantityTimeTrendLoading = false,
  isRegularityTimeTrendLoading = false,
}: {
  isQuantityTimeTrendLoading?: boolean
  isRegularityTimeTrendLoading?: boolean
} = {}) {
  return renderWithProviders(
    <VillageDashboardScreen
      data={data}
      villagePhotoEvidenceRows={data.readingCompliance}
      waterSupplyOutagesData={waterSupplyOutagesData}
      villagePumpOperatorDetails={villagePumpOperatorDetails}
      tenantCode="as"
      schemeId={3}
      allSchemeIds={[3]}
      quantityTimeTrendData={quantityTimeTrendData}
      regularityTimeTrendData={regularityTimeTrendData}
      isQuantityTimeTrendLoading={isQuantityTimeTrendLoading}
      isRegularityTimeTrendLoading={isRegularityTimeTrendLoading}
    />
  )
}

describe('VillageDashboardScreen', () => {
  beforeEach(() => {
    mockMonthlyTrendChart.mockClear()
    mockSupplyOutageReasonsChart.mockClear()
    mockReadingSubmissionStatusChart.mockClear()
    mockReadingComplianceTable.mockClear()
    mockUseQueriesData = []
    mockUsePumpOperatorDetailsQuery.mockReset()
    mockUseReadingComplianceQuery.mockReset()
    mockUsePumpOperatorDetailsQuery.mockReturnValue({ data: undefined })
    mockUseReadingComplianceQuery.mockReturnValue({ data: undefined, isFetching: false })
  })

  it('renders quantity and regularity using monthly trend charts', () => {
    renderVillageDashboard()

    const trendCalls = mockMonthlyTrendChart.mock.calls as Array<[Record<string, unknown>]>
    expect(trendCalls.length).toBeGreaterThanOrEqual(2)
    const trendProps = trendCalls.map(([props]) => props)
    const quantityTrend = trendProps.find((props) => props.seriesName === 'Quantity')
    const regularityTrend = trendProps.find((props) => props.seriesName === 'Regularity')
    expect(quantityTrend?.isPercent).toBeFalsy()
    expect(quantityTrend?.yAxisLabel).toBe('Quantity (Litres)')
    expect(regularityTrend?.isPercent).toBe(true)

    expect(screen.getByTestId('supply-outage-reasons-chart')).toBeTruthy()
    expect(screen.getByTestId('reading-submission-status-chart')).toBeTruthy()
    expect(screen.getByTestId('reading-compliance-table')).toBeTruthy()
  })

  it('prefers analytics trend props over legacy demandSupply data for village charts', () => {
    renderWithProviders(
      <VillageDashboardScreen
        data={data}
        villagePhotoEvidenceRows={data.readingCompliance}
        waterSupplyOutagesData={waterSupplyOutagesData}
        villagePumpOperatorDetails={villagePumpOperatorDetails}
        tenantCode="as"
        schemeId={3}
        quantityTimeTrendData={quantityTimeTrendData}
        regularityTimeTrendData={regularityTimeTrendData}
      />
    )

    const trendCalls = mockMonthlyTrendChart.mock.calls as Array<[Record<string, unknown>]>
    expect(trendCalls.length).toBeGreaterThanOrEqual(2)
    const trendProps = trendCalls.map(([props]) => props)
    const quantityTrend = trendProps.find((props) => props.seriesName === 'Quantity')
    const regularityTrend = trendProps.find((props) => props.seriesName === 'Regularity')
    expect(quantityTrend?.data).toEqual([
      expect.objectContaining({ period: '12 Mar', value: 87 }),
      expect.objectContaining({ period: '13 Mar', value: 91 }),
    ])
    expect(regularityTrend?.data).toEqual([
      expect.objectContaining({ period: '12 Mar', value: 65 }),
      expect.objectContaining({ period: '13 Mar', value: 72 }),
    ])
  })

  it('shows time scale controls for village quantity and regularity charts', () => {
    const onQuantityTimeScaleTabChange = jest.fn()
    const onRegularityTimeScaleTabChange = jest.fn()

    renderWithProviders(
      <VillageDashboardScreen
        data={data}
        villagePhotoEvidenceRows={data.readingCompliance}
        waterSupplyOutagesData={waterSupplyOutagesData}
        villagePumpOperatorDetails={villagePumpOperatorDetails}
        tenantCode="as"
        schemeId={3}
        quantityTimeTrendData={quantityTimeTrendData}
        regularityTimeTrendData={regularityTimeTrendData}
        quantityTimeScaleTab="day"
        onQuantityTimeScaleTabChange={onQuantityTimeScaleTabChange}
        regularityTimeScaleTab="day"
        onRegularityTimeScaleTabChange={onRegularityTimeScaleTabChange}
        enableExtendedTimeScales
      />
    )

    expect(screen.getAllByText('D')).toHaveLength(2)
    expect(screen.getAllByText('W')).toHaveLength(2)
    expect(screen.getAllByText('M')).toHaveLength(2)
    expect(screen.getAllByText('Q')).toHaveLength(2)
    expect(screen.getAllByText('Y')).toHaveLength(2)
    expect(
      screen.queryByRole('button', { name: 'Village regularity performance view by' })
    ).toBeNull()
    expect(
      screen.queryByRole('button', { name: 'Village quantity performance view by' })
    ).toBeNull()

    fireEvent.click(screen.getAllByText('Q')[0])
    fireEvent.click(screen.getAllByText('Y')[1])

    expect(onRegularityTimeScaleTabChange).toHaveBeenCalledWith('quarter')
    expect(onQuantityTimeScaleTabChange).toHaveBeenCalledWith('year')
  })

  it('shows empty chart states when analytics trend props are absent', () => {
    renderWithProviders(
      <VillageDashboardScreen
        data={data}
        villagePhotoEvidenceRows={data.readingCompliance}
        waterSupplyOutagesData={waterSupplyOutagesData}
        villagePumpOperatorDetails={villagePumpOperatorDetails}
        tenantCode="as"
        schemeId={3}
      />
    )

    expect(mockMonthlyTrendChart).not.toHaveBeenCalled()
    expect(screen.getAllByText('No data available')).toHaveLength(2)
  })

  it('shows loading spinners instead of monthly trend charts while both trends are loading', () => {
    renderVillageDashboard({
      isQuantityTimeTrendLoading: true,
      isRegularityTimeTrendLoading: true,
    })

    expect(mockMonthlyTrendChart).not.toHaveBeenCalled()
    expect(screen.getAllByText('Loading...')).toHaveLength(2)
  })

  it('shows quantity loading state while regularity still renders chart data', () => {
    renderVillageDashboard({
      isQuantityTimeTrendLoading: true,
    })

    const trendCalls = mockMonthlyTrendChart.mock.calls as Array<[Record<string, unknown>]>
    expect(trendCalls).toHaveLength(1)
    expect(trendCalls[0]?.[0].seriesName).toBe('Regularity')
    expect(screen.getByText('Loading...')).toBeTruthy()
  })

  it('shows regularity loading state while quantity still renders chart data', () => {
    renderVillageDashboard({
      isRegularityTimeTrendLoading: true,
    })

    const trendCalls = mockMonthlyTrendChart.mock.calls as Array<[Record<string, unknown>]>
    expect(trendCalls).toHaveLength(1)
    expect(trendCalls[0]?.[0].seriesName).toBe('Quantity')
    expect(screen.getByText('Loading...')).toBeTruthy()
  })
})
