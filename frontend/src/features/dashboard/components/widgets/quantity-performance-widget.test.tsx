import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { ChartViewOptions, DashboardLevelKey } from '../../types/dashboard-layout'
import type { DashboardWidgetData, QuantityWidgetData } from './dashboard-widget-props'
import { buildWidgetData, CHILD_REGION } from './__fixtures__/widget-data'
import { QuantityPerformanceWidget } from './quantity-performance-widget'

type ChartProps = Record<string, unknown>

const mockMetricPerformanceChart = jest.fn((_props: ChartProps) => (
  <div data-testid="metric-performance-chart" />
))
const mockMonthlyTrendChart = jest.fn((_props: ChartProps) => (
  <div data-testid="monthly-trend-chart" />
))

jest.mock('../charts', () => ({
  MetricPerformanceChart: (props: ChartProps) => mockMetricPerformanceChart(props),
  MonthlyTrendChart: (props: ChartProps) => mockMonthlyTrendChart(props),
}))

jest.mock('@/shared/components/common/view-by-select', () => ({
  ViewBySelect: ({
    value,
    onChange,
    ariaLabel,
    disabled,
  }: {
    value: 'geography' | 'time'
    onChange: (value: 'geography' | 'time') => void
    ariaLabel: string
    disabled?: boolean
  }) => (
    <select
      aria-label={ariaLabel}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value as 'geography' | 'time')}
    >
      <option value="geography">Geography</option>
      <option value="time">Time</option>
    </select>
  ),
}))

const withQuantity = (quantity: Partial<QuantityWidgetData>): DashboardWidgetData => {
  const data = buildWidgetData()
  return { ...data, quantity: { ...data.quantity, ...quantity } }
}

const renderWidget = (
  level: DashboardLevelKey,
  data: DashboardWidgetData = buildWidgetData(),
  options: ChartViewOptions = {}
) => renderWithProviders(<QuantityPerformanceWidget level={level} options={options} data={data} />)

const showTimeView = (ariaLabel: string) =>
  fireEvent.change(screen.getByLabelText(ariaLabel), { target: { value: 'time' } })

describe('QuantityPerformanceWidget', () => {
  beforeEach(() => {
    mockMetricPerformanceChart.mockClear()
    mockMonthlyTrendChart.mockClear()
  })

  it('draws quantity against demand by child region', () => {
    renderWidget('LGD_3')

    expect(screen.getByText('Quantity Performance')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Quantity Performance info' })).toBeTruthy()
    expect(mockMetricPerformanceChart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: [CHILD_REGION],
        metric: 'quantity',
        entityLabel: 'Blocks',
        showAreaLine: true,
        areaSeriesName: 'Demand',
      })
    )
  })

  it('shows a spinner while the child regions load, and the error message when they fail', () => {
    const { rerender } = renderWidget(
      'LGD_3',
      withQuantity({ geography: { data: [], isLoading: true, isError: false } })
    )
    expect(screen.getByText('Loading...')).toBeTruthy()

    rerender(
      <QuantityPerformanceWidget
        level="LGD_3"
        options={{}}
        data={withQuantity({ geography: { data: [], isLoading: false, isError: true } })}
      />
    )
    expect(screen.getByText('Failed to load data. Please reload the page.')).toBeTruthy()
  })

  it('shows the empty state when there are no child regions', () => {
    renderWidget(
      'LGD_3',
      withQuantity({ geography: { data: [], isLoading: false, isError: false } })
    )

    expect(screen.getByText('No data available')).toBeTruthy()
  })

  it.each<[DashboardLevelKey, string]>([
    ['NATIONAL', 'Quantity performance view by'],
    ['DEPARTMENT_1', 'Quantity performance view by'],
    ['LGD_2', 'District quantity performance view by'],
    ['DEPARTMENT_3', 'Block quantity performance view by'],
    ['LGD_4', 'Gram panchayat quantity performance view by'],
  ])('names its view-by select at %s "%s"', (level, ariaLabel) => {
    renderWidget(level)

    expect(screen.getByLabelText(ariaLabel)).toBeTruthy()
  })

  it('switches to quantity over time in litres from the day scale', () => {
    const onTimeScaleChange = jest.fn()
    renderWidget('LGD_2', withQuantity({ onTimeScaleChange }))

    showTimeView('District quantity performance view by')

    expect(onTimeScaleChange).toHaveBeenCalledWith('day')
    expect(mockMonthlyTrendChart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: [{ period: '2026-03-01', value: 90 }],
        yAxisLabel: 'Quantity (Litres)',
      })
    )
  })

  it('labels the time axis like the geography axis for an LPCD trend', () => {
    renderWidget('NATIONAL', withQuantity({ timeTrendUnit: 'lpcd' }))

    showTimeView('Quantity performance view by')

    expect(mockMonthlyTrendChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ yAxisLabel: 'Quantity (LPCD)' })
    )
  })

  it.each<DashboardLevelKey>(['LGD_5', 'LGD_6', 'DEPARTMENT_5', 'DEPARTMENT_6'])(
    'draws quantity over time only at the leaf %s',
    (level) => {
      renderWidget(level)

      expect(screen.queryByLabelText('Village quantity performance view by')).toBeNull()
      expect(screen.getByLabelText('quantity time scale tabs')).toBeTruthy()
      expect(mockMonthlyTrendChart).toHaveBeenCalled()
      expect(mockMetricPerformanceChart).not.toHaveBeenCalled()
    }
  )

  it('draws nothing in the time view while the trend waits for its parameters', () => {
    renderWidget(
      'LGD_5',
      withQuantity({
        timeTrend: { data: [], isLoading: false, isError: false },
        isTimeTrendAwaitingParams: true,
      })
    )

    expect(mockMonthlyTrendChart).not.toHaveBeenCalled()
    expect(screen.queryByText('No data available')).toBeNull()
  })

  it('opens over time at the default scale its layout sets', () => {
    const onTimeScaleChange = jest.fn()
    renderWidget('LGD_2', withQuantity({ onTimeScaleChange }), {
      defaultViewBy: 'TIME',
      defaultTimeScale: 'MONTH',
    })

    expect(
      screen.getByLabelText<HTMLSelectElement>('District quantity performance view by').value
    ).toBe('time')
    expect(onTimeScaleChange).toHaveBeenCalledWith('month')
  })

  it('lets the user leave a failed time view for the child regions', () => {
    renderWidget(
      'LGD_2',
      withQuantity({ timeTrend: { data: [], isLoading: false, isError: true } }),
      { defaultViewBy: 'TIME' }
    )
    const select = screen.getByLabelText<HTMLSelectElement>('District quantity performance view by')

    expect(select.value).toBe('time')
    expect(screen.getByText('Failed to load data. Please reload the page.')).toBeTruthy()
    expect(select.disabled).toBe(false)

    fireEvent.change(select, { target: { value: 'geography' } })

    expect(mockMetricPerformanceChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: [CHILD_REGION] })
    )
  })

  it('lets the user leave empty child regions for the trend', () => {
    renderWidget(
      'LGD_2',
      withQuantity({ geography: { data: [], isLoading: false, isError: false } })
    )

    expect(
      screen.getByLabelText<HTMLSelectElement>('District quantity performance view by').disabled
    ).toBe(false)
  })

  it('disables its view-by select when neither view has data', () => {
    renderWidget(
      'LGD_2',
      withQuantity({
        geography: { data: [], isLoading: false, isError: false },
        timeTrend: { data: [], isLoading: false, isError: true },
      })
    )

    expect(
      screen.getByLabelText<HTMLSelectElement>('District quantity performance view by').disabled
    ).toBe(true)
  })

  it('switches to time at the default scale its layout sets', () => {
    const onTimeScaleChange = jest.fn()
    renderWidget('LGD_2', withQuantity({ onTimeScaleChange }), { defaultTimeScale: 'YEAR' })

    showTimeView('District quantity performance view by')

    expect(onTimeScaleChange).toHaveBeenCalledWith('year')
    expect(onTimeScaleChange).not.toHaveBeenCalledWith('day')
  })
})
