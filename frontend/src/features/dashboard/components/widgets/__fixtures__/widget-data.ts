import type { EntityPerformance, WaterSupplyOutageData } from '../../../types'
import type { DashboardWidgetData } from '../dashboard-widget-props'

const noop = () => undefined

export const CHILD_REGION: EntityPerformance = {
  id: 'b1',
  name: 'Block 1',
  coverage: 70,
  regularity: 82,
  continuity: 0,
  quantity: 55,
  compositeScore: 75,
  status: 'good',
}

export const OUTAGE_REASONS: WaterSupplyOutageData = {
  label: 'Block 1',
  reasons: { electricityFailure: 10, pipelineLeak: 12 },
  electricityFailure: 10,
  pipelineLeak: 12,
  pumpFailure: 0,
  valveIssue: 0,
  sourceDrying: 0,
}

/** Widget data for tests: every query settled with data. Override a section by spreading. */
export const buildWidgetData = (): DashboardWidgetData => ({
  childEntityLabel: 'Blocks',
  chartDateFormat: 'DD/MM/YYYY',
  kpiSummary: {
    metrics: [
      { label: 'Regularity', value: '82%' },
      { label: 'Critical Schemes', value: '3' },
    ],
    showIcons: false,
  },
  mapPerformance: {
    activeLeafSelection: '',
    shouldShowMapAlongsidePerformance: true,
    isMapFullscreen: false,
    onMapFullscreenClose: noop,
    performanceSummaryCardMaxHeight: '710px',
    performanceSummaryTitle: 'Performance Summary',
    overallPerformanceTableData: [CHILD_REGION],
    isOverallPerformanceLoading: false,
    overallPerformanceEntityLabel: 'Block',
    overallPerformanceScrollHeight: '620px',
    onOverallPerformanceRowClick: noop,
    onOverallPerformanceRowHover: noop,
    mapProps: {
      data: [CHILD_REGION],
      tooltipData: [CHILD_REGION],
      isLoading: false,
      mapName: 'tenant-boundary-lgd-11',
      onStateClick: noop,
      onStateHover: noop,
      onFullscreenToggle: noop,
      isRegularityView: false,
      onRegularityViewChange: noop,
      hoveredRegion: null,
      showViewTabs: false,
      mapViewMode: 'state',
      onMapViewModeChange: noop,
    },
  },
  regularity: {
    geography: { data: [CHILD_REGION], isLoading: false, isError: false },
    timeTrend: { data: [{ period: '2026-03-01', value: 72 }], isLoading: false, isError: false },
    timeScale: 'day',
    onTimeScaleChange: noop,
  },
  quantity: {
    geography: { data: [CHILD_REGION], isLoading: false, isError: false },
    timeTrend: { data: [{ period: '2026-03-01', value: 90 }], isLoading: false, isError: false },
    timeTrendUnit: 'litres',
    isTimeTrendAwaitingParams: false,
    timeScale: 'day',
    onTimeScaleChange: noop,
  },
  supplyOutage: {
    reasons: { data: [OUTAGE_REASONS], isLoading: false, isError: false },
    distribution: {
      byRegion: [OUTAGE_REASONS],
      overTime: [{ period: '2026-03-01', value: 4 }],
      isLoading: false,
    },
    isTimeViewEnabled: true,
    timeScale: 'day',
    onTimeScaleChange: noop,
  },
})
