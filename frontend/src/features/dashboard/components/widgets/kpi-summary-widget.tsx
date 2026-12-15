import type { DashboardKpi } from '../../types/dashboard-layout'
import { DashboardKpiGrid } from '../central-dashboard/dashboard-kpi-grid'
import type { DashboardWidgetProps, KpiSummaryMetric } from './dashboard-widget-props'

/**
 * The tiles `kpis` names, in its order; without `kpis`, every tile. A KPI the level has no tile for
 * (the national page has no scheme counts) is left out.
 */
const selectKpiMetrics = (
  metrics: readonly KpiSummaryMetric[],
  kpis: readonly DashboardKpi[] | undefined
) => (kpis ? kpis.flatMap((kpi) => metrics.filter(({ id }) => id === kpi)) : metrics)

/** The KPI tiles. */
export function KpiSummaryWidget({ options, data }: DashboardWidgetProps<'KPI_SUMMARY'>) {
  const { metrics, showIcons } = data.kpiSummary

  return (
    <DashboardKpiGrid metrics={selectKpiMetrics(metrics, options.kpis)} showIcons={showIcons} />
  )
}
