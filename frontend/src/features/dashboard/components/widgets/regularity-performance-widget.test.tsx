import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { ChartViewOptions, DashboardLevelKey } from '../../types/dashboard-layout'
import type { DashboardWidgetData, PerformanceWidgetData } from './dashboard-widget-props'
import { buildWidgetData, CHILD_REGION } from './__fixtures__/widget-data'
import { RegularityPerformanceWidget } from './regularity-performance-widget'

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

const withRegularity = (regularity: Partial<PerformanceWidgetData>): DashboardWidgetData => {
  const data = buildWidgetData()
  return { ...data, regularity: { ...data.regularity, ...regularity } }
}

const renderWidget = (
  level: DashboardLevelKey,
  data: DashboardWidgetData = buildWidgetData(),
  options: ChartViewOptions = {}
) =>
  renderWithProviders(<RegularityPerformanceWidget level={level} options={options} data={data} />)

const VIEW_BY = 'District regularity performance view by'

const selectViewBy = (value: 'geography' | 'time') =>
  fireEvent.change(screen.getByLabelText(VIEW_BY), { target: { value } })

const ERROR_MESSAGE = 'Failed to load data. Please reload the page.'

describe('RegularityPerformanceWidget', () => {
  beforeEach(() => {
    mockMetricPerformanceChart.mockClear()
    mockMonthlyTrendChart.mockClear()
  })

  it('draws regularity by child region, labelled with the child regions', () => {
    renderWidget('LGD_2')

    expect(screen.getByText('Regularity Performance')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Regularity Performance info' })).toBeTruthy()
    expect(mockMetricPerformanceChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: [CHILD_REGION], metric: 'regularity', entityLabel: 'Blocks' })
    )
    expect(mockMonthlyTrendChart).not.toHaveBeenCalled()
  })

  it('lets the user leave a failed time view for the child regions', () => {
    renderWidget(
      'LGD_2',
      withRegularity({ timeTrend: { data: [], isLoading: false, isError: true } }),
      { defaultViewBy: 'TIME' }
    )
    const select = screen.getByLabelText<HTMLSelectElement>(VIEW_BY)

    expect(select.value).toBe('time')
    expect(screen.getByText(ERROR_MESSAGE)).toBeTruthy()
    expect(select.disabled).toBe(false)

    selectViewBy('geography')

    expect(mockMetricPerformanceChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: [CHILD_REGION] })
    )
  })

  it('shows a spinner while the child regions load', () => {
    renderWidget(
      'LGD_2',
      withRegularity({ geography: { data: [], isLoading: true, isError: false } })
    )

    expect(screen.getByText('Loading...')).toBeTruthy()
    expect(mockMetricPerformanceChart).not.toHaveBeenCalled()
  })

  it('shows the error message when the child regions fail to load', () => {
    renderWidget(
      'LGD_2',
      withRegularity({ geography: { data: [], isLoading: false, isError: true } })
    )

    expect(screen.getByText(ERROR_MESSAGE)).toBeTruthy()
  })

  it('shows the empty state when there are no child regions', () => {
    renderWidget(
      'LGD_2',
      withRegularity({ geography: { data: [], isLoading: false, isError: false } })
    )

    expect(screen.getByText('No data available')).toBeTruthy()
  })

  it.each<[DashboardLevelKey, string]>([
    ['NATIONAL', 'Regularity performance view by'],
    ['LGD_1', 'Regularity performance view by'],
    ['DEPARTMENT_1', 'Regularity performance view by'],
    ['LGD_2', 'District regularity performance view by'],
    ['DEPARTMENT_2', 'District regularity performance view by'],
    ['LGD_3', 'Block regularity performance view by'],
    ['DEPARTMENT_3', 'Block regularity performance view by'],
    ['LGD_4', 'Gram panchayat regularity performance view by'],
    ['DEPARTMENT_4', 'Gram panchayat regularity performance view by'],
  ])('names its view-by select at %s "%s"', (level, ariaLabel) => {
    renderWidget(level)

    expect(screen.getByLabelText(ariaLabel)).toBeTruthy()
  })

  it('switches to regularity over time from the day scale', () => {
    const onTimeScaleChange = jest.fn()
    renderWidget('LGD_2', withRegularity({ onTimeScaleChange }))

    fireEvent.change(screen.getByLabelText('District regularity performance view by'), {
      target: { value: 'time' },
    })

    expect(onTimeScaleChange).toHaveBeenCalledWith('day')
    expect(screen.getByLabelText('regularity time scale tabs')).toBeTruthy()
    expect(mockMonthlyTrendChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: [{ period: '2026-03-01', value: 72 }], isPercent: true })
    )
  })

  it.each<DashboardLevelKey>(['LGD_5', 'LGD_6', 'DEPARTMENT_5', 'DEPARTMENT_6'])(
    'draws regularity over time only at the leaf %s',
    (level) => {
      renderWidget(level)

      expect(screen.queryByLabelText('Village regularity performance view by')).toBeNull()
      expect(screen.getByLabelText('regularity time scale tabs')).toBeTruthy()
      expect(mockMonthlyTrendChart).toHaveBeenCalled()
      expect(mockMetricPerformanceChart).not.toHaveBeenCalled()
    }
  )

  it('shows a spinner while the leaf trend loads, and the error message when it fails', () => {
    const { rerender } = renderWidget(
      'LGD_5',
      withRegularity({ timeTrend: { data: [], isLoading: true, isError: false } })
    )
    expect(screen.getByText('Loading...')).toBeTruthy()

    rerender(
      <RegularityPerformanceWidget
        level="LGD_5"
        options={{}}
        data={withRegularity({ timeTrend: { data: [], isLoading: false, isError: true } })}
      />
    )
    expect(screen.getByText(ERROR_MESSAGE)).toBeTruthy()
  })

  describe('layout options', () => {
    it('opens over time at its default scale', () => {
      const onTimeScaleChange = jest.fn()
      renderWidget('LGD_2', withRegularity({ onTimeScaleChange }), {
        defaultViewBy: 'TIME',
        defaultTimeScale: 'MONTH',
      })

      expect(screen.getByLabelText<HTMLSelectElement>(VIEW_BY).value).toBe('time')
      expect(mockMonthlyTrendChart).toHaveBeenCalled()
      expect(mockMetricPerformanceChart).not.toHaveBeenCalled()
      expect(onTimeScaleChange).toHaveBeenCalledWith('month')
    })

    it('opens over time at the current scale when no default scale is set', () => {
      const onTimeScaleChange = jest.fn()
      renderWidget('LGD_2', withRegularity({ onTimeScaleChange }), { defaultViewBy: 'TIME' })

      expect(screen.getByLabelText<HTMLSelectElement>(VIEW_BY).value).toBe('time')
      expect(onTimeScaleChange).not.toHaveBeenCalled()
    })

    it('opens by child region without changing the scale', () => {
      const onTimeScaleChange = jest.fn()
      renderWidget('LGD_2', withRegularity({ onTimeScaleChange }), {
        defaultViewBy: 'GEOGRAPHY',
        defaultTimeScale: 'YEAR',
      })

      expect(screen.getByLabelText<HTMLSelectElement>(VIEW_BY).value).toBe('geography')
      expect(onTimeScaleChange).not.toHaveBeenCalled()
    })

    it('switches to time at its default scale instead of the day scale', () => {
      const onTimeScaleChange = jest.fn()
      renderWidget('LGD_2', withRegularity({ onTimeScaleChange }), { defaultTimeScale: 'WEEK' })

      selectViewBy('time')

      expect(onTimeScaleChange).toHaveBeenCalledWith('week')
      expect(onTimeScaleChange).not.toHaveBeenCalledWith('day')
    })

    it('takes its default scale again when it switches back to time', () => {
      const onTimeScaleChange = jest.fn()
      renderWidget('LGD_2', withRegularity({ onTimeScaleChange }), {
        defaultViewBy: 'TIME',
        defaultTimeScale: 'QUARTER',
      })

      fireEvent.click(screen.getByRole('button', { name: 'Week' }))
      selectViewBy('geography')
      selectViewBy('time')

      expect(onTimeScaleChange).toHaveBeenLastCalledWith('quarter')
    })

    it('keeps a scale the user picks in the time view', () => {
      const onTimeScaleChange = jest.fn()
      const options: ChartViewOptions = { defaultViewBy: 'TIME', defaultTimeScale: 'MONTH' }
      const { rerender } = renderWidget('LGD_2', withRegularity({ onTimeScaleChange }), options)

      fireEvent.click(screen.getByRole('button', { name: 'Week' }))
      const nextOnTimeScaleChange = jest.fn()
      rerender(
        <RegularityPerformanceWidget
          level="LGD_2"
          options={options}
          data={withRegularity({ timeScale: 'week', onTimeScaleChange: nextOnTimeScaleChange })}
        />
      )

      expect(onTimeScaleChange).toHaveBeenLastCalledWith('week')
      expect(nextOnTimeScaleChange).not.toHaveBeenCalled()
    })

    it('takes its default scale on opening at a leaf', () => {
      const onTimeScaleChange = jest.fn()
      renderWidget('LGD_5', withRegularity({ onTimeScaleChange }), { defaultTimeScale: 'YEAR' })

      expect(onTimeScaleChange).toHaveBeenCalledWith('year')
    })

    it('keeps the current scale on opening at a leaf when no default scale is set', () => {
      const onTimeScaleChange = jest.fn()
      renderWidget('LGD_5', withRegularity({ onTimeScaleChange }))

      expect(onTimeScaleChange).not.toHaveBeenCalled()
    })
  })
})
