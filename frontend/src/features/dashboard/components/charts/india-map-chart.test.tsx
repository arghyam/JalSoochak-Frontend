import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import i18n from '@/app/i18n'
import { renderWithProviders } from '@/test/render-with-providers'
import type { EntityPerformance } from '../../types'
import { PARENT_BOUNDARY_FEATURE_NAME } from '../../utils/map-registry'
import { IndiaMapChart } from './india-map-chart'

const mockEChartsWrapper = jest.fn((_props: Record<string, unknown>) => (
  <div data-testid="echarts-wrapper" />
))
const mockGetMap = jest.fn()
const mockRegisterMap = jest.fn()

jest.mock('echarts', () => ({
  getMap: (...args: unknown[]) => mockGetMap(...args),
  registerMap: (...args: unknown[]) => mockRegisterMap(...args),
  format: {
    encodeHTML: (value: string) => value,
  },
}))

jest.mock('@/shared/components/common', () => ({
  EChartsWrapper: (props: Record<string, unknown>) => mockEChartsWrapper(props),
  Toggle: (props: {
    isChecked: boolean
    onChange: (event: { target: { checked: boolean } }) => void
  }) => (
    <input
      type="checkbox"
      checked={props.isChecked}
      onChange={(event) => props.onChange({ target: { checked: event.target.checked } })}
    />
  ),
  ActionTooltip: ({ children }: { children?: unknown }) => <>{children}</>,
  ChartInfoTooltip: () => null,
}))

beforeEach(() => {
  mockEChartsWrapper.mockClear()
  mockGetMap.mockReset()
  mockRegisterMap.mockReset()
  mockGetMap.mockReturnValue(null)
})

const chartData: EntityPerformance[] = [
  {
    id: 'region-1',
    name: 'Region 1',
    coverage: 65,
    regularity: 72,
    continuity: 0,
    quantity: 54,
    compositeScore: 64,
    status: 'needs-attention',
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
]

const chartDataWithoutBoundary = chartData.map(
  ({ boundaryGeoJson: _boundaryGeoJson, ...region }) => region
)
const noDataChartData: EntityPerformance[] = chartData.map((region) => ({
  ...region,
  regularity: -1,
  quantity: -1,
}))

const parentBoundaryGeoJson = {
  type: 'Polygon',
  coordinates: [
    [
      [-1, -1],
      [2, -1],
      [2, 2],
      [-1, 2],
      [-1, -1],
    ],
  ],
}

describe('IndiaMapChart', () => {
  it('renders parent boundary overlay using the configured dark border color', () => {
    mockGetMap.mockReturnValue({})

    renderWithProviders(
      <IndiaMapChart
        data={chartData}
        mapName="tenant-boundary-department-201"
        parentBoundaryGeoJson={parentBoundaryGeoJson}
      />
    )

    const latestOption = mockEChartsWrapper.mock.calls.at(-1)?.[0]?.option as {
      series?: Array<{
        data?: Array<{
          name?: string
          silent?: boolean
          itemStyle?: { borderColor?: string; borderWidth?: number }
        }>
      }>
    }
    const overlay = latestOption.series?.[0]?.data?.find(
      (item) => item.name === PARENT_BOUNDARY_FEATURE_NAME
    )

    expect(overlay?.silent).toBe(true)
    expect(overlay?.itemStyle?.borderColor).toBe('#51525c')
    expect(overlay?.itemStyle?.borderWidth).toBe(1)
    expect(mockRegisterMap).toHaveBeenCalledWith(
      'tenant-boundary-department-201',
      expect.objectContaining({
        features: expect.arrayContaining([
          expect.objectContaining({
            properties: expect.objectContaining({
              name: PARENT_BOUNDARY_FEATURE_NAME,
            }),
          }),
        ]),
      })
    )
  })

  it('registers and renders a departmental map when only a parent boundary is provided', () => {
    mockGetMap.mockReturnValue({})

    renderWithProviders(
      <IndiaMapChart
        data={chartDataWithoutBoundary}
        mapName="tenant-boundary-department-201"
        parentBoundaryGeoJson={parentBoundaryGeoJson}
      />
    )

    expect(mockRegisterMap).toHaveBeenCalledWith(
      'tenant-boundary-department-201',
      expect.objectContaining({
        features: expect.arrayContaining([
          expect.objectContaining({
            properties: expect.objectContaining({
              name: PARENT_BOUNDARY_FEATURE_NAME,
            }),
          }),
        ]),
      })
    )

    const latestOption = mockEChartsWrapper.mock.calls.at(-1)?.[0]?.option as
      | {
          series?: Array<{
            data?: Array<{ name?: string; silent?: boolean; itemStyle?: { borderColor?: string } }>
          }>
        }
      | undefined
    const overlay = latestOption?.series?.[0]?.data?.find(
      (item) => item.name === PARENT_BOUNDARY_FEATURE_NAME
    )

    expect(overlay?.silent).toBe(true)
    expect(screen.queryByText('Map currently unavailable')).toBeNull()
    expect(mockEChartsWrapper).toHaveBeenCalled()
  })

  it('shows no map available when a departmental map has no boundary geojson', () => {
    renderWithProviders(
      <IndiaMapChart data={chartDataWithoutBoundary} mapName="tenant-boundary-department-201" />
    )

    expect(screen.getByText('Map currently unavailable')).toBeTruthy()
    expect(screen.queryByText('Loading map...')).toBeNull()
    expect(mockEChartsWrapper).not.toHaveBeenCalled()
    expect(mockRegisterMap).not.toHaveBeenCalled()
  })

  it('shows loading state while departmental boundaries are still loading', () => {
    renderWithProviders(
      <IndiaMapChart
        data={chartDataWithoutBoundary}
        mapName="tenant-boundary-department-201"
        isLoading
      />
    )

    expect(screen.getByText('Loading map...')).toBeTruthy()
    expect(screen.queryByText('Map currently unavailable')).toBeNull()
    expect(mockEChartsWrapper).not.toHaveBeenCalled()
  })

  it('renders departmental maps immediately when boundary geojson is available', () => {
    renderWithProviders(
      <IndiaMapChart
        data={[
          {
            id: 'region-1',
            name: 'Lower Assam Zone',
            coverage: 65,
            regularity: 72,
            continuity: 0,
            quantity: 54,
            compositeScore: 64,
            status: 'needs-attention',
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
        ]}
        mapName="tenant-boundary-department-201"
      />
    )

    expect(screen.queryByText('Loading map...')).toBeNull()
    expect(mockEChartsWrapper).toHaveBeenCalled()
    expect(mockRegisterMap).toHaveBeenCalled()
    const latestOption = mockEChartsWrapper.mock.calls.at(-1)?.[0]?.option as {
      series?: Array<{ label?: { show?: boolean }; emphasis?: { label?: { show?: boolean } } }>
    }
    expect(latestOption.series?.[0]?.label?.show).toBe(true)
    expect(latestOption.series?.[0]?.emphasis?.label?.show).toBe(true)
    expect(mockRegisterMap).toHaveBeenCalledWith(
      'tenant-boundary-department-201',
      expect.objectContaining({
        features: [
          expect.objectContaining({
            properties: expect.objectContaining({
              name: 'Lower Assam Zone',
              cp: [0.5, 0.5],
            }),
          }),
        ],
      })
    )
  })

  it('shows percent legend labels when switched to scheme quantity view', () => {
    renderWithProviders(<IndiaMapChart data={chartData} />)

    const toggle = screen.getByRole('checkbox')
    fireEvent.click(toggle)

    expect(screen.getByText('90–100%')).toBeTruthy()
    expect(screen.getByText('70–90%')).toBeTruthy()
    expect(screen.getByText('50–70%')).toBeTruthy()
    expect(screen.getByText('30–50%')).toBeTruthy()
    expect(screen.getByText('0–30%')).toBeTruthy()
  })

  it('shows percent legend labels in the default regularity view without toggling', () => {
    renderWithProviders(<IndiaMapChart data={chartData} />)

    expect(screen.getByText('90–100%')).toBeTruthy()
    expect(screen.getByText('70–90%')).toBeTruthy()
    expect(screen.getByText('50–70%')).toBeTruthy()
    expect(screen.getByText('30–50%')).toBeTruthy()
    expect(screen.getByText('0–30%')).toBeTruthy()
  })

  it('derives legend ranges from the configured thresholds', () => {
    const originalConfig = window.APP_CONFIG
    window.APP_CONFIG = {
      ...originalConfig,
      API_BASE_URL: '',
      SINGLE_TENANT_MODE: false,
      MAP_LEGEND_THRESHOLD_GTE_0: 0,
      MAP_LEGEND_THRESHOLD_GTE_30: 20,
      MAP_LEGEND_THRESHOLD_GTE_50: 40,
      MAP_LEGEND_THRESHOLD_GTE_70: 60,
      MAP_LEGEND_THRESHOLD_GTE_90: 80,
    }

    try {
      renderWithProviders(<IndiaMapChart data={chartData} />)

      expect(screen.getByText('No Data')).toBeTruthy()
      expect(screen.getByText('0–20%')).toBeTruthy()
      expect(screen.getByText('20–40%')).toBeTruthy()
      expect(screen.getByText('40–60%')).toBeTruthy()
      expect(screen.getByText('60–80%')).toBeTruthy()
      expect(screen.getByText('80–100%')).toBeTruthy()
    } finally {
      window.APP_CONFIG = originalConfig
    }
  })

  it('supports controlled toggle state via isRegularityView/onRegularityViewChange', () => {
    const handleRegularityViewChange = jest.fn()
    renderWithProviders(
      <IndiaMapChart
        data={chartData}
        isRegularityView={false}
        onRegularityViewChange={handleRegularityViewChange}
      />
    )

    const toggle = screen.getByRole('checkbox') as HTMLInputElement
    expect(toggle.checked).toBe(false)
    fireEvent.click(toggle)
    expect(handleRegularityViewChange).toHaveBeenCalledWith(true)
    expect(toggle.checked).toBe(false)
  })

  it('uses bucket hover colors for selected regions instead of the default map select color', () => {
    mockGetMap.mockReturnValue({})

    renderWithProviders(<IndiaMapChart data={chartData} />)

    const latestOption = mockEChartsWrapper.mock.calls.at(-1)?.[0]?.option as {
      series?: Array<{
        selectedMode?: string | boolean
        data?: Array<{
          itemStyle?: { areaColor?: string }
          emphasis?: { itemStyle?: { areaColor?: string } }
          select?: { itemStyle?: { areaColor?: string } }
        }>
      }>
    }

    expect(latestOption.series?.[0]?.selectedMode).toBe('single')
    expect(latestOption.series?.[0]?.data?.[0]?.select?.itemStyle?.areaColor).toBe(
      latestOption.series?.[0]?.data?.[0]?.emphasis?.itemStyle?.areaColor
    )
    expect(latestOption.series?.[0]?.data?.[0]?.select?.itemStyle?.areaColor).not.toBe(
      latestOption.series?.[0]?.data?.[0]?.itemStyle?.areaColor
    )
  })

  it('shows India map labels on hover and selection states', () => {
    mockGetMap.mockReturnValue({})

    renderWithProviders(<IndiaMapChart data={chartData} />)

    const latestOption = mockEChartsWrapper.mock.calls.at(-1)?.[0]?.option as {
      series?: Array<{
        emphasis?: { label?: { show?: boolean; fontSize?: number; fontWeight?: string } }
        select?: { label?: { show?: boolean; fontSize?: number; fontWeight?: string } }
      }>
    }

    expect(latestOption.series?.[0]?.emphasis?.label?.show).toBe(true)
    expect(latestOption.series?.[0]?.select?.label?.show).toBe(true)
  })

  it('renders the map with the svg renderer', () => {
    mockGetMap.mockReturnValue({})

    renderWithProviders(<IndiaMapChart data={chartData} />)

    expect(mockEChartsWrapper).toHaveBeenCalled()
    expect(mockEChartsWrapper.mock.calls.at(-1)?.[0]).toEqual(
      expect.objectContaining({
        renderer: 'svg',
      })
    )
  })

  it('disables map roam interactions when not in fullscreen', () => {
    mockGetMap.mockReturnValue({})

    renderWithProviders(<IndiaMapChart data={chartData} isFullscreen={false} />)

    const latestOption = mockEChartsWrapper.mock.calls.at(-1)?.[0]?.option as {
      series?: Array<{ roam?: boolean | string }>
    }

    expect(latestOption.series?.[0]?.roam).toBe(false)
  })

  it('enables zoom-only roam interactions in fullscreen', () => {
    mockGetMap.mockReturnValue({})

    renderWithProviders(<IndiaMapChart data={chartData} isFullscreen />)

    const latestOption = mockEChartsWrapper.mock.calls.at(-1)?.[0]?.option as {
      series?: Array<{ roam?: boolean | string }>
    }

    expect(latestOption.series?.[0]?.roam).toBe('scale')
  })

  it('binds handlers via onChartReady so they can refresh on navigation changes', () => {
    mockGetMap.mockReturnValue({})

    renderWithProviders(<IndiaMapChart data={chartData} />)

    const latestProps = mockEChartsWrapper.mock.calls.at(-1)?.[0] as Record<string, unknown>
    expect(latestProps.onChartReady).toBeTruthy()
    expect(latestProps.onChartReadyOnce).toBeUndefined()
  })

  it('applies hover bucket color directly when hoveredRegion matches a map row', () => {
    mockGetMap.mockReturnValue({})

    renderWithProviders(<IndiaMapChart data={chartData} hoveredRegion={chartData[0]} />)

    const latestOption = mockEChartsWrapper.mock.calls.at(-1)?.[0]?.option as {
      series?: Array<{
        data?: Array<{
          itemStyle?: { areaColor?: string; borderWidth?: number }
          emphasis?: { itemStyle?: { areaColor?: string } }
        }>
      }>
    }

    expect(latestOption.series?.[0]?.data?.[0]?.itemStyle?.areaColor).toBe(
      latestOption.series?.[0]?.data?.[0]?.emphasis?.itemStyle?.areaColor
    )
    expect(latestOption.series?.[0]?.data?.[0]?.itemStyle?.borderWidth).toBe(1)
  })

  it('wires click and hover chart events through onChartReady callbacks', () => {
    mockGetMap.mockReturnValue({})
    const onStateClick = jest.fn()
    const onStateHover = jest.fn()

    renderWithProviders(
      <IndiaMapChart data={chartData} onStateClick={onStateClick} onStateHover={onStateHover} />
    )

    const latestProps = mockEChartsWrapper.mock.calls.at(-1)?.[0] as {
      onChartReady?: (chart: {
        off: (event: string) => void
        on: (event: string, handler: (params: unknown) => void) => void
        getZr: () => { setCursorStyle: (cursor: string) => void }
      }) => void
    }

    const handlers: Record<string, (params: unknown) => void> = {}
    const chart = {
      off: jest.fn(),
      on: jest.fn((event: string, handler: (params: unknown) => void) => {
        handlers[event] = handler
      }),
      getZr: jest.fn(() => ({
        setCursorStyle: jest.fn(),
      })),
    }

    latestProps.onChartReady?.(chart)

    handlers.click?.({ data: { stateId: 'region-1', name: 'Region 1', value: 54 } })
    handlers.mouseover?.({ data: { stateId: 'region-1', name: 'Region 1', value: 54 } })

    expect(onStateClick).toHaveBeenCalledWith('region-1', 'Region 1')
    expect(onStateHover).toHaveBeenCalledWith('region-1', 'Region 1', chartData[0])
  })

  it('does not trigger click callback for no-data zones when state id is present', () => {
    mockGetMap.mockReturnValue({})
    const onStateClick = jest.fn()

    renderWithProviders(<IndiaMapChart data={chartData} onStateClick={onStateClick} />)

    const latestProps = mockEChartsWrapper.mock.calls.at(-1)?.[0] as {
      onChartReady?: (chart: {
        off: (event: string) => void
        on: (event: string, handler: (params: unknown) => void) => void
        getZr: () => { setCursorStyle: (cursor: string) => void }
      }) => void
    }

    const handlers: Record<string, (params: unknown) => void> = {}
    const chart = {
      off: jest.fn(),
      on: jest.fn((event: string, handler: (params: unknown) => void) => {
        handlers[event] = handler
      }),
      getZr: jest.fn(() => ({
        setCursorStyle: jest.fn(),
      })),
    }

    latestProps.onChartReady?.(chart)

    handlers.click?.({ data: { stateId: 'region-1', name: 'Region 1', value: -1 } })

    expect(onStateClick).not.toHaveBeenCalled()
  })

  it('does not trigger click callback for no-data zones in district view when state id is present', () => {
    mockGetMap.mockReturnValue({})
    const onStateClick = jest.fn()

    renderWithProviders(
      <IndiaMapChart data={chartData} onStateClick={onStateClick} mapViewMode="district" />
    )

    const latestProps = mockEChartsWrapper.mock.calls.at(-1)?.[0] as {
      onChartReady?: (chart: {
        off: (event: string) => void
        on: (event: string, handler: (params: unknown) => void) => void
        getZr: () => { setCursorStyle: (cursor: string) => void }
      }) => void
    }

    const handlers: Record<string, (params: unknown) => void> = {}
    const chart = {
      off: jest.fn(),
      on: jest.fn((event: string, handler: (params: unknown) => void) => {
        handlers[event] = handler
      }),
      getZr: jest.fn(() => ({
        setCursorStyle: jest.fn(),
      })),
    }

    latestProps.onChartReady?.(chart)

    handlers.click?.({ data: { stateId: 'region-1', name: 'Region 1', value: -1 } })

    expect(onStateClick).not.toHaveBeenCalled()
  })

  it('uses default cursor for no-data regions and pointer for interactive regions', () => {
    mockGetMap.mockReturnValue({})

    renderWithProviders(<IndiaMapChart data={chartData} />)

    const latestProps = mockEChartsWrapper.mock.calls.at(-1)?.[0] as {
      onChartReady?: (chart: {
        off: (event: string) => void
        on: (event: string, handler: (params: unknown) => void) => void
        getZr: () => { setCursorStyle: (cursor: string) => void }
      }) => void
    }

    const handlers: Record<string, (params: unknown) => void> = {}
    const setCursorStyle = jest.fn()
    const chart = {
      off: jest.fn(),
      on: jest.fn((event: string, handler: (params: unknown) => void) => {
        handlers[event] = handler
      }),
      getZr: jest.fn(() => ({
        setCursorStyle,
      })),
    }

    latestProps.onChartReady?.(chart)

    handlers.mousemove?.({ data: { stateId: 'region-1', value: -1 } })
    handlers.mousemove?.({ data: { stateId: 'region-1', value: 54 } })
    handlers.globalout?.({})

    expect(setCursorStyle).toHaveBeenNthCalledWith(1, 'default')
    expect(setCursorStyle).toHaveBeenNthCalledWith(2, 'pointer')
    expect(setCursorStyle).toHaveBeenNthCalledWith(3, 'default')
  })

  it('does not apply hover emphasis color for no-data zones', () => {
    mockGetMap.mockReturnValue({})

    renderWithProviders(<IndiaMapChart data={noDataChartData} />)

    const latestOption = mockEChartsWrapper.mock.calls.at(-1)?.[0]?.option as {
      series?: Array<{
        data?: Array<{
          itemStyle?: { areaColor?: string }
          emphasis?: { itemStyle?: { areaColor?: string } }
          select?: { itemStyle?: { areaColor?: string } }
        }>
      }>
    }

    expect(latestOption.series?.[0]?.data?.[0]?.emphasis).toEqual(
      expect.objectContaining({
        disabled: true,
      })
    )
    expect(latestOption.series?.[0]?.data?.[0]?.select?.itemStyle?.areaColor).toBe(
      latestOption.series?.[0]?.data?.[0]?.itemStyle?.areaColor
    )
  })

  it('shows Quantity (LPCD) in tooltip using table-mapped LPCD value when available', () => {
    mockGetMap.mockReturnValue({})
    renderWithProviders(
      <IndiaMapChart
        data={chartData}
        tooltipData={[
          {
            ...chartData[0],
            quantity: 8.5,
          },
        ]}
        isRegularityView={false}
        onRegularityViewChange={jest.fn()}
      />
    )

    const latestOption = mockEChartsWrapper.mock.calls.at(-1)?.[0]?.option as {
      tooltip?: { formatter?: (params: unknown) => string }
    }
    const content = latestOption.tooltip?.formatter?.({
      data: {
        name: 'Region 1',
        value: 54,
        metrics: {
          coverage: 65,
          regularity: 72,
          continuity: 0,
          quantity: 54,
          quantityLpcd: 8.5,
        },
      },
    })

    expect(content).toContain('Quantity (LPCD): 8.5')
  })

  it.each([
    ['en', 'N/A'],
    ['hi', 'उपलब्ध नहीं'],
  ])('shows missing tooltip values in the active language (%s)', async (language, expected) => {
    mockGetMap.mockReturnValue({})
    await i18n.changeLanguage(language)
    try {
      renderWithProviders(<IndiaMapChart data={noDataChartData} />)

      const latestOption = mockEChartsWrapper.mock.calls.at(-1)?.[0]?.option as {
        tooltip?: { formatter?: (params: unknown) => string }
      }
      const content = latestOption.tooltip?.formatter?.({
        data: { name: 'Region 1', value: -1, metrics: { regularity: -1 } },
      })

      expect(content?.split(`: ${expected}`)).toHaveLength(3)
    } finally {
      cleanup()
      await i18n.changeLanguage('en')
    }
  })
})
