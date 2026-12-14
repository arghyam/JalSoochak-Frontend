import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { buildDashboardGlossary } from '../../utils/dashboard-glossary'
import { PerformanceChartCard } from '../screens/performance-chart-card'
import type { DashboardWidgetProps } from './dashboard-widget-props'
import { useChartViewBy } from './use-chart-view-by'
import { WIDGET_CARD_HEIGHT } from './widget-card'
import { getViewByAriaLabel, getWidgetErrorMessage } from './widget-labels'

/** Regularity by child region or over time; over time only at a leaf. */
export function RegularityPerformanceWidget({
  level,
  options,
  data,
}: DashboardWidgetProps<'REGULARITY_PERFORMANCE'>) {
  const { t } = useTranslation('dashboard')
  const glossary = useMemo(() => buildDashboardGlossary(t), [t])
  const { geography, timeTrend, timeScale, onTimeScaleChange } = data.regularity
  const { isTimeOnly, viewBy, setViewBy } = useChartViewBy({
    level,
    options,
    fallbackTimeScale: 'day',
    onTimeScaleChange,
  })

  return (
    <PerformanceChartCard
      title={t('performanceCharts.regularity.title', { defaultValue: 'Regularity Performance' })}
      tooltipContent={glossary.regularityPerformance}
      viewByAriaLabel={getViewByAriaLabel('regularity', level, t)}
      viewBy={viewBy}
      onViewByChange={setViewBy}
      hideViewBySelect={isTimeOnly}
      metric="regularity"
      data={geography.data}
      isGeographyLoading={geography.isLoading}
      isGeographyError={geography.isError}
      timeTrendData={timeTrend.data}
      isTimeTrendLoading={timeTrend.isLoading}
      isTimeTrendError={timeTrend.isError}
      errorMessage={getWidgetErrorMessage(t)}
      entityLabel={data.childEntityLabel}
      yAxisLabel={t('performanceCharts.regularity.yAxisLabel', { defaultValue: 'Regularity' })}
      seriesName={t('performanceCharts.regularity.seriesName', { defaultValue: 'Regularity' })}
      timeXAxisLabel={t('performanceCharts.viewBy.time', { defaultValue: 'Time' })}
      isTimeTrendPercent
      cardHeight={WIDGET_CARD_HEIGHT}
      regularityTimeScaleTab={timeScale}
      onRegularityTimeScaleTabChange={onTimeScaleChange}
      dateFormat={data.chartDateFormat}
    />
  )
}
