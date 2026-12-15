import { useMemo } from 'react'
import { Box, Flex, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import {
  ChartEmptyState,
  ChartInfoTooltip,
  LoadingSpinner,
  ViewBySelect,
  type ViewByValue,
} from '@/shared/components/common'
import { buildDashboardGlossary } from '../../utils/dashboard-glossary'
import { MonthlyTrendChart, SupplyOutageDistributionChart } from '../charts'
import {
  getOutageTimeScaleXAxisLabel,
  OutageTimeScaleToggle,
} from '../screens/outage-time-scale-toggle'
import { useOutageDistributionState } from '../screens/use-outage-distribution-state'
import type { DashboardWidgetProps, SupplyOutageWidgetData } from './dashboard-widget-props'
import { useChartViewBy } from './use-chart-view-by'
import { WidgetCard } from './widget-card'
import { getViewByAriaLabel, getWidgetErrorMessage } from './widget-labels'

type SupplyOutageDistributionContentProps = {
  supplyOutage: SupplyOutageWidgetData
  viewBy: ViewByValue
  hasOutageReasonsData: boolean
  hasGeographyData: boolean
  hasTimeTrendData: boolean
  childEntityLabel: string
  chartDateFormat?: string
}

function SupplyOutageDistributionContent({
  supplyOutage: { reasons, distribution, timeScale },
  viewBy,
  hasOutageReasonsData,
  hasGeographyData,
  hasTimeTrendData,
  childEntityLabel,
  chartDateFormat,
}: SupplyOutageDistributionContentProps) {
  const { t } = useTranslation('dashboard')

  if (distribution.isLoading) {
    return (
      <Flex align="center" justify="center" h="100%">
        <LoadingSpinner />
      </Flex>
    )
  }
  // A failed trend is an error in the time view even when the reasons are all zero.
  if (reasons.isError || (viewBy === 'time' && distribution.isOverTimeError)) {
    return <ChartEmptyState minHeight="100%" message={getWidgetErrorMessage(t)} />
  }
  if (!hasOutageReasonsData) {
    return <ChartEmptyState minHeight="100%" />
  }
  if (viewBy === 'geography') {
    return hasGeographyData ? (
      <SupplyOutageDistributionChart
        data={distribution.byRegion}
        height="100%"
        xAxisLabel={childEntityLabel}
        dateFormat={chartDateFormat}
      />
    ) : (
      <ChartEmptyState minHeight="100%" />
    )
  }
  return hasTimeTrendData ? (
    <MonthlyTrendChart
      data={distribution.overTime}
      height="100%"
      xAxisLabel={getOutageTimeScaleXAxisLabel(timeScale, t)}
      yAxisLabel={t('outageAndSubmissionCharts.axis.noOfReasons', { defaultValue: 'No. of days' })}
      seriesName={t('outageAndSubmissionCharts.series.supplyOutage', {
        defaultValue: 'Supply outage',
      })}
      dateFormat={chartDateFormat}
    />
  ) : (
    <ChartEmptyState minHeight="100%" />
  )
}

/** Outage reasons by child region, or outage days over time (not for a one-day range). */
export function SupplyOutageDistributionWidget({
  level,
  options,
  data,
}: DashboardWidgetProps<'SUPPLY_OUTAGE_DISTRIBUTION'>) {
  const { t } = useTranslation('dashboard')
  const glossary = useMemo(() => buildDashboardGlossary(t), [t])
  const { supplyOutage } = data
  const { reasons, distribution, isTimeViewEnabled, timeScale, onTimeScaleChange } = supplyOutage
  // Entering the time view keeps the current scale unless the layout sets one.
  const { viewBy, setViewBy } = useChartViewBy({
    level,
    options,
    isTimeViewEnabled,
    onTimeScaleChange,
  })
  const {
    hasOutageReasonsData,
    hasGeographyData,
    hasTimeTrendData,
    isOutageDistributionSelectDisabled,
  } = useOutageDistributionState({
    waterSupplyOutagesData: reasons.data,
    waterSupplyOutageDistributionData: distribution.byRegion,
    outageDistributionTimeTrendData: distribution.overTime,
  })

  return (
    <WidgetCard>
      <Flex align="center" justify="space-between" mb={4}>
        <Flex align="center" gap="6px">
          <Text textStyle="bodyText3" fontWeight="400">
            {t('outageAndSubmissionCharts.titles.supplyOutageDistribution', {
              defaultValue: 'Supply Outage Distribution',
            })}
          </Text>
          <ChartInfoTooltip
            tooltipContent={glossary.supplyOutageDistribution}
            ariaLabel={t('outageAndSubmissionCharts.ariaSupplyOutageDistribution', {
              defaultValue: 'Supply outage distribution info',
            })}
          />
        </Flex>
        <Flex
          direction={{ base: 'column-reverse', xl: 'row' }}
          align={{ base: 'flex-end', xl: 'center' }}
          gap={{ base: '6px', xl: '8px' }}
        >
          {viewBy === 'time' ? (
            <OutageTimeScaleToggle
              value={timeScale}
              onChange={onTimeScaleChange}
              ariaLabel={t('outageAndSubmissionCharts.ariaOutageTimeScale', {
                defaultValue: 'Outage time scale',
              })}
            />
          ) : null}
          <ViewBySelect
            ariaLabel={getViewByAriaLabel('supplyOutageDistribution', level, t)}
            value={viewBy}
            onChange={setViewBy}
            disabled={isOutageDistributionSelectDisabled}
            isTimeOptionDisabled={!isTimeViewEnabled}
          />
        </Flex>
      </Flex>
      <Box flex="1" minH={0}>
        <SupplyOutageDistributionContent
          supplyOutage={supplyOutage}
          viewBy={viewBy}
          hasOutageReasonsData={hasOutageReasonsData}
          hasGeographyData={hasGeographyData}
          hasTimeTrendData={hasTimeTrendData}
          childEntityLabel={data.childEntityLabel}
          chartDateFormat={data.chartDateFormat}
        />
      </Box>
    </WidgetCard>
  )
}
