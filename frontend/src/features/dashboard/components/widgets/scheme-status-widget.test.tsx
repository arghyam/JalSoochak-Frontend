import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type {
  DashboardWidgetData,
  SchemeStatusCounts,
  WidgetQueryState,
} from './dashboard-widget-props'
import { buildWidgetData } from './__fixtures__/widget-data'
import { SchemeStatusWidget } from './scheme-status-widget'

type ChartProps = Record<string, unknown>

const mockSchemeStatusDonutChart = jest.fn((_props: ChartProps) => (
  <div data-testid="scheme-status-donut-chart" />
))

jest.mock('../charts', () => ({
  SchemeStatusDonutChart: (props: ChartProps) => mockSchemeStatusDonutChart(props),
}))

const COUNTS = buildWidgetData().schemePerformance.statusCounts.data

const withStatusCounts = (
  statusCounts: WidgetQueryState<SchemeStatusCounts>
): DashboardWidgetData => {
  const data = buildWidgetData()
  return { ...data, schemePerformance: { ...data.schemePerformance, statusCounts } }
}

const renderWidget = (data: DashboardWidgetData = buildWidgetData()) =>
  renderWithProviders(<SchemeStatusWidget level="LGD_3" options={{}} data={data} />)

describe('SchemeStatusWidget', () => {
  beforeEach(() => {
    mockSchemeStatusDonutChart.mockClear()
  })

  it('draws the operating statuses and the total under its title and glossary tooltip', () => {
    renderWidget()

    expect(screen.getByText('Schemes by Status')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Schemes by Status info' })).toBeTruthy()
    expect(screen.getByText('Total: 15')).toBeTruthy()
    expect(mockSchemeStatusDonutChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ dimension: 'operatingStatus', data: COUNTS.operatingStatus })
    )
  })

  it('switches to the work statuses', () => {
    renderWidget()

    fireEvent.click(screen.getByText('Work'))

    expect(mockSchemeStatusDonutChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ dimension: 'workStatus', data: COUNTS.workStatus })
    )
  })

  it('shows a spinner while the schemes load', () => {
    renderWidget(withStatusCounts({ data: COUNTS, isLoading: true, isError: false }))

    expect(screen.getByText('Loading...')).toBeTruthy()
    expect(mockSchemeStatusDonutChart).not.toHaveBeenCalled()
  })

  it('shows the error message when the schemes fail to load', () => {
    renderWidget(withStatusCounts({ data: COUNTS, isLoading: false, isError: true }))

    expect(screen.getByText('Failed to load data. Please reload the page.')).toBeTruthy()
    expect(mockSchemeStatusDonutChart).not.toHaveBeenCalled()
  })
})
