import { describe, expect, it, jest, beforeAll, afterAll, beforeEach } from '@jest/globals'
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import i18n from '@/app/i18n'
import { renderWithProviders } from '@/test/render-with-providers'
import type { EntityPerformance } from '../../types'
import { formatMetricAxisLabel, MetricPerformanceChart } from './metric-performance-chart'

const mockEChartsWrapper = jest.fn((_props: { option: unknown }) => (
  <div data-testid="echarts-wrapper" />
))

jest.mock('@/shared/components/common/echarts-wrapper', () => ({
  EChartsWrapper: (props: { option: unknown }) => mockEChartsWrapper(props),
}))

const resizeObserverDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver')
const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia')

beforeAll(() => {
  class ResizeObserverMock {
    private readonly callback: ResizeObserverCallback

    constructor(callback: ResizeObserverCallback) {
      this.callback = callback
    }

    observe(target: Element) {
      this.callback(
        [
          {
            target,
            contentRect: { width: 120, height: 300 } as DOMRectReadOnly,
            borderBoxSize: [] as unknown as ResizeObserverSize[],
            contentBoxSize: [] as unknown as ResizeObserverSize[],
            devicePixelContentBoxSize: [] as unknown as ResizeObserverSize[],
          } as ResizeObserverEntry,
        ],
        this as unknown as ResizeObserver
      )
    }
    unobserve() {}
    disconnect() {}
  }

  Object.defineProperty(globalThis, 'ResizeObserver', {
    writable: true,
    value: ResizeObserverMock,
  })

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  })
})

afterAll(() => {
  if (resizeObserverDescriptor) {
    Object.defineProperty(globalThis, 'ResizeObserver', resizeObserverDescriptor)
  } else {
    delete (globalThis as Record<string, unknown>).ResizeObserver
  }

  if (matchMediaDescriptor) {
    Object.defineProperty(window, 'matchMedia', matchMediaDescriptor)
  } else {
    delete (window as unknown as Record<string, unknown>).matchMedia
  }
})

beforeEach(() => {
  mockEChartsWrapper.mockClear()
})

const chartData: EntityPerformance[] = [
  {
    id: 's1',
    name: 'Andhra Pradesh',
    coverage: 52,
    regularity: 53,
    continuity: 0,
    quantity: 45,
    compositeScore: 58,
    status: 'needs-attention',
  },
  {
    id: 's2',
    name: 'Arunachal Pradesh',
    coverage: 86,
    regularity: 87,
    continuity: 0,
    quantity: 82,
    compositeScore: 79,
    status: 'good',
  },
]

describe('MetricPerformanceChart', () => {
  it('wraps long axis labels to two lines and truncates overflow', () => {
    expect(formatMetricAxisLabel('Dadra and Nagar Haveli and Daman and Diu')).toBe(
      'Dadra and\nNagar Havel...'
    )
    expect(formatMetricAxisLabel('Arunachal Pradesh')).toBe('Arunachal\nPradesh')
  })

  it('adds extra space between x-axis labels and the axis line', () => {
    renderWithProviders(<MetricPerformanceChart data={chartData} metric="quantity" />)

    const chartOption = (
      mockEChartsWrapper.mock.calls as Array<
        [{ option?: { xAxis?: { axisLabel?: { margin?: number } } } }]
      >
    )
      .map(([props]) => props.option)
      .find((option) => option?.xAxis?.axisLabel?.margin !== undefined)

    expect(chartOption?.xAxis?.axisLabel?.margin).toBe(16)
  })

  it('preserves caller-provided entity order on the x-axis', () => {
    const orderedData: EntityPerformance[] = [
      { ...chartData[0], id: 's3', name: 'Zeta Region' },
      { ...chartData[1], id: 's4', name: 'Alpha Region' },
      { ...chartData[0], id: 's5', name: 'Beta Region' },
    ]

    renderWithProviders(<MetricPerformanceChart data={orderedData} metric="quantity" />)

    const chartOption = (
      mockEChartsWrapper.mock.calls as Array<
        [{ option?: { xAxis?: { data?: unknown } | Array<{ data?: unknown }> } }]
      >
    )
      .map(([props]) => props.option)
      .find((option) => {
        const xAxis = option?.xAxis
        if (Array.isArray(xAxis)) {
          return Array.isArray(xAxis[0]?.data) && xAxis[0].data.length === orderedData.length
        }
        return Array.isArray(xAxis?.data) && xAxis.data.length === orderedData.length
      })

    const xAxis = chartOption?.xAxis
    const entities = Array.isArray(xAxis) ? xAxis[0]?.data : xAxis?.data

    expect(entities).toEqual(['Zeta Region', 'Alpha Region', 'Beta Region'])
  })

  it('renders area+bar legends when area line is enabled', () => {
    renderWithProviders(
      <MetricPerformanceChart
        data={chartData}
        metric="quantity"
        yAxisLabel="Quantity"
        entityLabel="States/UTs"
        showAreaLine
        areaSeriesName="Demand"
        seriesName="Quantity"
      />
    )

    expect(screen.getAllByText('Quantity').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('States/UTs')).toBeTruthy()
    expect(screen.getByText('Demand')).toBeTruthy()
    expect(screen.getAllByTestId('echarts-wrapper')).toHaveLength(2)
  })

  it('renders only metric legend when area line is disabled', () => {
    renderWithProviders(
      <MetricPerformanceChart
        data={chartData}
        metric="regularity"
        yAxisLabel="Regularity"
        seriesName="Regularity"
      />
    )

    expect(screen.getAllByText('Regularity').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText('Demand')).toBeNull()
  })

  it('caps y-axis at 100 for quantity regardless of data values', () => {
    renderWithProviders(
      <MetricPerformanceChart
        data={[
          { ...chartData[0], quantity: 132 },
          { ...chartData[1], quantity: 189 },
        ]}
        metric="quantity"
      />
    )

    const yAxisMaxes = (
      mockEChartsWrapper.mock.calls as Array<
        [{ option?: { yAxis?: { max?: number } | Array<{ max?: number }> } }]
      >
    )
      .map(([props]) => {
        const option = props.option
        if (!option) return undefined
        const yAxis = option.yAxis
        if (Array.isArray(yAxis)) return yAxis[0]?.max
        return yAxis?.max
      })
      .filter((max): max is number => typeof max === 'number')

    expect(yAxisMaxes.every((m) => m === 100)).toBe(true)
  })

  it('caps y-axis at 100 for regularity', () => {
    renderWithProviders(
      <MetricPerformanceChart
        data={[
          { ...chartData[0], regularity: 45 },
          { ...chartData[1], regularity: 80 },
        ]}
        metric="regularity"
      />
    )

    const yAxisMaxes = (
      mockEChartsWrapper.mock.calls as Array<
        [{ option?: { yAxis?: { max?: number } | Array<{ max?: number }> } }]
      >
    )
      .map(([props]) => {
        const option = props.option
        if (!option) return undefined
        const yAxis = option.yAxis
        if (Array.isArray(yAxis)) return yAxis[0]?.max
        return yAxis?.max
      })
      .filter((max): max is number => typeof max === 'number')

    expect(yAxisMaxes.every((m) => m === 100)).toBe(true)
  })

  it('colors quantity bars above 100 with the outlier color', () => {
    renderWithProviders(
      <MetricPerformanceChart
        data={[
          { ...chartData[0], quantity: 45 },
          { ...chartData[1], quantity: 150 },
        ]}
        metric="quantity"
      />
    )

    const barOption = (
      mockEChartsWrapper.mock.calls as Array<
        [
          {
            option?: {
              series?: Array<{ type?: string; itemStyle?: { color?: unknown } }>
            }
          },
        ]
      >
    )
      .map(([props]) => props.option)
      .find(
        (option) =>
          Array.isArray(option?.series) &&
          option.series.some((s) => s.type === 'bar' && typeof s.itemStyle?.color === 'function')
      )

    const barSeries = barOption?.series?.find(
      (s) => s.type === 'bar' && typeof s.itemStyle?.color === 'function'
    )
    const colorFn = barSeries?.itemStyle?.color as (params: { value?: unknown }) => string

    expect(colorFn({ value: 45 })).toBe('#3291D1')
    expect(colorFn({ value: 150 })).toBe('#D92D20')
    expect(colorFn({ value: 100 })).toBe('#3291D1')
  })

  it('does not color regularity bars with outlier color even when value exceeds 100', () => {
    renderWithProviders(
      <MetricPerformanceChart
        data={[
          { ...chartData[0], regularity: 45 },
          { ...chartData[1], regularity: 120 },
        ]}
        metric="regularity"
      />
    )

    const barOption = (
      mockEChartsWrapper.mock.calls as Array<
        [
          {
            option?: {
              series?: Array<{ type?: string; itemStyle?: { color?: unknown } }>
            }
          },
        ]
      >
    )
      .map(([props]) => props.option)
      .find(
        (option) =>
          Array.isArray(option?.series) &&
          option.series.some((s) => s.type === 'bar' && typeof s.itemStyle?.color === 'function')
      )

    const barSeries = barOption?.series?.find(
      (s) => s.type === 'bar' && typeof s.itemStyle?.color === 'function'
    )
    const colorFn = barSeries?.itemStyle?.color as (params: { value?: unknown }) => string

    expect(colorFn({ value: 120 })).toBe('#3291D1')
  })

  it('shows Outlier legend entry when a quantity bar exceeds 100', () => {
    renderWithProviders(
      <MetricPerformanceChart
        data={[
          { ...chartData[0], quantity: 45 },
          { ...chartData[1], quantity: 150 },
        ]}
        metric="quantity"
        seriesName="Quantity"
      />
    )

    expect(screen.getByText('Outlier')).toBeTruthy()
  })

  it('hides Outlier legend entry when all quantity bars are at or below 100', () => {
    renderWithProviders(
      <MetricPerformanceChart
        data={[
          { ...chartData[0], quantity: 45 },
          { ...chartData[1], quantity: 100 },
        ]}
        metric="quantity"
        seriesName="Quantity"
      />
    )

    expect(screen.queryByText('Outlier')).toBeNull()
  })

  it('formats quantity y-axis labels without clipping-sensitive decimals', () => {
    renderWithProviders(
      <MetricPerformanceChart
        data={[
          { ...chartData[0], quantity: 132 },
          { ...chartData[1], quantity: 189 },
        ]}
        metric="quantity"
      />
    )

    const axisOption = (
      mockEChartsWrapper.mock.calls as Array<
        [{ option?: { yAxis?: { axisLabel?: { formatter?: unknown } } } }]
      >
    )
      .map(([props]) => props.option)
      .find((option) => typeof option?.yAxis?.axisLabel?.formatter === 'function')

    const formatter = axisOption?.yAxis?.axisLabel?.formatter as
      | ((value: number) => string)
      | undefined

    expect(formatter?.(150)).toBe('150')
    expect(formatter?.(1250)).toBe('1,250')
  })

  it('supports keyboard horizontal scrolling when content overflows', async () => {
    renderWithProviders(
      <MetricPerformanceChart
        data={[
          ...chartData,
          { ...chartData[0], id: 's3', name: 'Bihar' },
          { ...chartData[1], id: 's4', name: 'Kerala' },
          { ...chartData[0], id: 's5', name: 'Maharashtra' },
          { ...chartData[1], id: 's6', name: 'Odisha' },
        ]}
        metric="quantity"
      />
    )

    const scrollRegion = await screen.findByTestId('metric-performance-scroll-region')

    await waitFor(() => {
      expect(scrollRegion.getAttribute('tabindex')).toBe('0')
    })

    Object.defineProperty(scrollRegion, 'clientWidth', {
      value: 200,
      configurable: true,
    })
    Object.defineProperty(scrollRegion, 'scrollWidth', {
      value: 900,
      configurable: true,
    })
    Object.defineProperty(scrollRegion, 'scrollLeft', {
      value: 0,
      writable: true,
      configurable: true,
    })

    fireEvent.keyDown(scrollRegion, { key: 'ArrowRight' })
    expect(scrollRegion.scrollLeft).toBe(40)

    fireEvent.keyDown(scrollRegion, { key: 'End' })
    expect(scrollRegion.scrollLeft).toBe(700)
  })

  it('escapes tooltip labels before returning html', () => {
    renderWithProviders(<MetricPerformanceChart data={chartData} metric="quantity" />)

    const call = (
      mockEChartsWrapper.mock.calls as Array<[{ option?: { tooltip?: { formatter?: unknown } } }]>
    ).find(([props]) => typeof props.option?.tooltip?.formatter === 'function')

    const formatter = call?.[0].option?.tooltip?.formatter as
      | ((params: unknown) => string)
      | undefined

    expect(typeof formatter).toBe('function')
    const html = formatter?.([
      {
        axisValueLabel: '<img src=x onerror=alert(1)>',
        seriesName: '<script>alert(1)</script>',
        value: 12.3,
      },
    ])

    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).not.toContain('<img src=x onerror=alert(1)>')
    expect(html).not.toContain('<script>alert(1)</script>')
  })

  it('shows the full entity name in tooltip when axis labels are formatted', () => {
    renderWithProviders(
      <MetricPerformanceChart
        data={[
          {
            ...chartData[0],
            name: 'Dadra and Nagar Haveli and Daman and Diu',
            quantity: 12,
          },
        ]}
        metric="quantity"
      />
    )

    const call = (
      mockEChartsWrapper.mock.calls as Array<[{ option?: { tooltip?: { formatter?: unknown } } }]>
    ).find(([props]) => typeof props.option?.tooltip?.formatter === 'function')

    const formatter = call?.[0].option?.tooltip?.formatter as
      | ((params: unknown) => string)
      | undefined

    const html = formatter?.([
      {
        axisValueLabel: 'Dadra and\nNagar Haveli...',
        dataIndex: 0,
        seriesName: 'Quantity',
        value: 12,
      },
    ])

    expect(html).toContain('Dadra and Nagar Haveli and Daman and Diu')
    expect(html).not.toContain('Dadra and\nNagar Haveli...')
  })

  it('localizes the outlier legend entry and scroll region label', async () => {
    await i18n.changeLanguage('hi')
    try {
      renderWithProviders(
        <MetricPerformanceChart
          data={[{ ...chartData[0], quantity: 150 }]}
          metric="quantity"
          yAxisLabel="मात्रा (LPCD)"
          seriesName="मात्रा"
        />
      )

      expect(screen.getByText('असामान्य मान')).toBeTruthy()
      expect(screen.queryByText('Outlier')).toBeNull()
      expect(screen.getByLabelText('मात्रा (LPCD) चार्ट स्क्रॉल क्षेत्र')).toBeTruthy()
    } finally {
      cleanup()
      await i18n.changeLanguage('en')
    }
  })
})
