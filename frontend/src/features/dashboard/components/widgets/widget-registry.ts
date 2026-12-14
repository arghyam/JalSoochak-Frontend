import type { ComponentType } from 'react'
import type { DashboardWidgetType } from '../../types/dashboard-layout'
import type { DashboardWidgetProps } from './dashboard-widget-props'
import { KpiSummaryWidget } from './kpi-summary-widget'
import { MapPerformanceWidget } from './map-performance-widget'
import { QuantityPerformanceWidget } from './quantity-performance-widget'
import { ReadingComplianceWidget } from './reading-compliance-widget'
import { ReadingSubmissionRateWidget } from './reading-submission-rate-widget'
import { ReadingSubmissionStatusWidget } from './reading-submission-status-widget'
import { RegularityPerformanceWidget } from './regularity-performance-widget'
import { SchemePerformanceTableWidget } from './scheme-performance-table-widget'
import { SchemeStatusWidget } from './scheme-status-widget'
import { SupplyOutageDistributionWidget } from './supply-outage-distribution-widget'
import { SupplyOutageReasonsWidget } from './supply-outage-reasons-widget'

export type DashboardWidgetRegistry = {
  readonly [T in DashboardWidgetType]: ComponentType<DashboardWidgetProps<T>>
}

/** The component that draws each widget type: a type added to the catalogue needs one here. */
export const WIDGET_REGISTRY: DashboardWidgetRegistry = {
  KPI_SUMMARY: KpiSummaryWidget,
  MAP_PERFORMANCE: MapPerformanceWidget,
  REGULARITY_PERFORMANCE: RegularityPerformanceWidget,
  QUANTITY_PERFORMANCE: QuantityPerformanceWidget,
  SUPPLY_OUTAGE_REASONS: SupplyOutageReasonsWidget,
  SUPPLY_OUTAGE_DISTRIBUTION: SupplyOutageDistributionWidget,
  READING_SUBMISSION_STATUS: ReadingSubmissionStatusWidget,
  READING_SUBMISSION_RATE: ReadingSubmissionRateWidget,
  SCHEME_STATUS: SchemeStatusWidget,
  SCHEME_PERFORMANCE_TABLE: SchemePerformanceTableWidget,
  READING_COMPLIANCE: ReadingComplianceWidget,
}
