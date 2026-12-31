import type {
  EntityPerformance,
  PumpOperatorPerformanceData,
  VillagePumpOperatorDetails,
  WaterSupplyOutageData,
} from '../../../types'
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

export const SCHEME_ROW: PumpOperatorPerformanceData = {
  id: 'scheme-1',
  name: 'Scheme 1',
  village: 'Village 1',
  block: 'Block 1',
  reportingRate: 90,
  photoCompliance: 85,
  waterSupplied: 50,
}

/** The leaf's placeholder operator: its scheme, with every other detail unknown. */
export const LEAF_PUMP_OPERATOR: VillagePumpOperatorDetails = {
  schemeId: 3,
  schemeName: 'Rural Water Supply 001',
  name: 'N/A',
  scheme: 'Rural Water Supply 001 / 3',
  stationLocation: 'N/A',
  lastSubmission: 'N/A',
  reportingRate: 'N/A',
  missingSubmissionCount: 'N/A',
}

/** Widget data for tests: every query settled with data. Override a section by spreading. */
export const buildWidgetData = (): DashboardWidgetData => ({
  childEntityLabel: 'Blocks',
  chartDateFormat: 'DD/MM/YYYY',
  kpiSummary: {
    metrics: [
      { id: 'REGULARITY', label: 'Regularity', value: '82%' },
      { id: 'CRITICAL_SCHEMES', label: 'Critical Schemes', value: '3' },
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
      isOverTimeError: false,
    },
    isTimeViewEnabled: true,
    timeScale: 'day',
    onTimeScaleChange: noop,
  },
  readingSubmissionStatus: {
    data: [{ label: 'Compliant Submissions', value: 60 }],
    isLoading: false,
    isError: false,
  },
  readingSubmissionRate: { data: [CHILD_REGION], isLoading: false, isError: false },
  schemePerformance: {
    statusCounts: {
      data: {
        workStatus: [{ code: 1, label: 'Ongoing', count: 10 }],
        operatingStatus: [{ code: 1, label: 'Operative', count: 10 }],
        total: 15,
      },
      isLoading: false,
      isError: false,
    },
    table: {
      data: [SCHEME_ROW],
      isLoading: false,
      isError: false,
      page: 1,
      totalPages: 1,
      onPageChange: noop,
      sortBy: 'reportingRate',
      sortDirection: 'desc',
      onSortChange: noop,
      isDownloading: false,
      onDownload: noop,
    },
  },
  readingCompliance: {
    pumpOperator: LEAF_PUMP_OPERATOR,
    tenantCode: 'as',
    schemeId: 3,
    schemeIds: [3],
    isSchemeListLoading: false,
    isSchemeListError: false,
    onSchemeListRetry: noop,
  },
})
