import { DashboardKpiGrid } from '../central-dashboard/dashboard-kpi-grid'
import type { DashboardWidgetProps } from './dashboard-widget-props'

/** The KPI tiles. */
export function KpiSummaryWidget({ data }: DashboardWidgetProps<'KPI_SUMMARY'>) {
  return <DashboardKpiGrid {...data.kpiSummary} />
}
