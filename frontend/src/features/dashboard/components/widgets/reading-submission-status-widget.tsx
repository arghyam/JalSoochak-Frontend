import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { buildDashboardGlossary } from '../../utils/dashboard-glossary'
import { ReadingSubmissionStatusCard } from '../screens/reading-submission-status-card'
import type { DashboardWidgetProps } from './dashboard-widget-props'
import { WIDGET_CARD_HEIGHT } from './widget-card'
import { getWidgetErrorMessage } from './widget-labels'

/** The selection's reading submissions, by status. */
export function ReadingSubmissionStatusWidget({
  data,
}: DashboardWidgetProps<'READING_SUBMISSION_STATUS'>) {
  const { t } = useTranslation('dashboard')
  const glossary = useMemo(() => buildDashboardGlossary(t), [t])
  const { data: statuses, isLoading, isError } = data.readingSubmissionStatus

  return (
    <ReadingSubmissionStatusCard
      data={statuses}
      isLoading={isLoading}
      errorMessage={isError ? getWidgetErrorMessage(t) : undefined}
      cardHeight={WIDGET_CARD_HEIGHT}
      tooltipContent={glossary.readingSubmissionStatus}
    />
  )
}
