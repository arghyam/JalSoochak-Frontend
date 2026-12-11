import type {
  DashboardDocumentLevelKey,
  DashboardLayoutRow,
  DashboardWidgetType,
} from '../../types/dashboard-layout'

type RowWidgetTypes =
  | readonly [DashboardWidgetType]
  | readonly [DashboardWidgetType, DashboardWidgetType]
  | readonly [DashboardWidgetType, DashboardWidgetType, DashboardWidgetType]

/** A row with one column per widget, each with its default options. */
const row = (...types: RowWidgetTypes): DashboardLayoutRow => ({
  columns: types.length,
  widgets: types.map((type) => ({ type, options: {} })),
})

const KPI_SUMMARY = row('KPI_SUMMARY')
const MAP_PERFORMANCE = row('MAP_PERFORMANCE')
const REGULARITY_PERFORMANCE = row('REGULARITY_PERFORMANCE')
const QUANTITY_PERFORMANCE = row('QUANTITY_PERFORMANCE')
const READING_SUBMISSION = row('READING_SUBMISSION_STATUS', 'READING_SUBMISSION_RATE')
const SCHEMES = row('SCHEME_STATUS', 'SCHEME_PERFORMANCE_TABLE')

const NON_LEAF_HEAD = [KPI_SUMMARY, MAP_PERFORMANCE, REGULARITY_PERFORMANCE, QUANTITY_PERFORMANCE]

const STATE_LAYOUT = [...NON_LEAF_HEAD, READING_SUBMISSION]
const SECOND_LEVEL_LAYOUT = [...NON_LEAF_HEAD, READING_SUBMISSION, SCHEMES]
const DEEPER_NON_LEAF_LAYOUT = [...NON_LEAF_HEAD, SCHEMES, READING_SUBMISSION]
const LEAF_LAYOUT = [
  KPI_SUMMARY,
  REGULARITY_PERFORMANCE,
  QUANTITY_PERFORMANCE,
  row('READING_SUBMISSION_STATUS'),
  row('READING_COMPLIANCE'),
]

/**
 * The layout of each level for a tenant whose `DASHBOARD_LAYOUT` doesn't set one. None has an outage
 * widget. `__fixtures__/default-layout.json`, shared with tenant-service, holds the same for levels 1-5.
 */
export const DEFAULT_LAYOUTS: Readonly<
  Record<DashboardDocumentLevelKey, readonly DashboardLayoutRow[]>
> = {
  LGD_1: STATE_LAYOUT,
  LGD_2: SECOND_LEVEL_LAYOUT,
  LGD_3: DEEPER_NON_LEAF_LAYOUT,
  LGD_4: DEEPER_NON_LEAF_LAYOUT,
  LGD_5: LEAF_LAYOUT,
  LGD_6: LEAF_LAYOUT,
  DEPARTMENT_1: STATE_LAYOUT,
  DEPARTMENT_2: SECOND_LEVEL_LAYOUT,
  DEPARTMENT_3: DEEPER_NON_LEAF_LAYOUT,
  DEPARTMENT_4: DEEPER_NON_LEAF_LAYOUT,
  DEPARTMENT_5: LEAF_LAYOUT,
  DEPARTMENT_6: LEAF_LAYOUT,
}

const NATIONAL_LAYOUT = NON_LEAF_HEAD
const NATIONAL_LAYOUT_WITH_OUTAGE_CHARTS = [
  ...NON_LEAF_HEAD,
  row('SUPPLY_OUTAGE_REASONS', 'READING_SUBMISSION_RATE'),
]

/** The national page's fixed layout; only the deployment's outage-charts flag changes it. */
export const buildNationalLayout = (
  showSupplyOutageCharts: boolean
): readonly DashboardLayoutRow[] =>
  showSupplyOutageCharts ? NATIONAL_LAYOUT_WITH_OUTAGE_CHARTS : NATIONAL_LAYOUT
