import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { ChartViewOptions, DashboardLevelKey } from '../../types/dashboard-layout'
import type { DashboardWidgetData, SupplyOutageWidgetData } from './dashboard-widget-props'
import { buildWidgetData, OUTAGE_REASONS } from './__fixtures__/widget-data'
import { SupplyOutageDistributionWidget } from './supply-outage-distribution-widget'

type ChartProps = Record<string, unknown>

const mockSupplyOutageDistributionChart = jest.fn((_props: ChartProps) => (
  <div data-testid="supply-outage-distribution-chart" />
))
const mockMonthlyTrendChart = jest.fn((_props: ChartProps) => (
  <div data-testid="monthly-trend-chart" />
))

jest.mock('../charts', () => ({
  SupplyOutageDistributionChart: (props: ChartProps) => mockSupplyOutageDistributionChart(props),
  MonthlyTrendChart: (props: ChartProps) => mockMonthlyTrendChart(props),
}))

jest.mock('@/shared/components/common/view-by-select', () => ({
  ViewBySelect: ({
    value,
    onChange,
    ariaLabel,
    disabled,
    isTimeOptionDisabled,
  }: {
    value: 'geography' | 'time'
    onChange: (value: 'geography' | 'time') => void
    ariaLabel: string
    disabled?: boolean
    isTimeOptionDisabled?: boolean
  }) => (
    <select
      aria-label={ariaLabel}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value as 'geography' | 'time')}
    >
      <option value="geography">Geography</option>
      <option value="time" disabled={isTimeOptionDisabled}>
        Time
      </option>
    </select>
  ),
}))

const withSupplyOutage = (supplyOutage: Partial<SupplyOutageWidgetData>): DashboardWidgetData => {
  const data = buildWidgetData()
  return { ...data, supplyOutage: { ...data.supplyOutage, ...supplyOutage } }
}

const DISTRIBUTION = buildWidgetData().supplyOutage.distribution
const VIEW_BY = 'District supply outage distribution view by'

const renderWidget = (
  data: DashboardWidgetData = buildWidgetData(),
  level: DashboardLevelKey = 'LGD_2',
  options: ChartViewOptions = {}
) =>
  renderWithProviders(
    <SupplyOutageDistributionWidget level={level} options={options} data={data} />
  )

const selectViewBy = (value: 'geography' | 'time') =>
  fireEvent.change(screen.getByLabelText(VIEW_BY), { target: { value } })

describe('SupplyOutageDistributionWidget', () => {
  beforeEach(() => {
    mockSupplyOutageDistributionChart.mockClear()
    mockMonthlyTrendChart.mockClear()
  })

  it('draws the outage reasons by child region under its title and glossary tooltip', () => {
    renderWidget()

    expect(screen.getByText('Supply Outage Distribution')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Supply outage distribution info' })).toBeTruthy()
    expect(mockSupplyOutageDistributionChart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: [OUTAGE_REASONS],
        xAxisLabel: 'Blocks',
        dateFormat: 'DD/MM/YYYY',
      })
    )
    expect(screen.queryByLabelText('Outage time scale')).toBeNull()
  })

  it('shows a spinner while the reasons or the trend load', () => {
    renderWidget(withSupplyOutage({ distribution: { ...DISTRIBUTION, isLoading: true } }))

    expect(screen.getByText('Loading...')).toBeTruthy()
    expect(mockSupplyOutageDistributionChart).not.toHaveBeenCalled()
  })

  it('shows the error message when the reasons fail to load', () => {
    renderWidget(withSupplyOutage({ reasons: { data: [], isLoading: false, isError: true } }))

    expect(screen.getByText('Failed to load data. Please reload the page.')).toBeTruthy()
  })

  it('shows the empty state when no reason has a count', () => {
    renderWidget(
      withSupplyOutage({
        reasons: {
          data: [{ ...OUTAGE_REASONS, reasons: { electricityFailure: 0 } }],
          isLoading: false,
          isError: false,
        },
      })
    )

    expect(screen.getByText('No data available')).toBeTruthy()
    expect(mockSupplyOutageDistributionChart).not.toHaveBeenCalled()
  })

  it('shows the empty state when no child region has reasons', () => {
    renderWidget(withSupplyOutage({ distribution: { ...DISTRIBUTION, byRegion: [] } }))

    expect(screen.getByText('No data available')).toBeTruthy()
  })

  it('switches to outage days over time, with a time scale', () => {
    const onTimeScaleChange = jest.fn()
    renderWidget(withSupplyOutage({ onTimeScaleChange }))

    selectViewBy('time')

    expect(mockMonthlyTrendChart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: [{ period: '2026-03-01', value: 4 }],
        xAxisLabel: 'Day',
        seriesName: 'Supply outage',
      })
    )
    fireEvent.click(screen.getByRole('button', { name: 'Week' }))
    expect(onTimeScaleChange).toHaveBeenCalledWith('week')
  })

  it('shows the empty state over time when there is no trend', () => {
    renderWidget(withSupplyOutage({ distribution: { ...DISTRIBUTION, overTime: [] } }))

    selectViewBy('time')

    expect(screen.getByText('No data available')).toBeTruthy()
    expect(mockMonthlyTrendChart).not.toHaveBeenCalled()
  })

  it('shows the error message over time when the trend fails, keeping the child regions', () => {
    renderWidget(
      withSupplyOutage({ distribution: { ...DISTRIBUTION, overTime: [], isOverTimeError: true } }),
      'LGD_2',
      { defaultViewBy: 'TIME' }
    )

    expect(screen.getByText('Failed to load data. Please reload the page.')).toBeTruthy()
    expect(mockMonthlyTrendChart).not.toHaveBeenCalled()
    expect(screen.getByLabelText<HTMLSelectElement>(VIEW_BY).disabled).toBe(false)

    selectViewBy('geography')

    expect(mockSupplyOutageDistributionChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: [OUTAGE_REASONS] })
    )
  })

  it('shows the error message over time when the trend fails and no reason has a count', () => {
    renderWidget(
      withSupplyOutage({
        reasons: {
          data: [{ ...OUTAGE_REASONS, reasons: { electricityFailure: 0 } }],
          isLoading: false,
          isError: false,
        },
        distribution: { ...DISTRIBUTION, overTime: [], isOverTimeError: true },
      }),
      'LGD_2',
      { defaultViewBy: 'TIME' }
    )

    expect(screen.getByLabelText<HTMLSelectElement>(VIEW_BY).value).toBe('time')
    expect(screen.getByText('Failed to load data. Please reload the page.')).toBeTruthy()
    expect(screen.queryByText('No data available')).toBeNull()
  })

  it('lets the user leave empty child regions for the trend', () => {
    renderWidget(withSupplyOutage({ distribution: { ...DISTRIBUTION, byRegion: [] } }))

    expect(screen.getByLabelText<HTMLSelectElement>(VIEW_BY).disabled).toBe(false)

    selectViewBy('time')

    expect(mockMonthlyTrendChart).toHaveBeenCalled()
  })

  it('disables its view-by select when neither view has data', () => {
    renderWidget(
      withSupplyOutage({ distribution: { ...DISTRIBUTION, byRegion: [], overTime: [] } })
    )

    expect(screen.getByLabelText<HTMLSelectElement>(VIEW_BY).disabled).toBe(true)
  })

  it('stays by child region for a one-day range, which has no time view', () => {
    renderWidget(withSupplyOutage({ isTimeViewEnabled: false }))

    selectViewBy('time')

    expect(screen.getByRole<HTMLOptionElement>('option', { name: 'Time' }).disabled).toBe(true)
    expect(screen.getByLabelText<HTMLSelectElement>(VIEW_BY).value).toBe('geography')
    expect(mockMonthlyTrendChart).not.toHaveBeenCalled()
  })

  it('falls back to the child regions when the range shrinks to one day', () => {
    const { rerender } = renderWidget()
    selectViewBy('time')

    rerender(
      <SupplyOutageDistributionWidget
        level="LGD_2"
        options={{}}
        data={withSupplyOutage({ isTimeViewEnabled: false })}
      />
    )

    expect(screen.getByLabelText<HTMLSelectElement>(VIEW_BY).value).toBe('geography')
    expect(screen.queryByLabelText('Outage time scale')).toBeNull()
  })

  it.each<[DashboardLevelKey, string]>([
    ['LGD_1', 'State supply outage distribution view by'],
    ['DEPARTMENT_1', 'State supply outage distribution view by'],
    ['DEPARTMENT_2', 'District supply outage distribution view by'],
    ['LGD_3', 'Block supply outage distribution view by'],
    ['DEPARTMENT_4', 'Gram panchayat supply outage distribution view by'],
  ])('names its view-by select at %s "%s"', (level, ariaLabel) => {
    renderWidget(buildWidgetData(), level)

    expect(screen.getByLabelText(ariaLabel)).toBeTruthy()
  })

  describe('layout options', () => {
    const OPEN_OVER_TIME: ChartViewOptions = { defaultViewBy: 'TIME', defaultTimeScale: 'MONTH' }

    it('opens over time at its default scale', () => {
      const onTimeScaleChange = jest.fn()
      renderWidget(withSupplyOutage({ onTimeScaleChange }), 'LGD_2', OPEN_OVER_TIME)

      expect(screen.getByLabelText<HTMLSelectElement>(VIEW_BY).value).toBe('time')
      expect(screen.getByLabelText('Outage time scale')).toBeTruthy()
      expect(onTimeScaleChange).toHaveBeenCalledWith('month')
    })

    it('keeps the current scale on a switch to time when no default scale is set', () => {
      const onTimeScaleChange = jest.fn()
      renderWidget(withSupplyOutage({ onTimeScaleChange }))

      selectViewBy('time')

      expect(screen.getByLabelText('Outage time scale')).toBeTruthy()
      expect(onTimeScaleChange).not.toHaveBeenCalled()
    })

    it('switches to time at its default scale', () => {
      const onTimeScaleChange = jest.fn()
      renderWidget(withSupplyOutage({ onTimeScaleChange }), 'LGD_2', {
        defaultTimeScale: 'QUARTER',
      })

      selectViewBy('time')

      expect(onTimeScaleChange).toHaveBeenCalledWith('quarter')
    })

    it('opens by child region for a one-day range, then over time once the range widens', () => {
      const onTimeScaleChange = jest.fn()
      const { rerender } = renderWidget(
        withSupplyOutage({ isTimeViewEnabled: false, onTimeScaleChange }),
        'LGD_2',
        OPEN_OVER_TIME
      )

      expect(screen.getByLabelText<HTMLSelectElement>(VIEW_BY).value).toBe('geography')
      expect(onTimeScaleChange).not.toHaveBeenCalled()

      rerender(
        <SupplyOutageDistributionWidget
          level="LGD_2"
          options={OPEN_OVER_TIME}
          data={withSupplyOutage({ onTimeScaleChange })}
        />
      )

      expect(screen.getByLabelText<HTMLSelectElement>(VIEW_BY).value).toBe('time')
      expect(onTimeScaleChange).toHaveBeenCalledWith('month')
    })
  })
})
