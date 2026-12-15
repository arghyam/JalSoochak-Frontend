import { useMemo } from 'react'
import { Box, Flex, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { ChartEmptyState, ChartInfoTooltip, LoadingSpinner } from '@/shared/components/common'
import { buildDashboardGlossary } from '../../utils/dashboard-glossary'
import { ReadingSubmissionRateChart } from '../charts'
import type { DashboardWidgetData, DashboardWidgetProps } from './dashboard-widget-props'
import { WidgetCard } from './widget-card'
import { getWidgetErrorMessage } from './widget-labels'

type ReadingSubmissionRateContentProps = {
  submissionRate: DashboardWidgetData['readingSubmissionRate']
  childEntityLabel: string
  chartDateFormat?: string
}

function ReadingSubmissionRateContent({
  submissionRate: { data, isLoading, isError },
  childEntityLabel,
  chartDateFormat,
}: ReadingSubmissionRateContentProps) {
  const { t } = useTranslation('dashboard')

  if (isLoading) {
    return (
      <Flex align="center" justify="center" h="100%">
        <LoadingSpinner />
      </Flex>
    )
  }
  if (isError) {
    return <ChartEmptyState minHeight="100%" message={getWidgetErrorMessage(t)} />
  }
  if (data.length === 0) {
    return <ChartEmptyState minHeight="100%" />
  }
  return (
    <ReadingSubmissionRateChart
      data={data}
      height="100%"
      entityLabel={childEntityLabel}
      dateFormat={chartDateFormat}
    />
  )
}

/** The reading submission rate of each child region. */
export function ReadingSubmissionRateWidget({
  data,
}: DashboardWidgetProps<'READING_SUBMISSION_RATE'>) {
  const { t } = useTranslation('dashboard')
  const glossary = useMemo(() => buildDashboardGlossary(t), [t])

  return (
    <WidgetCard>
      <Flex align="center" gap="6px" mb={2}>
        <Text textStyle="bodyText3" fontWeight="400">
          {t('outageAndSubmissionCharts.titles.readingSubmissionRate', {
            defaultValue: 'Reading Submission Rate',
          })}
        </Text>
        <ChartInfoTooltip
          tooltipContent={glossary.readingSubmissionRate}
          ariaLabel={t('outageAndSubmissionCharts.ariaReadingSubmissionRate', {
            defaultValue: 'Reading submission rate info',
          })}
        />
      </Flex>
      <Box flex="1" minH={0}>
        <ReadingSubmissionRateContent
          submissionRate={data.readingSubmissionRate}
          childEntityLabel={data.childEntityLabel}
          chartDateFormat={data.chartDateFormat}
        />
      </Box>
    </WidgetCard>
  )
}
