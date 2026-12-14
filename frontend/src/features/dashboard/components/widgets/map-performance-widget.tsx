import { DashboardMapPerformanceSection } from '../central-dashboard/dashboard-map-performance-section'
import type { DashboardWidgetProps } from './dashboard-widget-props'

/** The map, where the tenant shows it at this level, beside the Performance Summary. */
export function MapPerformanceWidget({ data }: DashboardWidgetProps<'MAP_PERFORMANCE'>) {
  return <DashboardMapPerformanceSection {...data.mapPerformance} />
}
