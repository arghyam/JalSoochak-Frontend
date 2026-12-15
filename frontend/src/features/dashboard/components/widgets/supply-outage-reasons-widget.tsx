import { useMemo } from 'react'
import { Flex, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { ChartEmptyState, ChartInfoTooltip, LoadingSpinner } from '@/shared/components/common'
import { buildDashboardGlossary } from '../../utils/dashboard-glossary'
import { SupplyOutageReasonsChart } from '../charts'
import type { DashboardWidgetProps, SupplyOutageWidgetData } from './dashboard-widget-props'
import { WidgetCard } from './widget-card'
import { getWidgetErrorMessage } from './widget-labels'

const CHART_HEIGHT = '400px'

type SupplyOutageReasonsContentProps = {
  reasons: SupplyOutageWidgetData['reasons']
  errorMessage: string
}

/** The chart draws its own empty state. */
function SupplyOutageReasonsContent({ reasons, errorMessage }: SupplyOutageReasonsContentProps) {
  if (reasons.isLoading) {
    return (
      <Flex align="center" justify="center" h={CHART_HEIGHT}>
        <LoadingSpinner />
      </Flex>
    )
  }
  if (reasons.isError) {
    return <ChartEmptyState minHeight={CHART_HEIGHT} message={errorMessage} />
  }
  return <SupplyOutageReasonsChart data={reasons.data} height={CHART_HEIGHT} showInfoIcon={false} />
}

/** The share of each supply outage reason over the selection. */
export function SupplyOutageReasonsWidget({ data }: DashboardWidgetProps<'SUPPLY_OUTAGE_REASONS'>) {
  const { t } = useTranslation('dashboard')
  const glossary = useMemo(() => buildDashboardGlossary(t), [t])

  return (
    <WidgetCard>
      <Flex align="center" gap="6px" mb={10}>
        <Text textStyle="bodyText3" fontWeight="400">
          {t('outageAndSubmissionCharts.titles.supplyOutageReasons', {
            defaultValue: 'Supply Outage Reasons',
          })}
        </Text>
        <ChartInfoTooltip
          tooltipContent={glossary.supplyOutageReasons}
          ariaLabel={t('outageAndSubmissionCharts.supplyOutageReasons.ariaLabel', {
            defaultValue: 'Supply outage reasons info',
          })}
        />
      </Flex>
      <SupplyOutageReasonsContent
        reasons={data.supplyOutage.reasons}
        errorMessage={getWidgetErrorMessage(t)}
      />
    </WidgetCard>
  )
}
