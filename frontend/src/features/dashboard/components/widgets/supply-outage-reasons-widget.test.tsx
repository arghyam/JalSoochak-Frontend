import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { DashboardWidgetData, SupplyOutageWidgetData } from './dashboard-widget-props'
import { buildWidgetData, OUTAGE_REASONS } from './__fixtures__/widget-data'
import { SupplyOutageReasonsWidget } from './supply-outage-reasons-widget'

type ChartProps = Record<string, unknown>

const mockSupplyOutageReasonsChart = jest.fn((_props: ChartProps) => (
  <div data-testid="supply-outage-reasons-chart" />
))

jest.mock('../charts', () => ({
  SupplyOutageReasonsChart: (props: ChartProps) => mockSupplyOutageReasonsChart(props),
}))

const withReasons = (reasons: SupplyOutageWidgetData['reasons']): DashboardWidgetData => {
  const data = buildWidgetData()
  return { ...data, supplyOutage: { ...data.supplyOutage, reasons } }
}

const renderWidget = (data: DashboardWidgetData = buildWidgetData()) =>
  renderWithProviders(<SupplyOutageReasonsWidget level="LGD_2" options={{}} data={data} />)

describe('SupplyOutageReasonsWidget', () => {
  beforeEach(() => {
    mockSupplyOutageReasonsChart.mockClear()
  })

  it('draws the outage reasons under its title and glossary tooltip', () => {
    renderWidget()

    expect(screen.getByText('Supply Outage Reasons')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Supply outage reasons info' })).toBeTruthy()
    expect(mockSupplyOutageReasonsChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: [OUTAGE_REASONS], height: '400px', showInfoIcon: false })
    )
  })

  it('leaves an empty selection to the chart, which draws its own empty state', () => {
    renderWidget(withReasons({ data: [], isLoading: false, isError: false }))

    expect(mockSupplyOutageReasonsChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: [] })
    )
  })

  it('shows a spinner while the reasons load, keeping the glossary tooltip', () => {
    renderWidget(withReasons({ data: [], isLoading: true, isError: false }))

    expect(screen.getByText('Loading...')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Supply outage reasons info' })).toBeTruthy()
    expect(mockSupplyOutageReasonsChart).not.toHaveBeenCalled()
  })

  it('shows the error message when the reasons fail to load', () => {
    renderWidget(withReasons({ data: [], isLoading: false, isError: true }))

    expect(screen.getByText('Failed to load data. Please reload the page.')).toBeTruthy()
    expect(mockSupplyOutageReasonsChart).not.toHaveBeenCalled()
  })
})
