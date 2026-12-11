/**
 * The public dashboard layout model: the tenant config key `DASHBOARD_LAYOUT` after the lenient read,
 * and the built-in layouts. tenant-service keeps its own copy of this catalogue and validates the key on
 * write; a value added here must ship in the frontend before tenant-service accepts it.
 */

/** The levels a tenant's `DASHBOARD_LAYOUT` document can lay out, numbered like its hierarchy. */
export const DASHBOARD_DOCUMENT_LEVEL_KEYS = [
  'LGD_1',
  'LGD_2',
  'LGD_3',
  'LGD_4',
  'LGD_5',
  'LGD_6',
  'DEPARTMENT_1',
  'DEPARTMENT_2',
  'DEPARTMENT_3',
  'DEPARTMENT_4',
  'DEPARTMENT_5',
  'DEPARTMENT_6',
] as const

export type DashboardDocumentLevelKey = (typeof DASHBOARD_DOCUMENT_LEVEL_KEYS)[number]

/** Every level the dashboard draws; `NATIONAL` has a fixed layout no document can change. */
export type DashboardLevelKey = DashboardDocumentLevelKey | 'NATIONAL'

/** Levels 5 and 6 are leaves: one location's schemes, with no map or child regions. */
export type DashboardLevelKind = 'leaf' | 'nonLeaf'

export const DASHBOARD_WIDGET_TYPES = [
  'KPI_SUMMARY',
  'MAP_PERFORMANCE',
  'REGULARITY_PERFORMANCE',
  'QUANTITY_PERFORMANCE',
  'SUPPLY_OUTAGE_REASONS',
  'SUPPLY_OUTAGE_DISTRIBUTION',
  'READING_SUBMISSION_STATUS',
  'READING_SUBMISSION_RATE',
  'SCHEME_STATUS',
  'SCHEME_PERFORMANCE_TABLE',
  'READING_COMPLIANCE',
] as const

export type DashboardWidgetType = (typeof DASHBOARD_WIDGET_TYPES)[number]

/** The `KPI_SUMMARY` tiles, in their default order. */
export const DASHBOARD_KPIS = [
  'SCHEMES_SUPPLYING_WATER',
  'QUANTITY_MLD',
  'QUANTITY_LPCD',
  'REGULARITY',
  'CRITICAL_SCHEMES',
] as const

export type DashboardKpi = (typeof DASHBOARD_KPIS)[number]

export const DASHBOARD_VIEW_BY = ['GEOGRAPHY', 'TIME'] as const

export type DashboardViewBy = (typeof DASHBOARD_VIEW_BY)[number]

export const DASHBOARD_TIME_SCALES = ['DAY', 'WEEK', 'MONTH', 'QUARTER', 'YEAR'] as const

export type DashboardTimeScale = (typeof DASHBOARD_TIME_SCALES)[number]

export type KpiSummaryOptions = {
  /** The tiles shown, in order: non-empty and distinct. Absent: every KPI. */
  readonly kpis?: readonly DashboardKpi[]
}

export type ChartViewOptions = {
  /** The view the chart opens in. Absent: geography. */
  readonly defaultViewBy?: DashboardViewBy
  /** The scale the chart takes when it enters its time view. Absent: the chart's own default. */
  readonly defaultTimeScale?: DashboardTimeScale
}

export type NoWidgetOptions = Readonly<Record<string, never>>

export type DashboardWidgetOptionsByType = {
  KPI_SUMMARY: KpiSummaryOptions
  MAP_PERFORMANCE: NoWidgetOptions
  REGULARITY_PERFORMANCE: ChartViewOptions
  QUANTITY_PERFORMANCE: ChartViewOptions
  SUPPLY_OUTAGE_REASONS: NoWidgetOptions
  SUPPLY_OUTAGE_DISTRIBUTION: ChartViewOptions
  READING_SUBMISSION_STATUS: NoWidgetOptions
  READING_SUBMISSION_RATE: NoWidgetOptions
  SCHEME_STATUS: NoWidgetOptions
  SCHEME_PERFORMANCE_TABLE: NoWidgetOptions
  READING_COMPLIANCE: NoWidgetOptions
}

export type DashboardWidgetOptionName = keyof KpiSummaryOptions | keyof ChartViewOptions

/** A widget and its valid options, discriminated by `type`. */
export type DashboardLayoutWidget<T extends DashboardWidgetType = DashboardWidgetType> = {
  [K in T]: { readonly type: K; readonly options: DashboardWidgetOptionsByType[K] }
}[T]

export type DashboardLayoutColumns = 1 | 2 | 3

/** A row of 1 to `columns` widgets; it collapses to one column on small screens. */
export type DashboardLayoutRow = {
  readonly columns: DashboardLayoutColumns
  readonly widgets: readonly DashboardLayoutWidget[]
}

export type DashboardLevelLayoutEntry =
  | { readonly useDefault: true }
  | { readonly rows: readonly DashboardLayoutRow[] }

/** A tenant's `DASHBOARD_LAYOUT` after the lenient read: only what the dashboard can draw. */
export type DashboardLayoutDocument = {
  readonly version: 1
  readonly levels: Readonly<Partial<Record<DashboardDocumentLevelKey, DashboardLevelLayoutEntry>>>
}

/** The rows a level draws, and whether they came from the tenant's document or the built-ins. */
export type ResolvedLevelLayout = {
  readonly levelKey: DashboardLevelKey
  readonly rows: readonly DashboardLayoutRow[]
  readonly source: 'builtIn' | 'tenant'
}

/** Data a widget reads; a tenant analytics query runs only when a visible widget needs it. */
export type DashboardDataNeed =
  | 'averageWaterSupply'
  | 'waterSupplyKpi'
  | 'averageRegularity'
  | 'regularityKpi'
  | 'waterQuantityRegionWise'
  | 'tenantBoundaries'
  | 'tenantBoundaryGeoJson'
  | 'quantityTrend'
  | 'regularityTrend'
  | 'leafKpiPeriodic'
  | 'continuousSchemes'
  | 'criticalSchemes'
  | 'submissionStatus'
  | 'readingSubmissionRate'
  | 'schemePerformance'
  | 'outageReasons'
  | 'outageTrend'
