import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { buildDashboardGlossary } from '../../utils/dashboard-glossary'
import { SchemeStatusCard } from '../screens/scheme-status-card'
import type { DashboardWidgetProps } from './dashboard-widget-props'
import { WIDGET_CARD_HEIGHT } from './widget-card'
import { getWidgetErrorMessage } from './widget-labels'

/** The selection's schemes by operating status or by work status. */
export function SchemeStatusWidget({ data }: DashboardWidgetProps<'SCHEME_STATUS'>) {
  const { t } = useTranslation('dashboard')
  const glossary = useMemo(() => buildDashboardGlossary(t), [t])
  const { data: counts, isLoading, isError } = data.schemePerformance.statusCounts

  return (
    <SchemeStatusCard
      workStatusCounts={counts.workStatus}
      operatingStatusCounts={counts.operatingStatus}
      totalCount={counts.total}
      isLoading={isLoading}
      errorMessage={isError ? getWidgetErrorMessage(t) : undefined}
      cardHeight={WIDGET_CARD_HEIGHT}
      tooltipContent={glossary.schemeStatus}
    />
  )
}
