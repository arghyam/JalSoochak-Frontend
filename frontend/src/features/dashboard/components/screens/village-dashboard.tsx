import { useMemo } from 'react'
import { Box, Grid, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { buildDashboardGlossary } from '../../utils/dashboard-glossary'
import type { MonthlyTrendPoint } from '../charts/monthly-trend-chart'
import type {
  DashboardData,
  EntityPerformance,
  VillagePumpOperatorDetails,
  WaterSupplyOutageData,
} from '../../types'
import { SupplyOutageReasonsChart } from '../charts'
import { ReadingComplianceSection } from '../widgets/reading-compliance-section'
import { PerformanceChartCard } from './performance-chart-card'
import { ReadingSubmissionStatusCard } from './reading-submission-status-card'
import { shouldShowSupplyOutageCharts } from '@/config/server-config'

type PerformanceTimeScale = 'day' | 'week' | 'month' | 'quarter' | 'year'

type VillageDashboardScreenProps = {
  data: DashboardData
  villagePhotoEvidenceRows: DashboardData['readingCompliance']
  waterSupplyOutagesData: WaterSupplyOutageData[]
  villagePumpOperatorDetails: VillagePumpOperatorDetails
  tenantCode?: string
  schemeId?: number
  allSchemeIds?: number[]
  startDate?: string
  endDate?: string
  quantityTimeTrendData?: MonthlyTrendPoint[]
  regularityTimeTrendData?: MonthlyTrendPoint[]
  isQuantityTimeTrendLoading?: boolean
  isRegularityTimeTrendLoading?: boolean
  isQuantityTimeTrendError?: boolean
  isRegularityTimeTrendError?: boolean
  isReadingSubmissionStatusError?: boolean
  quantityTimeScaleTab?: PerformanceTimeScale
  onQuantityTimeScaleTabChange?: (value: PerformanceTimeScale) => void
  regularityTimeScaleTab?: PerformanceTimeScale
  onRegularityTimeScaleTabChange?: (value: PerformanceTimeScale) => void
  screenDateFormat?: string
  tableDateFormat?: string
  enableExtendedTimeScales?: boolean
  errorMessage?: string
}

const VILLAGE_PERFORMANCE_DATA: EntityPerformance[] = []

export function VillageDashboardScreen({
  data,
  waterSupplyOutagesData,
  villagePumpOperatorDetails,
  tenantCode,
  schemeId,
  allSchemeIds,
  startDate,
  endDate,
  quantityTimeTrendData = [],
  regularityTimeTrendData = [],
  isQuantityTimeTrendLoading = false,
  isRegularityTimeTrendLoading = false,
  isQuantityTimeTrendError = false,
  isRegularityTimeTrendError = false,
  isReadingSubmissionStatusError = false,
  quantityTimeScaleTab,
  onQuantityTimeScaleTabChange,
  regularityTimeScaleTab,
  onRegularityTimeScaleTabChange,
  screenDateFormat,
  tableDateFormat,
  enableExtendedTimeScales = true,
  errorMessage = 'Failed to load data. Please reload the page.',
}: VillageDashboardScreenProps) {
  const { t } = useTranslation('dashboard')
  const glossary = useMemo(() => buildDashboardGlossary(t), [t])
  const showSupplyOutageCharts = shouldShowSupplyOutageCharts()

  return (
    <>
      <Grid data-testid="dashboard-row" templateColumns="1fr" gap={6} mb={6}>
        <PerformanceChartCard
          title={t('performanceCharts.regularity.title', {
            defaultValue: 'Regularity Performance',
          })}
          viewByAriaLabel={t('performanceCharts.regularity.ariaViewByVillage', {
            defaultValue: 'Village regularity performance view by',
          })}
          viewBy="time"
          onViewByChange={() => undefined}
          data={VILLAGE_PERFORMANCE_DATA}
          metric="regularity"
          timeTrendData={regularityTimeTrendData}
          isTimeTrendLoading={isRegularityTimeTrendLoading}
          isTimeTrendError={isRegularityTimeTrendError}
          entityLabel={t('performanceCharts.viewBy.villages', { defaultValue: 'Villages' })}
          yAxisLabel={t('performanceCharts.regularity.yAxisLabel', {
            defaultValue: 'Regularity',
          })}
          seriesName={t('performanceCharts.regularity.seriesName', {
            defaultValue: 'Regularity',
          })}
          cardHeight="492px"
          timeXAxisLabel={t('performanceCharts.viewBy.time', { defaultValue: 'Time' })}
          isTimeTrendPercent
          regularityTimeScaleTab={regularityTimeScaleTab}
          onRegularityTimeScaleTabChange={onRegularityTimeScaleTabChange}
          dateFormat={screenDateFormat ?? tableDateFormat}
          enableExtendedTimeScales={enableExtendedTimeScales}
          hideViewBySelect
          errorMessage={errorMessage}
          tooltipContent={glossary.regularityPerformance}
        />
      </Grid>
      <Grid data-testid="dashboard-row" templateColumns="1fr" gap={6} mb={6}>
        <PerformanceChartCard
          title={t('performanceCharts.quantity.title', { defaultValue: 'Quantity Performance' })}
          viewByAriaLabel={t('performanceCharts.quantity.ariaViewByVillage', {
            defaultValue: 'Village quantity performance view by',
          })}
          viewBy="time"
          onViewByChange={() => undefined}
          data={VILLAGE_PERFORMANCE_DATA}
          metric="quantity"
          timeTrendData={quantityTimeTrendData}
          isTimeTrendLoading={isQuantityTimeTrendLoading}
          isTimeTrendError={isQuantityTimeTrendError}
          entityLabel={t('performanceCharts.viewBy.villages', { defaultValue: 'Villages' })}
          yAxisLabel={t('performanceCharts.quantity.yAxisLabel', { defaultValue: 'Quantity' })}
          timeYAxisLabel={t('performanceCharts.quantity.timeYAxisLabel', {
            defaultValue: 'Quantity (Litres)',
          })}
          seriesName={t('performanceCharts.quantity.seriesName', { defaultValue: 'Quantity' })}
          cardHeight="492px"
          showAreaLine
          areaSeriesName={t('performanceCharts.quantity.areaSeriesName', {
            defaultValue: 'Demand',
          })}
          timeXAxisLabel={t('performanceCharts.viewBy.time', { defaultValue: 'Time' })}
          quantityTimeScaleTab={quantityTimeScaleTab}
          onQuantityTimeScaleTabChange={onQuantityTimeScaleTabChange}
          dateFormat={screenDateFormat ?? tableDateFormat}
          enableExtendedTimeScales={enableExtendedTimeScales}
          hideViewBySelect
          errorMessage={errorMessage}
          tooltipContent={glossary.quantityPerformance}
        />
      </Grid>
      <Grid
        data-testid="dashboard-row"
        templateColumns={showSupplyOutageCharts ? { base: '1fr', lg: 'repeat(2, 1fr)' } : '1fr'}
        gap={6}
        mb={6}
      >
        {/* Supply outage charts temporarily hidden; set SHOW_SUPPLY_OUTAGE_CHARTS to true to restore. */}
        {showSupplyOutageCharts ? (
          <Box
            bg="white"
            borderWidth="0.5px"
            borderRadius="12px"
            borderColor="#E4E4E7"
            pt="24px"
            pb="24px"
            pl="16px"
            pr="16px"
            h="492px"
            w="full"
            minW={0}
          >
            <Text textStyle="bodyText3" fontWeight="400" mb="40px">
              {t('outageAndSubmissionCharts.titles.supplyOutageReasons', {
                defaultValue: 'Supply Outage Reasons',
              })}
            </Text>
            <SupplyOutageReasonsChart
              data={waterSupplyOutagesData}
              height="400px"
              tooltipContent={glossary.supplyOutageReasons}
            />
          </Box>
        ) : null}
        <ReadingSubmissionStatusCard
          data={data.readingSubmissionStatus}
          errorMessage={isReadingSubmissionStatusError ? errorMessage : undefined}
          chartHeight="406px"
          cardHeight="492px"
          boxProps={{ w: 'full' }}
          tooltipContent={glossary.readingSubmissionStatus}
        />
      </Grid>
      <Grid data-testid="dashboard-row" templateColumns="1fr" gap={6} mb={6}>
        <ReadingComplianceSection
          pumpOperator={villagePumpOperatorDetails}
          tenantCode={tenantCode}
          schemeId={schemeId}
          schemeIds={allSchemeIds ?? []}
          startDate={startDate}
          endDate={endDate}
          tableDateFormat={tableDateFormat}
        />
      </Grid>
    </>
  )
}
