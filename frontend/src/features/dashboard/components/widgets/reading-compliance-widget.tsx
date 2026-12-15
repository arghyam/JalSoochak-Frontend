import type { DashboardWidgetProps } from './dashboard-widget-props'
import { ReadingComplianceSection } from './reading-compliance-section'

/** The leaf's pump operators and the readings submitted for its schemes. */
export function ReadingComplianceWidget({ data }: DashboardWidgetProps<'READING_COMPLIANCE'>) {
  return <ReadingComplianceSection {...data.readingCompliance} />
}
